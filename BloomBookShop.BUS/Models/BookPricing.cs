// Dữ liệu giá hiển thị, không ánh xạ hoặc bổ sung cột trong database.
namespace BloomBookShop.BUS.Models;

// Chương trình giảm giá gắn với một sách.
public sealed record BookPricePromotion(int PromotionID,string Name,DateTime StartDate,DateTime FinishDate,decimal DiscountPercent);

// Giá cơ bản, giá hiện tại và chương trình đang/sắp áp dụng.
public sealed record BookPrice(int BookID,decimal BasePrice,decimal EffectivePrice,decimal DiscountPercent,BookPricePromotion? Promotion,BookPricePromotion? UpcomingPromotion);

// Giá tại thời điểm máy chủ tính và thời gian cần làm mới tiếp theo.
public sealed record BookPricing(DateTime AsOf,int RefreshAfterMs,IReadOnlyList<BookPrice> Books);
