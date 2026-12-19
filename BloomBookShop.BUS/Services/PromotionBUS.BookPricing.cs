// Giá quản trị dùng cùng công thức giảm sản phẩm với báo giá đặt hàng.
using BloomBookShop.BUS.Models;
using BloomBookShop.DTO.Entities;
namespace BloomBookShop.BUS.Services;

public sealed partial class PromotionBUS
{
    // Chọn mức giảm đang hiệu lực cao nhất, giữ nguyên giá bán cơ bản của sách.
    public static BookPricing GetBookPricing(IReadOnlyList<Book> books,IReadOnlyList<PromotionDefinition> offers,DateTime at)
    {
        var productOffers=offers.Where(x=>x.Promotion.PromotionType=="product").ToList();
        var rules=productOffers.SelectMany(x=>x.Products.Select(p=>new{p.BookID,Offer=new BookPricePromotion(x.Promotion.PromotionID,x.Promotion.PromotionName,x.Promotion.StartDate,x.Promotion.FinishDate,p.DiscountPercent)})).ToLookup(x=>x.BookID,x=>x.Offer);
        var prices=books.Select(book=>{
            var active=rules[book.BookID].Where(x=>x.StartDate<=at&&x.FinishDate>=at).OrderByDescending(x=>x.DiscountPercent).ThenBy(x=>x.PromotionID).FirstOrDefault();
            var upcoming=rules[book.BookID].Where(x=>x.StartDate>at).OrderBy(x=>x.StartDate).ThenByDescending(x=>x.DiscountPercent).ThenBy(x=>x.PromotionID).FirstOrDefault();
            var percent=active?.DiscountPercent??0m;
            return new BookPrice(book.BookID,book.SalePrice,ProductPrice(book.SalePrice,percent),percent,active,upcoming);
        }).ToList();
        var boundaries=productOffers.Select(x=>x.Promotion.StartDate).Where(x=>x>at)
            .Concat(productOffers.Where(x=>x.Promotion.FinishDate>=at).Select(x=>x.Promotion.FinishDate<DateTime.MaxValue.AddMilliseconds(-1)?x.Promotion.FinishDate.AddMilliseconds(1):DateTime.MaxValue));
        var delay=boundaries.Select(x=>(x-at).TotalMilliseconds).DefaultIfEmpty(60000).Min();
        return new BookPricing(at,(int)Math.Clamp(Math.Ceiling(delay),1000,60000),prices);
    }
}
