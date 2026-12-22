// Mục đích: truy vấn bảng ProductPromotion, chỉ thao tác ADO.NET, không tính nghiệp vụ.
// Phụ thuộc: DTO, DbCommands và MySqlConnector; dùng lại conn/tx do BUS truyền.
using MySqlConnector;
using BloomBookShop.DAO.Infrastructure;
using Entity = BloomBookShop.DTO.Entities.ProductPromotion;
namespace BloomBookShop.DAO.DataAccess;
// Truy cập dữ liệu khuyến mãi sách.
public sealed partial class ProductPromotionDAO
{
    // Thêm khuyến mãi sách và trả mã bản ghi mới.
    public Task<int> Insert(Entity entity, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return DbCommands.Write("INSERT INTO `ProductPromotion` (`PromotionID`, `BookID`, `DiscountPercent`) VALUES (@PromotionID, @BookID, @DiscountPercent)", [DbCommands.P("@PromotionID", entity.PromotionID), DbCommands.P("@BookID", entity.BookID), DbCommands.P("@DiscountPercent", entity.DiscountPercent)], conn, tx, true, ct);
    }
    // Thực hiện truy vấn có tham số và trả danh sách khuyến mãi sách.
    private Task<List<Entity>> Query(string sql, MySqlParameter[] parameters, MySqlConnection? conn, MySqlTransaction? tx, CancellationToken ct) => DbCommands.Read(sql,parameters,Map,conn,tx,ct);
    // Ánh xạ dòng dữ liệu truy vấn sang đối tượng khuyến mãi sách.
    private static Entity Map(MySqlDataReader r) => new()
    {
        ProductPromotionID = r.GetInt32(0),
        PromotionID = r.GetInt32(1),
        BookID = r.GetInt32(2),
        DiscountPercent = r.GetDecimal(3),
    };
}
