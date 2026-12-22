// Mục đích: kết quả phối hợp bảng khuyến mãi tại BUS, không ánh xạ bảng mới; phụ thuộc DTO.
using BloomBookShop.DTO.Entities;
namespace BloomBookShop.BUS.Models;
// Một chương trình khuyến mãi có thể gồm nhiều loại: hóa đơn, voucher và giảm giá sách.
public sealed record PromotionDefinition(Promotion Promotion,BillBasedPromotion? Bill,VoucherPromotion? Voucher,IReadOnlyList<ProductPromotion> Products)
{
    // Danh sách loại khuyến mãi mà chương trình đang có, suy ra từ các bảng con.
    public IReadOnlyList<string> Types=>[..(Bill is null?Array.Empty<string>():["bill"]),..(Voucher is null?Array.Empty<string>():["voucher"]),..(Products.Count==0?Array.Empty<string>():["product"])];
}
