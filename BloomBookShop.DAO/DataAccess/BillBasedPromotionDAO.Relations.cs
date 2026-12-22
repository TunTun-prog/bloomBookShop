// Mục đích: truy vấn quan hệ của BillBasedPromotion; phụ thuộc ADO.NET và DTO, không chứa nghiệp vụ.
using MySqlConnector;
using BloomBookShop.DAO.Infrastructure;
using Entity = BloomBookShop.DTO.Entities.BillBasedPromotion;
namespace BloomBookShop.DAO.DataAccess;
// Truy cập dữ liệu khuyến mãi hóa đơn.
public sealed partial class BillBasedPromotionDAO
{
    // Tìm khuyến mãi hóa đơn theo mã khuyến mãi.
    public Task<List<Entity>> FindByPromotion(int id, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return Query("SELECT `BillBasedPromotionID`, `PromotionID`, `MinOrderAmount`, `DiscountPercent` FROM `BillBasedPromotion` WHERE `PromotionID`=@Id", [DbCommands.P("@Id", id)], conn, tx, ct);
    }
// Xóa khuyến mãi hóa đơn theo mã khuyến mãi.
public Task<int> DeleteByPromotion(int id,MySqlConnection conn,MySqlTransaction tx,CancellationToken ct=default) => DbCommands.Write("DELETE FROM BillBasedPromotion WHERE PromotionID=@Id",[DbCommands.P("@Id",id)],conn,tx,false,ct);
}
