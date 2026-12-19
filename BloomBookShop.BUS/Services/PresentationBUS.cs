// Mục đích: phối hợp dữ liệu đọc cho các layout hiện có, giữ SQL ở DAO và quyền tại BUS.
using BloomBookShop.BUS.Infrastructure;
using BloomBookShop.BUS.Models;
using BloomBookShop.DAO.DataAccess;
using BloomBookShop.DTO.Entities;
namespace BloomBookShop.BUS.Services;

// Nguồn dữ liệu thực của giao diện, không dùng dữ liệu dự phòng giả lập.
public sealed class PresentationBUS
{
    // Đọc đầy đủ các trang dữ liệu.
    public static async Task<List<T>> All<T>(Func<int,Task<List<T>>> page)
    {
        var result=new List<T>();
        for(var offset=0;;offset+=100){var rows=await page(offset);result.AddRange(rows);if(rows.Count<100)return result;}
    }
    // Đọc danh mục và các liên kết với sách.
    public Task<List<BookCategory>> Categories(CancellationToken ct=default)=>new PresentationDAO().Categories(ct);
    // Đọc số lượng sách đã bán, không trả thông tin riêng của đơn.
    public async Task<Dictionary<int,int>> Sales(CancellationToken ct=default)=>(await new PresentationDAO().Sales(ct)).ToDictionary(x=>x.BookID,x=>x.Quantity);
    // Đọc khuyến mãi đang hiệu lực cùng điều kiện áp dụng.
    public async Task<List<PromotionDefinition>> Offers(CancellationToken ct=default)
    {
        var result=new List<PromotionDefinition>();var bus=new PromotionBUS();
        foreach(var offer in await bus.GetEffective(ct))result.Add(await bus.GetById(offer.PromotionID,ct));
        return result;
    }
    // Đọc dữ liệu quản trị theo vai trò nhân viên.
    public async Task<object> Admin(int actorId,CancellationToken ct=default)
    {
        var actor=await AuthorizationUtil.Staff(actorId,ct:ct);actor.Password=string.Empty;
        var data=new PresentationDAO();
        var books=await All(offset=>new BookDAO().FindAll(100,offset,ct:ct));
        var categories=await All(offset=>new CategoryDAO().FindAll(100,offset,ct:ct));
        var suppliers=await All(offset=>new SupplierDAO().FindAll(100,offset,ct:ct));
        var customers=await All(offset=>new UserDAO().FindAll(100,offset,ct:ct));customers.ForEach(x=>x.Password=string.Empty);
        var staff=actor.Role=="SuperAdmin"?await All(offset=>new EmployeeBUS().GetAll(actorId,100,offset,ct)):await data.StaffNames(ct);
        var orders=await All(offset=>new OrderDAO().FindAll(100,offset,ct:ct));
        var receipts=await All(offset=>new GoodsReceivedNoteDAO().FindAll(100,offset,ct:ct));
        var promotions=await All(offset=>new PromotionBUS().GetAll(100,offset,ct));
        var offers=new List<PromotionDefinition>();foreach(var p in promotions)offers.Add(await new PromotionBUS().GetById(p.PromotionID,ct));
        var addresses=new List<Address>();foreach(var customer in customers)addresses.AddRange(await new AddressDAO().FindByUser(customer.UserID,ct:ct));
        return new{actor,books,categories,suppliers,customers,staff,orders,receipts,offers,addresses,bookPricing=PromotionBUS.GetBookPricing(books,offers,DateTime.Now),
            categoryLinks=await data.Categories(ct),orderItems=await data.OrderItems(ct),receiptItems=await data.ReceiptItems(ct),ledger=await data.Ledger(ct),
            payments=await new PaymentBUS().GetAll(ct),shipping=await All(offset=>new ShippingMethodBUS().GetAll(100,offset,ct))};
    }
}
