// Mục đích: truy vấn quan hệ của Promotion; phụ thuộc ADO.NET và DTO, không chứa nghiệp vụ.
using MySqlConnector;
using BloomBookShop.DAO.Infrastructure;
using Entity = BloomBookShop.DTO.Entities.Promotion;
namespace BloomBookShop.DAO.DataAccess;
// Truy cập dữ liệu khuyến mãi.
public sealed partial class PromotionDAO
{
    // Lấy khuyến mãi đang hiệu lực tại thời điểm chỉ định.
    public Task<List<Entity>> FindEffective(DateTime at, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return Query("SELECT `PromotionID`, `PromotionName`, `StartDate`, `FinishDate` FROM `Promotions` WHERE `StartDate`<=@At AND `FinishDate`>=@At", [DbCommands.P("@At", at)], conn, tx, ct);
    }
}
