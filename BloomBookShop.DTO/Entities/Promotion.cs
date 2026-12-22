// Mục đích: DTO ánh xạ bảng Promotions, không chứa nghiệp vụ hoặc SQL.
// Phụ thuộc: kiểu dữ liệu chuẩn .NET; nullable bám theo schema MySQL hiện tại.
namespace BloomBookShop.DTO.Entities;

// Dữ liệu của bảng Promotions.
public sealed class Promotion
{
    // Khởi tạo dữ liệu khuyến mãi.
    public Promotion()
    {
    }

    // Cột Promotions.PromotionID.
    public int PromotionID { get; set; }

    // Cột Promotions.PromotionName.
    public string PromotionName { get; set; } = string.Empty;

    // Cột Promotions.StartDate.
    public DateTime StartDate { get; set; }

    // Cột Promotions.FinishDate.
    public DateTime FinishDate { get; set; }
}
