// Mục đích: truy vấn bảng Users, chỉ thao tác ADO.NET, không tính nghiệp vụ.
// Phụ thuộc: DTO, DbCommands và MySqlConnector; dùng lại conn/tx do BUS truyền.
using MySqlConnector;
using BloomBookShop.DAO.Infrastructure;
using Entity = BloomBookShop.DTO.Entities.User;
using System.Data.Common;
namespace BloomBookShop.DAO.DataAccess;
// Truy cập dữ liệu khách hàng.
public sealed partial class UserDAO
{
    //Đọc danh sách khách hàng theo phạm vi được phép.
    public Task<List<Entity>> FindAll(int limit = 20, int offset = 0, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return Query("SELECT `UserID`, `UserName`, `NumberPhone`, `FirstName`, `LastName`, `Email`, `Gender`, `Status`, `Password` FROM `Users` ORDER BY `UserID` LIMIT @Limit OFFSET @Offset", [DbCommands.P("@Limit", limit), DbCommands.P("@Offset", offset)], conn, tx, ct);
    }

    
    //Tìm khách hàng theo mã.
    public async Task<Entity?> FindById(int id, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return (await Query("SELECT `UserID`, `UserName`, `NumberPhone`, `FirstName`, `LastName`, `Email`, `Gender`, `Status`, `Password` FROM `Users` WHERE `UserID`=@Id", [DbCommands.P("@Id", id)], conn, tx, ct)).SingleOrDefault();
    }
    

    
    // Tìm và khóa khách hàng theo mã để cập nhật trong giao dịch.
    public async Task<Entity?> FindByIdForUpdate(int id, MySqlConnection conn, MySqlTransaction tx, CancellationToken ct = default)
    {
        return (await Query("SELECT `UserID`, `UserName`, `NumberPhone`, `FirstName`, `LastName`, `Email`, `Gender`, `Status`, `Password` FROM `Users` WHERE `UserID`=@Id FOR UPDATE", [DbCommands.P("@Id", id)], conn, tx, ct)).SingleOrDefault();
    }

    
    // Tìm kiếm khách hàng theo từ khóa và phân trang.
    public Task<List<Entity>> Search(string query, int limit, int offset, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return Query("SELECT `UserID`, `UserName`, `NumberPhone`, `FirstName`, `LastName`, `Email`, `Gender`, `Status`, `Password` FROM `Users` WHERE (`UserName` LIKE @Query OR `NumberPhone` LIKE @Query OR `FirstName` LIKE @Query OR `LastName` LIKE @Query OR `Email` LIKE @Query OR `Gender` LIKE @Query OR `Status` LIKE @Query) ORDER BY `UserID` LIMIT @Limit OFFSET @Offset", [DbCommands.P("@Query", "%" + query + "%"), DbCommands.P("@Limit", limit), DbCommands.P("@Offset", offset)], conn, tx, ct);
    }

    
    // Đếm khách hàng phù hợp với điều kiện tìm kiếm.
    public async Task<long> Count(string query = "", MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        var result = await DbCommands.Read("SELECT COUNT(*) FROM `Users` WHERE (`UserName` LIKE @Query OR `NumberPhone` LIKE @Query OR `FirstName` LIKE @Query OR `LastName` LIKE @Query OR `Email` LIKE @Query OR `Gender` LIKE @Query OR `Status` LIKE @Query)", [DbCommands.P("@Query", "%" + query + "%")], r => r.GetInt64(0), conn, tx, ct);
        return result[0];
    }
    // Thêm khách hàng và trả mã bản ghi mới.
    public Task<int> Insert(Entity entity, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return DbCommands.Write("INSERT INTO `Users` (`UserName`, `NumberPhone`, `FirstName`, `LastName`, `Email`, `Gender`, `Status`, `Password`) VALUES (@UserName, @NumberPhone, @FirstName, @LastName, @Email, @Gender, @Status, @Password)", [DbCommands.P("@UserName", entity.UserName), DbCommands.P("@NumberPhone", entity.NumberPhone), DbCommands.P("@FirstName", entity.FirstName), DbCommands.P("@LastName", entity.LastName), DbCommands.P("@Email", entity.Email), DbCommands.P("@Gender", entity.Gender), DbCommands.P("@Status", entity.Status), DbCommands.P("@Password", entity.Password)], conn, tx, true, ct);
    }
    // Cập nhật thông tin khách hàng theo quyền và ràng buộc hiện có.
    public Task<int> Update(Entity entity, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return DbCommands.Write("UPDATE `Users` SET `UserName`=@UserName, `NumberPhone`=@NumberPhone, `FirstName`=@FirstName, `LastName`=@LastName, `Email`=@Email, `Gender`=@Gender, `Status`=@Status, `Password`=@Password WHERE `UserID`=@Id", [DbCommands.P("@UserName", entity.UserName), DbCommands.P("@NumberPhone", entity.NumberPhone), DbCommands.P("@FirstName", entity.FirstName), DbCommands.P("@LastName", entity.LastName), DbCommands.P("@Email", entity.Email), DbCommands.P("@Gender", entity.Gender), DbCommands.P("@Status", entity.Status), DbCommands.P("@Password", entity.Password), DbCommands.P("@Id", entity.UserID)], conn, tx, false, ct);
    }
    // Xóa khách hàng theo mã, kiểm tra các ràng buộc liên quan.
    public Task<int> DeleteById(int id, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return DbCommands.Write("DELETE FROM `Users` WHERE `UserID`=@Id", [DbCommands.P("@Id", id)], conn, tx, false, ct);
    }
    // Thực hiện truy vấn có tham số và trả danh sách khách hàng.
    private Task<List<Entity>> Query(string sql, MySqlParameter[] parameters, MySqlConnection? conn, MySqlTransaction? tx, CancellationToken ct) => DbCommands.Read(sql,parameters,Map,conn,tx,ct);
    // Ánh xạ dòng dữ liệu truy vấn sang đối tượng khách hàng.
    private static Entity Map(MySqlDataReader r) => new()
    {
        UserID = r.GetInt32(0),
        UserName = r.GetString(1),
        NumberPhone = r.GetString(2),
        FirstName = r.GetString(3),
        LastName = r.GetString(4),
        Email = r.GetString(5),
        Gender = r.GetString(6),
        Status = r.GetString(7),
        Password = r.GetString(8),
    };
}
