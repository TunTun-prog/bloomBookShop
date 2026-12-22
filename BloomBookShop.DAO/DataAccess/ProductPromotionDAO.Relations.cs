// Mục đích: truy vấn quan hệ của ProductPromotion; phụ thuộc ADO.NET và DTO, không chứa nghiệp vụ.
using MySqlConnector;
using BloomBookShop.DAO.Infrastructure;
using Entity = BloomBookShop.DTO.Entities.ProductPromotion;
namespace BloomBookShop.DAO.DataAccess;
// Truy cập dữ liệu khuyến mãi sách.
public sealed partial class ProductPromotionDAO
{
    // Tìm khuyến mãi sách theo mã khuyến mãi.
    public Task<List<Entity>> FindByPromotion(int id, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return Query("SELECT `ProductPromotionID`, `PromotionID`, `BookID`, `DiscountPercent` FROM `ProductPromotion` WHERE `PromotionID`=@Id", [DbCommands.P("@Id", id)], conn, tx, ct);
    }
// Xóa khuyến mãi sách theo mã khuyến mãi.
public Task<int> DeleteByPromotion(int id,MySqlConnection conn,MySqlTransaction tx,CancellationToken ct=default) => DbCommands.Write("DELETE FROM ProductPromotion WHERE PromotionID=@Id",[DbCommands.P("@Id",id)],conn,tx,false,ct);
}
