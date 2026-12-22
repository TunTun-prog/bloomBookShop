// Mục đích: truy vấn bảng VoucherPromotion, chỉ thao tác ADO.NET, không tính nghiệp vụ.
// Phụ thuộc: DTO, DbCommands và MySqlConnector; dùng lại conn/tx do BUS truyền.
using MySqlConnector;
using BloomBookShop.DAO.Infrastructure;
using Entity = BloomBookShop.DTO.Entities.VoucherPromotion;
namespace BloomBookShop.DAO.DataAccess;
// Truy cập dữ liệu mã giảm giá.
public sealed partial class VoucherPromotionDAO
{
    // Thêm mã giảm giá và trả mã bản ghi mới.
    public Task<int> Insert(Entity entity, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return DbCommands.Write("INSERT INTO `VoucherPromotion` (`PromotionID`, `VoucherName`, `VoucherCode`, `DiscountPercent`) VALUES (@PromotionID, @VoucherName, @VoucherCode, @DiscountPercent)", [DbCommands.P("@PromotionID", entity.PromotionID), DbCommands.P("@VoucherName", entity.VoucherName), DbCommands.P("@VoucherCode", entity.VoucherCode), DbCommands.P("@DiscountPercent", entity.DiscountPercent)], conn, tx, true, ct);
    }
    // Thực hiện truy vấn có tham số và trả danh sách mã giảm giá.
    private Task<List<Entity>> Query(string sql, MySqlParameter[] parameters, MySqlConnection? conn, MySqlTransaction? tx, CancellationToken ct) => DbCommands.Read(sql,parameters,Map,conn,tx,ct);
    // Ánh xạ dòng dữ liệu truy vấn sang đối tượng mã giảm giá.
    private static Entity Map(MySqlDataReader r) => new()
    {
        VoucherPromotionID = r.GetInt32(0),
        PromotionID = r.GetInt32(1),
        VoucherName = r.GetString(2),
        VoucherCode = r.GetString(3),
        DiscountPercent = r.GetDecimal(4),
    };
}
