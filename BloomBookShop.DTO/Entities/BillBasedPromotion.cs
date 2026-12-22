// Mục đích: DTO ánh xạ bảng BillBasedPromotion, không chứa nghiệp vụ hoặc SQL.
// Phụ thuộc: kiểu dữ liệu chuẩn .NET; nullable bám theo schema MySQL hiện tại.
namespace BloomBookShop.DTO.Entities;

// Dữ liệu của bảng BillBasedPromotion.
public sealed class BillBasedPromotion
{
    // Khởi tạo dữ liệu khuyến mãi hóa đơn.
    public BillBasedPromotion()
    {
    }

    // Cột BillBasedPromotion.BillBasedPromotionID.
    public int BillBasedPromotionID { get; set; }

    // Cột BillBasedPromotion.PromotionID.
    public int PromotionID { get; set; }

    // Cột BillBasedPromotion.MinOrderAmount.
    public decimal MinOrderAmount { get; set; }

    // Cột BillBasedPromotion.DiscountPercent.
    public decimal DiscountPercent { get; set; }
}
