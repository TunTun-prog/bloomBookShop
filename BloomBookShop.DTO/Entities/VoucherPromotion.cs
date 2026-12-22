// Mục đích: DTO ánh xạ bảng VoucherPromotion, không chứa nghiệp vụ hoặc SQL.
// Phụ thuộc: kiểu dữ liệu chuẩn .NET; nullable bám theo schema MySQL hiện tại.
namespace BloomBookShop.DTO.Entities;

// Dữ liệu của bảng VoucherPromotion.
public sealed class VoucherPromotion
{
    // Khởi tạo dữ liệu mã giảm giá.
    public VoucherPromotion()
    {
    }

    // Cột VoucherPromotion.VoucherPromotionID.
    public int VoucherPromotionID { get; set; }

    // Cột VoucherPromotion.PromotionID.
    public int PromotionID { get; set; }

    // Cột VoucherPromotion.VoucherName.
    public string VoucherName { get; set; } = string.Empty;

    // Cột VoucherPromotion.VoucherCode.
    public string VoucherCode { get; set; } = string.Empty;

    // Cột VoucherPromotion.DiscountPercent.
    public decimal DiscountPercent { get; set; }
}
