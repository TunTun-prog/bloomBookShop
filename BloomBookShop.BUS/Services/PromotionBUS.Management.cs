// Mục đích: điều phối các bảng khuyến mãi cùng transaction; phụ thuộc DAO, không chứa SQL.
using MySqlConnector;
using BloomBookShop.DAO.DataAccess;
using BloomBookShop.DTO.Entities;
using BloomBookShop.BUS.Infrastructure;
namespace BloomBookShop.BUS.Services;
// Xử lý nghiệp vụ khuyến mãi.
public sealed partial class PromotionBUS
{
    // Đọc danh sách khuyến mãi theo phạm vi được phép.
    public Task<List<Promotion>> GetAll(int? limit=20,int offset=0,CancellationToken ct=default)=>new PromotionDAO().FindAll(ValidationUtil.Limit(limit),ValidationUtil.Offset(offset),ct:ct);
    // Kiểm tra thông tin và ràng buộc của khuyến mãi.
    public static void Validate(Promotion promotion,BillBasedPromotion? bill,VoucherPromotion? voucher,IReadOnlyList<ProductPromotion>? products)
    {
        ValidationUtil.Text(promotion.PromotionName,"Tên khuyến mãi",50);
        ValidationUtil.Require(promotion.FinishDate>promotion.StartDate,"Ngày kết thúc phải sau ngày bắt đầu.");
        ValidationUtil.Require(bill is not null||voucher is not null||products is {Count:>0},"Chương trình cần có ít nhất một loại khuyến mãi: hóa đơn, voucher hoặc sản phẩm.");
        if(bill is not null)ValidationUtil.Require(bill.MinOrderAmount>=0&&bill.DiscountPercent is >0 and <=100,"Cấu hình khuyến mãi hóa đơn không hợp lệ.");
        if(voucher is not null)
        {
            voucher.VoucherCode=(voucher.VoucherCode??string.Empty).Trim().ToUpperInvariant();voucher.VoucherName=(voucher.VoucherName??string.Empty).Trim();
            ValidationUtil.Require(voucher.VoucherCode.Length is >0 and <=20&&voucher.VoucherName.Length is >0 and <=255&&voucher.DiscountPercent is >0 and <=100,"Cấu hình voucher không hợp lệ.");
        }
        if(products is {Count:>0})ValidationUtil.Require(products.All(x=>x.DiscountPercent is >0 and <=100)&&products.Select(x=>x.BookID).Distinct().Count()==products.Count,"Danh sách giảm giá sản phẩm không hợp lệ hoặc bị trùng sách.");
    }
    // Thêm khuyến mãi sau khi kiểm tra dữ liệu.
    public async Task<int> Create(Promotion promotion,BillBasedPromotion? bill,VoucherPromotion? voucher,IReadOnlyList<ProductPromotion>? products,int actorId,CancellationToken ct=default)
    {
        await AuthorizationUtil.Staff(actorId,ct:ct);Validate(promotion,bill,voucher,products);
        return await TransactionRunner.Run(async(conn,tx)=>{
            promotion.PromotionID=await new PromotionDAO().Insert(promotion,conn,tx,ct);await SaveRules(promotion,bill,voucher,products,conn,tx,ct);return promotion.PromotionID;
        },ct);
    }
    // Cập nhật thông tin khuyến mãi theo quyền và ràng buộc hiện có.
    public async Task Update(Promotion promotion,BillBasedPromotion? bill,VoucherPromotion? voucher,IReadOnlyList<ProductPromotion>? products,int actorId,CancellationToken ct=default)
    {
        await AuthorizationUtil.Staff(actorId,ct:ct);Validate(promotion,bill,voucher,products);
        await TransactionRunner.Run(async(conn,tx)=>{
            var dao=new PromotionDAO();var old=await dao.FindByIdForUpdate(promotion.PromotionID,conn,tx,ct);ValidationUtil.Require(old is not null,"Không tìm thấy khuyến mãi.");
            ValidationUtil.Require(bill is not null||voucher is not null||await new OrderDAO().CountByPromotion(promotion.PromotionID,conn,tx,ct)==0,"Khuyến mãi đã dùng trong đơn phải giữ phần giảm giá hóa đơn hoặc voucher.");
            await ClearRules(promotion.PromotionID,conn,tx,ct);await dao.Update(promotion,conn,tx,ct);await SaveRules(promotion,bill,voucher,products,conn,tx,ct);return true;
        },ct);
    }
    // Xóa khuyến mãi theo mã, kiểm tra các ràng buộc liên quan.
    public async Task Delete(int id,int actorId,CancellationToken ct=default)
    {
        await AuthorizationUtil.Staff(actorId,ct:ct);
        await TransactionRunner.Run(async(conn,tx)=>{
            ValidationUtil.Require(await new PromotionDAO().FindByIdForUpdate(id,conn,tx,ct) is not null,"Không tìm thấy khuyến mãi.");
            ValidationUtil.Require(await new OrderDAO().CountByPromotion(id,conn,tx,ct)==0,"Khuyến mãi đã được dùng trong đơn, không thể xóa.");
            await new PromotionDAO().DeleteById(id,conn,tx,ct);return true;
        },ct);
    }
    // Xóa các điều kiện khuyến mãi trước khi thay thế.
    private static async Task ClearRules(int id,MySqlConnection conn,MySqlTransaction tx,CancellationToken ct)
    {
        await new BillBasedPromotionDAO().DeleteByPromotion(id,conn,tx,ct);await new VoucherPromotionDAO().DeleteByPromotion(id,conn,tx,ct);await new ProductPromotionDAO().DeleteByPromotion(id,conn,tx,ct);
    }
    // Lưu điều kiện theo loại khuyến mãi tương ứng.
    private static async Task SaveRules(Promotion promotion,BillBasedPromotion? bill,VoucherPromotion? voucher,IReadOnlyList<ProductPromotion>? products,MySqlConnection conn,MySqlTransaction tx,CancellationToken ct)
    {
        if(bill is not null){bill.PromotionID=promotion.PromotionID;await new BillBasedPromotionDAO().Insert(bill,conn,tx,ct);}
        if(voucher is not null){ValidationUtil.Require((await new VoucherPromotionDAO().FindByCode(voucher.VoucherCode,conn,tx,ct)).Count==0,"Mã voucher đã được dùng cho chương trình khác.");voucher.PromotionID=promotion.PromotionID;await new VoucherPromotionDAO().Insert(voucher,conn,tx,ct);}
        foreach(var product in products??[])
        {
            ValidationUtil.Require(await new BookDAO().FindById(product.BookID,conn,tx,ct) is not null,"Sách khuyến mãi không tồn tại.");
            product.PromotionID=promotion.PromotionID;await new ProductPromotionDAO().Insert(product,conn,tx,ct);
        }
    }
    // Tìm kiếm khuyến mãi theo từ khóa và phân trang.
    public Task<List<Promotion>> Search(string query,int? limit=20,int offset=0,CancellationToken ct=default)=>new PromotionDAO().Search(query,ValidationUtil.Limit(limit),ValidationUtil.Offset(offset),ct:ct);
    // Đếm khuyến mãi phù hợp với điều kiện tìm kiếm.
    public Task<long> Count(string query="",CancellationToken ct=default)=>new PromotionDAO().Count(query,ct:ct);
    // Đọc khuyến mãi đang hiệu lực.
    public Task<List<Promotion>> GetEffective(CancellationToken ct=default)=>new PromotionDAO().FindEffective(DateTime.Now,ct:ct);
    // Tìm khuyến mãi theo mã.
    public async Task<BloomBookShop.BUS.Models.PromotionDefinition> GetById(int id,CancellationToken ct=default)
    {
        var promotion=await new PromotionDAO().FindById(id,ct:ct);ValidationUtil.Require(promotion is not null,"Không tìm thấy khuyến mãi.");
        return new(promotion!, (await new BillBasedPromotionDAO().FindByPromotion(id,ct:ct)).SingleOrDefault(),(await new VoucherPromotionDAO().FindByPromotion(id,ct:ct)).SingleOrDefault(),await new ProductPromotionDAO().FindByPromotion(id,ct:ct));
    }
}
