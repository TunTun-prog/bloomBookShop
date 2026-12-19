// Mục đích: checkout, snapshot tiền/địa chỉ và trừ kho nguyên tử; phụ thuộc các DAO và transaction BUS.
using MySqlConnector;
using BloomBookShop.DAO.DataAccess;
using BloomBookShop.DTO.Entities;
using BloomBookShop.BUS.Infrastructure;
namespace BloomBookShop.BUS.Services;
// Xử lý nghiệp vụ đơn hàng.
public sealed partial class OrderBUS
{
    private readonly OrderDAO dao=new();
    // Tạo đơn, snapshot giá/địa chỉ, trừ kho và ghi sổ trong một transaction.
    public Task<int> CreateOrder(int userId,int addressId,int paymentId,int shippingMethodId,IReadOnlyList<int>? promotionIds=null,IReadOnlyList<int>? cartDetailIds=null,CancellationToken ct=default)
    {
        ValidationUtil.Require(promotionIds is null||promotionIds.Count<=1,"Mỗi đơn chỉ được chọn tối đa một khuyến mãi cấp đơn.");
        return TransactionRunner.Run(async(conn,tx)=>{
            await CustomerAccess.Lock(userId,conn,tx,ct);
            var cart=(await new CartDAO().FindByUser(userId,conn,tx,ct)).SingleOrDefault();ValidationUtil.Require(cart is not null,"Giỏ hàng đang trống.");
            var lines=SelectCartLines(await new CartDetailDAO().FindByCart(cart!.CartID,conn,tx,ct),cartDetailIds);
            var at=DateTime.Now;var details=await PrepareDetails(lines,at,conn,tx,ct);
            var order=await BuildOrder(userId,addressId,paymentId,shippingMethodId,promotionIds is { Count: 1 } ? promotionIds[0] : null,details,at,conn,tx,ct);
            order.OrderID=await dao.Insert(order,conn,tx,ct);
            await PersistItems(order,details,lines,conn,tx,ct);return order.OrderID;
        },ct);
    }
    // Chọn các dòng thuộc giỏ của khách hàng, kiểm tra trùng và sắp theo mã sách.
    private static List<CartDetail> SelectCartLines(List<CartDetail> all,IReadOnlyList<int>? selected)
    {
        if(selected is not null)ValidationUtil.Require(selected.Count>0&&selected.Distinct().Count()==selected.Count&&selected.All(id=>all.Any(x=>x.CartDetailID==id)),"Có sản phẩm không thuộc giỏ hàng hoặc bị chọn trùng.");
        var lines=selected is null?all:all.Where(x=>selected.Contains(x.CartDetailID)).ToList();
        ValidationUtil.Require(lines.Count>0,"Giỏ hàng đang trống.");return lines.OrderBy(x=>x.BookID).ToList();
    }
    
    // Kiểm tra sách, tồn kho và lập chi tiết đơn với giá bán, giá vốn hiện tại.
    private static async Task<List<OrderDetail>> PrepareDetails(List<CartDetail> lines,DateTime at,MySqlConnection conn,MySqlTransaction tx,CancellationToken ct)
    {
        var result=new List<OrderDetail>();var insufficient=new List<string>();
        foreach(var line in lines)
        {
            var book=await new BookDAO().FindByIdForUpdate(line.BookID,conn,tx,ct);
            if(book is null||book.Status!="show"||line.Quantity<=0||book.StockQuantity<line.Quantity){insufficient.Add(book?.BookName??line.BookID.ToString());continue;}
            var price=await new PromotionBUS().GetProductPrice(book,at,conn,tx,ct);
            result.Add(new OrderDetail{BookID=book.BookID,Quantity=line.Quantity,SalePrice=book.SalePrice,UnitPrice=price,CostPrice=book.AverageCost});
        }
        ValidationUtil.Require(insufficient.Count==0,"Không đủ hàng hoặc sách không khả dụng: "+string.Join(", ",insufficient));return result;
    }
    // Kiểm tra địa chỉ, thanh toán, vận chuyển và tính tổng đơn hàng.
    private static async Task<Order> BuildOrder(int userId,int addressId,int paymentId,int shippingMethodId,int? promotionId,List<OrderDetail> details,DateTime at,MySqlConnection conn,MySqlTransaction tx,CancellationToken ct)
    {
        var address=await new AddressDAO().FindById(addressId,conn,tx,ct);ValidationUtil.Require(address is not null&&address.UserID==userId,"Địa chỉ không thuộc khách hàng.");
        ValidationUtil.Require(await new PaymentDAO().FindById(paymentId,conn,tx,ct) is not null,"Phương thức thanh toán không tồn tại.");
        var method=await new ShippingMethodDAO().FindByIdForUpdate(shippingMethodId,conn,tx,ct);ValidationUtil.Require(method is not null,"Phương thức vận chuyển không tồn tại.");
        var subTotal=ValidationUtil.Money(details.Sum(x=>x.UnitPrice*x.Quantity));
        var shipping=ShippingMethodBUS.CalculateFee(method!,subTotal);
        var discount=await new PromotionBUS().GetOrderDiscount(promotionId,subTotal,at,conn,tx,ct);
        return new Order{UserID=userId,AddressID=addressId,ReceiverName=address!.ReceiverName,ReceiverPhone=address.ReceiverPhone,ShippingAddress=AddressBUS.Format(address),PaymentID=paymentId,ShippingMethodID=shippingMethodId,PaymentStatus="Unpaid",EmployeeID=null,ShippingFee=shipping,CreateAt=at,Status="Processing",AppliedPromotionID=promotionId,SubTotal=subTotal,DiscountAmount=discount};
    }
    // Lưu chi tiết đơn, trừ kho và xóa các dòng giỏ đã thanh toán.
    private static async Task PersistItems(Order order,List<OrderDetail> details,List<CartDetail> lines,MySqlConnection conn,MySqlTransaction tx,CancellationToken ct)
    {
        foreach(var detail in details)
        {
            detail.OrderID=order.OrderID;await new OrderDetailDAO().Insert(detail,conn,tx,ct);
            var book=(await new BookDAO().FindByIdForUpdate(detail.BookID,conn,tx,ct))!;
            await MoveStock(book,detail.Quantity,false,order.OrderID,conn,tx,ct);
        }
        foreach(var line in lines)await new CartDetailDAO().DeleteById(line.CartDetailID,conn,tx,ct);
    }
    // Cập nhật tồn và ghi bút toán xuất hoặc hoàn kho trong cùng giao dịch.
    private static async Task MoveStock(Book book,int quantity,bool returned,int orderId,MySqlConnection conn,MySqlTransaction tx,CancellationToken ct)
    {
        var next=checked(book.StockQuantity+(returned?quantity:-quantity));ValidationUtil.Require(next>=0,"Tồn kho không đủ.");
        await new BookDAO().UpdateStock(book.BookID,next,conn,tx,ct);
        await new InventoryTransactionDAO().Insert(new InventoryTransaction{BookID=book.BookID,TransactionType=returned?"sale_return":"sale",OldValue=book.StockQuantity,Quantity=quantity,NewValue=next,OrderID=orderId,GRNID=null,CreateAt=DateTime.Now},conn,tx,ct);
    }
}

