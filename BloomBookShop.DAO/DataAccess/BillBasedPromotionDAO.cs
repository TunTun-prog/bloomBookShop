// Mục đích: truy vấn bảng BillBasedPromotion, chỉ thao tác ADO.NET, không tính nghiệp vụ.
// Phụ thuộc: DTO, DbCommands và MySqlConnector; dùng lại conn/tx do BUS truyền.
using MySqlConnector;
using BloomBookShop.DAO.Infrastructure;
using Entity = BloomBookShop.DTO.Entities.BillBasedPromotion;
namespace BloomBookShop.DAO.DataAccess;
// Truy cập dữ liệu khuyến mãi hóa đơn.
public sealed partial class BillBasedPromotionDAO
{
    // Thêm khuyến mãi hóa đơn và trả mã bản ghi mới.
    public Task<int> Insert(Entity entity, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return DbCommands.Write("INSERT INTO `BillBasedPromotion` (`PromotionID`, `MinOrderAmount`, `DiscountPercent`) VALUES (@PromotionID, @MinOrderAmount, @DiscountPercent)", [DbCommands.P("@PromotionID", entity.PromotionID), DbCommands.P("@MinOrderAmount", entity.MinOrderAmount), DbCommands.P("@DiscountPercent", entity.DiscountPercent)], conn, tx, true, ct);
    }
    // Thực hiện truy vấn có tham số và trả danh sách khuyến mãi hóa đơn.
    private Task<List<Entity>> Query(string sql, MySqlParameter[] parameters, MySqlConnection? conn, MySqlTransaction? tx, CancellationToken ct) => DbCommands.Read(sql,parameters,Map,conn,tx,ct);
    // Ánh xạ dòng dữ liệu truy vấn sang đối tượng khuyến mãi hóa đơn.
    private static Entity Map(MySqlDataReader r) => new()
    {
        BillBasedPromotionID = r.GetInt32(0),
        PromotionID = r.GetInt32(1),
        MinOrderAmount = r.GetDecimal(2),
        DiscountPercent = r.GetDecimal(3),
    };
}
