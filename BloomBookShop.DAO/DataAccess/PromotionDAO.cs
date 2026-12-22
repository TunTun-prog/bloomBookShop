// Mục đích: truy vấn bảng Promotions, chỉ thao tác ADO.NET, không tính nghiệp vụ.
// Phụ thuộc: DTO, DbCommands và MySqlConnector; dùng lại conn/tx do BUS truyền.
using MySqlConnector;
using BloomBookShop.DAO.Infrastructure;
using Entity = BloomBookShop.DTO.Entities.Promotion;
namespace BloomBookShop.DAO.DataAccess;
// Truy cập dữ liệu khuyến mãi.
public sealed partial class PromotionDAO
{
    // Đọc danh sách khuyến mãi theo phạm vi được phép.
    public Task<List<Entity>> FindAll(int limit = 20, int offset = 0, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return Query("SELECT `PromotionID`, `PromotionName`, `StartDate`, `FinishDate` FROM `Promotions` ORDER BY `PromotionID` LIMIT @Limit OFFSET @Offset", [DbCommands.P("@Limit", limit), DbCommands.P("@Offset", offset)], conn, tx, ct);
    }
    // Tìm khuyến mãi theo mã.
    public async Task<Entity?> FindById(int id, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return (await Query("SELECT `PromotionID`, `PromotionName`, `StartDate`, `FinishDate` FROM `Promotions` WHERE `PromotionID`=@Id", [DbCommands.P("@Id", id)], conn, tx, ct)).SingleOrDefault();
    }
    // Tìm và khóa khuyến mãi theo mã để cập nhật trong giao dịch.
    public async Task<Entity?> FindByIdForUpdate(int id, MySqlConnection conn, MySqlTransaction tx, CancellationToken ct = default)
    {
        return (await Query("SELECT `PromotionID`, `PromotionName`, `StartDate`, `FinishDate` FROM `Promotions` WHERE `PromotionID`=@Id FOR UPDATE", [DbCommands.P("@Id", id)], conn, tx, ct)).SingleOrDefault();
    }
    // Tìm kiếm khuyến mãi theo từ khóa và phân trang.
    public Task<List<Entity>> Search(string query, int limit, int offset, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return Query("SELECT `PromotionID`, `PromotionName`, `StartDate`, `FinishDate` FROM `Promotions` WHERE (`PromotionName` LIKE @Query) ORDER BY `PromotionID` LIMIT @Limit OFFSET @Offset", [DbCommands.P("@Query", "%" + query + "%"), DbCommands.P("@Limit", limit), DbCommands.P("@Offset", offset)], conn, tx, ct);
    }
    // Đếm khuyến mãi phù hợp với điều kiện tìm kiếm.
    public async Task<long> Count(string query = "", MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        var result = await DbCommands.Read("SELECT COUNT(*) FROM `Promotions` WHERE (`PromotionName` LIKE @Query)", [DbCommands.P("@Query", "%" + query + "%")], r => r.GetInt64(0), conn, tx, ct);
        return result[0];
    }
    // Thêm khuyến mãi và trả mã bản ghi mới.
    public Task<int> Insert(Entity entity, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return DbCommands.Write("INSERT INTO `Promotions` (`PromotionName`, `StartDate`, `FinishDate`) VALUES (@PromotionName, @StartDate, @FinishDate)", [DbCommands.P("@PromotionName", entity.PromotionName), DbCommands.P("@StartDate", entity.StartDate), DbCommands.P("@FinishDate", entity.FinishDate)], conn, tx, true, ct);
    }
    // Cập nhật thông tin khuyến mãi theo quyền và ràng buộc hiện có.
    public Task<int> Update(Entity entity, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return DbCommands.Write("UPDATE `Promotions` SET `PromotionName`=@PromotionName, `StartDate`=@StartDate, `FinishDate`=@FinishDate WHERE `PromotionID`=@Id", [DbCommands.P("@PromotionName", entity.PromotionName), DbCommands.P("@StartDate", entity.StartDate), DbCommands.P("@FinishDate", entity.FinishDate), DbCommands.P("@Id", entity.PromotionID)], conn, tx, false, ct);
    }
    // Xóa khuyến mãi theo mã, kiểm tra các ràng buộc liên quan.
    public Task<int> DeleteById(int id, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return DbCommands.Write("DELETE FROM `Promotions` WHERE `PromotionID`=@Id", [DbCommands.P("@Id", id)], conn, tx, false, ct);
    }
    // Thực hiện truy vấn có tham số và trả danh sách khuyến mãi.
    private Task<List<Entity>> Query(string sql, MySqlParameter[] parameters, MySqlConnection? conn, MySqlTransaction? tx, CancellationToken ct) => DbCommands.Read(sql,parameters,Map,conn,tx,ct);
    // Ánh xạ dòng dữ liệu truy vấn sang đối tượng khuyến mãi.
    private static Entity Map(MySqlDataReader r) => new()
    {
        PromotionID = r.GetInt32(0),
        PromotionName = r.GetString(1),
        StartDate = r.GetDateTime(2),
        FinishDate = r.GetDateTime(3),
    };
}
