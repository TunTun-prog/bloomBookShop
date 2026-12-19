// Mục đích: luồng trạng thái tuyến tính, hủy và hoàn kho không đổi giá vốn; phụ thuộc OrderDAO và BUS validation.
using MySqlConnector;
using BloomBookShop.DAO.DataAccess;
using BloomBookShop.DTO.Entities;
using BloomBookShop.BUS.Infrastructure;
namespace BloomBookShop.BUS.Services;
// Xử lý nghiệp vụ đơn hàng.
public sealed partial class OrderBUS
{
    // Tìm đơn hàng theo mã.
    public async Task<Order> GetById(int id,int userId,CancellationToken ct=default)
    {
        var order=await dao.FindById(id,ct:ct);ValidationUtil.Require(order is not null&&order.UserID==userId,"Không có quyền với đơn hàng.");return order!;
    }
    // Đọc danh sách đơn hàng theo phạm vi được phép.
    public Task<List<Order>> GetAll(int userId,int? limit=20,int offset=0,CancellationToken ct=default)=>dao.FindByUser(userId,ValidationUtil.Limit(limit),ValidationUtil.Offset(offset),ct:ct);
    // Đếm đơn hàng phù hợp với điều kiện tìm kiếm.
    public Task<long> Count(int userId,CancellationToken ct=default)=>dao.CountByUser(userId,ct);
    // Đọc chi tiết đơn hàng theo mã và quyền truy cập.
    public async Task<List<OrderDetail>> GetDetails(int id,int userId,CancellationToken ct=default)
    {
        await GetById(id,userId,ct);return await new OrderDetailDAO().FindByOrder(id,ct:ct);
    }
    // Kiểm tra bước chuyển trạng thái đơn hàng có hợp lệ hay không.
    public static void ValidateTransition(string current,string next)=>ValidationUtil.Require((current,next) is ("Processing","Confirmed") or ("Confirmed","Shipping") or ("Shipping","Completed") or ("Processing","Cancelled"),"Không thể chuyển trạng thái đơn hàng theo bước này.");
    // Xác nhận đơn chờ xử lý và gán nhân viên phụ trách.
    public Task<bool> Confirm(int id,int employeeId,CancellationToken ct=default)=>Transition(id,"Confirmed",employeeId,ct);
    // Chuyển đơn đã xác nhận sang trạng thái đang giao.
    public Task<bool> Ship(int id,int employeeId,CancellationToken ct=default)=>Transition(id,"Shipping",employeeId,ct);
    // Hoàn thành đơn đang giao và cập nhật trạng thái thanh toán.
    public Task<bool> Complete(int id,int employeeId,CancellationToken ct=default)=>Transition(id,"Completed",employeeId,ct);
    // Kiểm tra điều kiện và chuyển trạng thái đơn trong cùng giao dịch.
    private async Task<bool> Transition(int id,string next,int employeeId,CancellationToken ct)
    {
        await AuthorizationUtil.Staff(employeeId,ct:ct);
        return await TransactionRunner.Run(async(conn,tx)=>{
            var order=await dao.FindByIdForUpdate(id,conn,tx,ct);ValidationUtil.Require(order is not null,"Không tìm thấy đơn hàng.");ValidateTransition(order!.Status,next);
            if(next=="Confirmed")await ValidateIssuedStock(id,conn,tx,ct);
            if(next=="Completed")
            {
                var payment=(await new PaymentDAO().FindById(order.PaymentID,conn,tx,ct))!;
                ValidationUtil.Require(IsCod(payment)||order.PaymentStatus=="Paid","Cần xác nhận thanh toán trước khi hoàn thành đơn online.");
                if(order.PaymentStatus=="Unpaid")await dao.UpdatePaymentStatus(id,"Paid",conn,tx,ct);
            }
            await dao.UpdateStatus(id,next,next=="Confirmed"?employeeId:order.EmployeeID,conn,tx,ct);return true;
        },ct);
    }
    // Hủy đơn chờ xác nhận của khách hàng, chỉ hoàn lượng đã xuất kho.
    public Task<bool> Cancel(int id,int userId,CancellationToken ct=default)=>TransactionRunner.Run(async(conn,tx)=>{
        var order=await dao.FindByIdForUpdate(id,conn,tx,ct);ValidationUtil.Require(order is not null&&order.UserID==userId,"Không có quyền với đơn hàng.");ValidateTransition(order!.Status,"Cancelled");
        var ledger=await new InventoryTransactionDAO().FindByOrder(id,conn,tx,ct);
        var payment=(await new PaymentDAO().FindById(order.PaymentID,conn,tx,ct))!;
        ValidationUtil.Require(!IsCod(payment)||order.PaymentStatus!="Paid","Không thể hủy đơn COD đã thu tiền.");
        foreach(var line in (await new OrderDetailDAO().FindByOrder(id,conn,tx,ct)).OrderBy(x=>x.BookID))
        {
            // Đơn seed cũ có thể chưa xuất kho. Chỉ hoàn số thực sự đã xuất, tránh tăng tồn giả.
            var issued=ledger.Where(x=>x.BookID==line.BookID).Sum(x=>x.TransactionType=="sale"?x.Quantity:x.TransactionType=="sale_return"?-x.Quantity:0);
            ValidationUtil.Require(issued>=0&&issued<=line.Quantity,"Bút toán xuất kho của đơn không hợp lệ; cần đối soát trước khi hủy.");
            if(issued==0)continue;
            var book=(await new BookDAO().FindByIdForUpdate(line.BookID,conn,tx,ct))!;
            await MoveStock(book,issued,true,id,conn,tx,ct);
        }
        if(order.PaymentStatus=="Paid")await dao.UpdatePaymentStatus(id,"Refunded",conn,tx,ct);
        await dao.UpdateStatus(id,"Cancelled",order.EmployeeID,conn,tx,ct);return true;
    },ct);
    // Xác nhận đơn thanh toán trực tuyến đã được đối soát.
    public async Task<bool> MarkPaid(int id,int employeeId,CancellationToken ct=default)
    {
        await AuthorizationUtil.Staff(employeeId,ct:ct);
        return await TransactionRunner.Run(async(conn,tx)=>{
            var order=await dao.FindByIdForUpdate(id,conn,tx,ct);ValidationUtil.Require(order is not null&&order.PaymentStatus=="Unpaid"&&order.Status!="Cancelled","Không thể xác nhận thanh toán theo trạng thái hiện tại.");
            var payment=(await new PaymentDAO().FindById(order!.PaymentID,conn,tx,ct))!;ValidationUtil.Require(!IsCod(payment),"COD được xác nhận khi hoàn thành giao hàng.");
            await dao.UpdatePaymentStatus(id,"Paid",conn,tx,ct);return true;
        },ct);
    }
    // Kiểm tra phương thức thanh toán có phải trả tiền khi nhận hàng.
    private static bool IsCod(Payment payment)=>payment.PaymentName.Contains("COD",StringComparison.OrdinalIgnoreCase)||payment.PaymentName.Contains("khi nhận",StringComparison.OrdinalIgnoreCase);
    // Kiểm tra lượng đã xuất kho khớp chi tiết đơn trước khi xác nhận.
    private static async Task ValidateIssuedStock(int id,MySqlConnection conn,MySqlTransaction tx,CancellationToken ct)
    {
        var ledger=await new InventoryTransactionDAO().FindByOrder(id,conn,tx,ct);
        foreach(var line in await new OrderDetailDAO().FindByOrder(id,conn,tx,ct))
        {
            var issued=ledger.Where(x=>x.BookID==line.BookID).Sum(x=>x.TransactionType=="sale"?x.Quantity:x.TransactionType=="sale_return"?-x.Quantity:0);
            ValidationUtil.Require(issued==line.Quantity,"Đơn cũ chưa có xuất kho theo BR mới; cần đối soát trước khi chuyển trạng thái/hủy.");
        }
    }
    // Tìm kiếm đơn hàng theo từ khóa và phân trang.
    public async Task<List<Order>> SearchAdmin(string query,int actorId,int? limit=20,int offset=0,CancellationToken ct=default)
    {
        await AuthorizationUtil.Staff(actorId,ct:ct);return await dao.Search(query,ValidationUtil.Limit(limit),ValidationUtil.Offset(offset),ct:ct);
    }
    // Đếm đơn hàng phù hợp với điều kiện tìm kiếm.
    public async Task<long> CountAdmin(string query,int actorId,CancellationToken ct=default)
    {
        await AuthorizationUtil.Staff(actorId,ct:ct);return await dao.Count(query,ct:ct);
    }
    // Kiểm tra quyền nhân viên và đọc đơn hàng theo mã.
    public async Task<Order> GetAdminById(int id,int actorId,CancellationToken ct=default)
    {
        await AuthorizationUtil.Staff(actorId,ct:ct);var order=await dao.FindById(id,ct:ct);ValidationUtil.Require(order is not null,"Không tìm thấy đơn hàng.");return order!;
    }
    // Đọc chi tiết đơn hàng theo mã và quyền truy cập.
    public async Task<List<OrderDetail>> GetAdminDetails(int id,int actorId,CancellationToken ct=default)
    {
        await GetAdminById(id,actorId,ct);return await new OrderDetailDAO().FindByOrder(id,ct:ct);
    }
    // Kiểm tra quyền nhân viên và hủy đơn chờ xác nhận.
    public async Task<bool> CancelAdmin(int id,int actorId,CancellationToken ct=default)
    {
        var order=await GetAdminById(id,actorId,ct);return await Cancel(id,order.UserID,ct);
    }

    
}
