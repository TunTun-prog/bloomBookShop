// Mục đích: DTO ánh xạ bảng ProductPromotion, không chứa nghiệp vụ hoặc SQL.
// Phụ thuộc: kiểu dữ liệu chuẩn .NET; nullable bám theo schema MySQL hiện tại.
namespace BloomBookShop.DTO.Entities;

// Dữ liệu của bảng ProductPromotion.
public sealed class ProductPromotion
{
    // Khởi tạo dữ liệu khuyến mãi sách.
    public ProductPromotion()
    {
    }

    // Cột ProductPromotion.ProductPromotionID.
    public int ProductPromotionID { get; set; }

    // Cột ProductPromotion.PromotionID.
    public int PromotionID { get; set; }

    // Cột ProductPromotion.BookID.
    public int BookID { get; set; }

    // Cột ProductPromotion.DiscountPercent.
    public decimal DiscountPercent { get; set; }
}
