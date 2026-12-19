// Mục đích: truy vấn bảng Order, chỉ thao tác ADO.NET, không tính nghiệp vụ.
// Phụ thuộc: DTO, DbCommands và MySqlConnector; dùng lại conn/tx do BUS truyền.
using MySqlConnector;
using BloomBookShop.DAO.Infrastructure;
using Entity = BloomBookShop.DTO.Entities.Order;
namespace BloomBookShop.DAO.DataAccess;
// Truy cập dữ liệu đơn hàng.
public sealed partial class OrderDAO
{
    // Đọc danh sách đơn hàng theo phạm vi được phép.
    public Task<List<Entity>> FindAll(int limit = 20, int offset = 0, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return Query("SELECT `OrderID`, `UserID`, `AddressID`, `ReceiverName`, `ReceiverPhone`, `ShippingAddress`, `PaymentID`, `ShippingMethodID`, `PaymentStatus`, `EmployeeID`, `ShippingFee`, `CreateAt`, `Status`, `AppliedPromotionID`, `SubTotal`, `DiscountAmount`, `FinalAmount` FROM `Order` ORDER BY `OrderID` LIMIT @Limit OFFSET @Offset", [DbCommands.P("@Limit", limit), DbCommands.P("@Offset", offset)], conn, tx, ct);
    }


    // Tìm đơn hàng theo mã.
    public async Task<Entity?> FindById(int id, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return (await Query("SELECT `OrderID`, `UserID`, `AddressID`, `ReceiverName`, `ReceiverPhone`, `ShippingAddress`, `PaymentID`, `ShippingMethodID`, `PaymentStatus`, `EmployeeID`, `ShippingFee`, `CreateAt`, `Status`, `AppliedPromotionID`, `SubTotal`, `DiscountAmount`, `FinalAmount` FROM `Order` WHERE `OrderID`=@Id", [DbCommands.P("@Id", id)], conn, tx, ct)).SingleOrDefault();
    }
    
    // Tìm và khóa đơn hàng theo mã để cập nhật trong giao dịch.
    public async Task<Entity?> FindByIdForUpdate(int id, MySqlConnection conn, MySqlTransaction tx, CancellationToken ct = default)
    {
        return (await Query("SELECT `OrderID`, `UserID`, `AddressID`, `ReceiverName`, `ReceiverPhone`, `ShippingAddress`, `PaymentID`, `ShippingMethodID`, `PaymentStatus`, `EmployeeID`, `ShippingFee`, `CreateAt`, `Status`, `AppliedPromotionID`, `SubTotal`, `DiscountAmount`, `FinalAmount` FROM `Order` WHERE `OrderID`=@Id FOR UPDATE", [DbCommands.P("@Id", id)], conn, tx, ct)).SingleOrDefault();
    }
    // Tìm kiếm đơn hàng theo từ khóa và phân trang.
    public Task<List<Entity>> Search(string query, int limit, int offset, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return Query("SELECT `OrderID`, `UserID`, `AddressID`, `ReceiverName`, `ReceiverPhone`, `ShippingAddress`, `PaymentID`, `ShippingMethodID`, `PaymentStatus`, `EmployeeID`, `ShippingFee`, `CreateAt`, `Status`, `AppliedPromotionID`, `SubTotal`, `DiscountAmount`, `FinalAmount` FROM `Order` WHERE (`ReceiverName` LIKE @Query OR `ReceiverPhone` LIKE @Query OR `ShippingAddress` LIKE @Query OR `PaymentStatus` LIKE @Query OR `Status` LIKE @Query) ORDER BY `OrderID` LIMIT @Limit OFFSET @Offset", [DbCommands.P("@Query", "%" + query + "%"), DbCommands.P("@Limit", limit), DbCommands.P("@Offset", offset)], conn, tx, ct);
    }
    // Đếm đơn hàng phù hợp với điều kiện tìm kiếm.
    public async Task<long> Count(string query = "", MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        var result = await DbCommands.Read("SELECT COUNT(*) FROM `Order` WHERE (`ReceiverName` LIKE @Query OR `ReceiverPhone` LIKE @Query OR `ShippingAddress` LIKE @Query OR `PaymentStatus` LIKE @Query OR `Status` LIKE @Query)", [DbCommands.P("@Query", "%" + query + "%")], r => r.GetInt64(0), conn, tx, ct);
        return result[0];
    }
    // Thêm đơn hàng và trả mã bản ghi mới.
    public Task<int> Insert(Entity entity, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return DbCommands.Write("INSERT INTO `Order` (`UserID`, `AddressID`, `ReceiverName`, `ReceiverPhone`, `ShippingAddress`, `PaymentID`, `ShippingMethodID`, `PaymentStatus`, `EmployeeID`, `ShippingFee`, `CreateAt`, `Status`, `AppliedPromotionID`, `SubTotal`, `DiscountAmount`) VALUES (@UserID, @AddressID, @ReceiverName, @ReceiverPhone, @ShippingAddress, @PaymentID, @ShippingMethodID, @PaymentStatus, @EmployeeID, @ShippingFee, @CreateAt, @Status, @AppliedPromotionID, @SubTotal, @DiscountAmount)", [DbCommands.P("@UserID", entity.UserID), DbCommands.P("@AddressID", entity.AddressID), DbCommands.P("@ReceiverName", entity.ReceiverName), DbCommands.P("@ReceiverPhone", entity.ReceiverPhone), DbCommands.P("@ShippingAddress", entity.ShippingAddress), DbCommands.P("@PaymentID", entity.PaymentID), DbCommands.P("@ShippingMethodID", entity.ShippingMethodID), DbCommands.P("@PaymentStatus", entity.PaymentStatus), DbCommands.P("@EmployeeID", entity.EmployeeID), DbCommands.P("@ShippingFee", entity.ShippingFee), DbCommands.P("@CreateAt", entity.CreateAt), DbCommands.P("@Status", entity.Status), DbCommands.P("@AppliedPromotionID", entity.AppliedPromotionID), DbCommands.P("@SubTotal", entity.SubTotal), DbCommands.P("@DiscountAmount", entity.DiscountAmount)], conn, tx, true, ct);
    }
    // Thực hiện truy vấn có tham số và trả danh sách đơn hàng.
    private Task<List<Entity>> Query(string sql, MySqlParameter[] parameters, MySqlConnection? conn, MySqlTransaction? tx, CancellationToken ct) => DbCommands.Read(sql,parameters,Map,conn,tx,ct);
    // Ánh xạ dòng dữ liệu truy vấn sang đối tượng đơn hàng.
    private static Entity Map(MySqlDataReader r) => new()
    {
        OrderID = r.GetInt32(0),
        UserID = r.GetInt32(1),
        AddressID = r.IsDBNull(2) ? null : r.GetInt32(2),
        ReceiverName = r.GetString(3),
        ReceiverPhone = r.GetString(4),
        ShippingAddress = r.GetString(5),
        PaymentID = r.GetInt32(6),
        ShippingMethodID = r.IsDBNull(7) ? null : r.GetInt32(7),
        PaymentStatus = r.GetString(8),
        EmployeeID = r.IsDBNull(9) ? null : r.GetInt32(9),
        ShippingFee = r.GetDecimal(10),
        CreateAt = r.GetDateTime(11),
        Status = r.GetString(12),
        AppliedPromotionID = r.IsDBNull(13) ? null : r.GetInt32(13),
        SubTotal = r.GetDecimal(14),
        DiscountAmount = r.GetDecimal(15),
        FinalAmount = r.GetDecimal(16),
    };
}
