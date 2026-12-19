// Mục đích: truy vấn bảng Books, chỉ thao tác ADO.NET, không tính nghiệp vụ.
// Phụ thuộc: DTO, DbCommands và MySqlConnector; dùng lại conn/tx do BUS truyền.
using MySqlConnector;
using BloomBookShop.DAO.Infrastructure;
using Entity = BloomBookShop.DTO.Entities.Book;
namespace BloomBookShop.DAO.DataAccess;
// Truy cập dữ liệu sách.
public sealed partial class BookDAO
{
    // Đọc danh sách sách theo phạm vi được phép.
    public Task<List<Entity>> FindAll(int limit = 20, int offset = 0, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return Query("SELECT `BookID`, `BookName`, `ISBN`, `PublicationYear`, `PublisherName`, `QuotedPrice`, `AuthorName`, `ImageURL`, `PageCount`, `Description`, `Status`, `CoverType`, `SalePrice`, `StockQuantity`, `AverageCost`, `MinStock` FROM `Books` ORDER BY `BookID` LIMIT @Limit OFFSET @Offset", [DbCommands.P("@Limit", limit), DbCommands.P("@Offset", offset)], conn, tx, ct);
    }
    // Tìm sách theo mã.
    public async Task<Entity?> FindById(int id, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return (await Query("SELECT `BookID`, `BookName`, `ISBN`, `PublicationYear`, `PublisherName`, `QuotedPrice`, `AuthorName`, `ImageURL`, `PageCount`, `Description`, `Status`, `CoverType`, `SalePrice`, `StockQuantity`, `AverageCost`, `MinStock` FROM `Books` WHERE `BookID`=@Id", [DbCommands.P("@Id", id)], conn, tx, ct)).SingleOrDefault();
    }
    // Tìm và khóa sách theo mã để cập nhật trong giao dịch.
    public async Task<Entity?> FindByIdForUpdate(int id, MySqlConnection conn, MySqlTransaction tx, CancellationToken ct = default)
    {
        return (await Query("SELECT `BookID`, `BookName`, `ISBN`, `PublicationYear`, `PublisherName`, `QuotedPrice`, `AuthorName`, `ImageURL`, `PageCount`, `Description`, `Status`, `CoverType`, `SalePrice`, `StockQuantity`, `AverageCost`, `MinStock` FROM `Books` WHERE `BookID`=@Id FOR UPDATE", [DbCommands.P("@Id", id)], conn, tx, ct)).SingleOrDefault();
    }
    // Tìm kiếm sách theo từ khóa và phân trang.
    public Task<List<Entity>> Search(string query, int limit, int offset, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return Query("SELECT `BookID`, `BookName`, `ISBN`, `PublicationYear`, `PublisherName`, `QuotedPrice`, `AuthorName`, `ImageURL`, `PageCount`, `Description`, `Status`, `CoverType`, `SalePrice`, `StockQuantity`, `AverageCost`, `MinStock` FROM `Books` WHERE (`BookName` LIKE @Query OR `ISBN` LIKE @Query OR `PublisherName` LIKE @Query OR `AuthorName` LIKE @Query OR `ImageURL` LIKE @Query OR `Status` LIKE @Query OR `CoverType` LIKE @Query) ORDER BY `BookID` LIMIT @Limit OFFSET @Offset", [DbCommands.P("@Query", "%" + query + "%"), DbCommands.P("@Limit", limit), DbCommands.P("@Offset", offset)], conn, tx, ct);
    }
    // Đếm sách phù hợp với điều kiện tìm kiếm.
    public async Task<long> Count(string query = "", MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        var result = await DbCommands.Read("SELECT COUNT(*) FROM `Books` WHERE (`BookName` LIKE @Query OR `ISBN` LIKE @Query OR `PublisherName` LIKE @Query OR `AuthorName` LIKE @Query OR `ImageURL` LIKE @Query OR `Status` LIKE @Query OR `CoverType` LIKE @Query)", [DbCommands.P("@Query", "%" + query + "%")], r => r.GetInt64(0), conn, tx, ct);
        return result[0];
    }
    // Thêm sách và trả mã bản ghi mới.
    public Task<int> Insert(Entity entity, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return DbCommands.Write("INSERT INTO `Books` (`BookName`, `ISBN`, `PublicationYear`, `PublisherName`, `QuotedPrice`, `AuthorName`, `ImageURL`, `PageCount`, `Description`, `Status`, `CoverType`, `SalePrice`, `StockQuantity`, `AverageCost`, `MinStock`) VALUES (@BookName, @ISBN, @PublicationYear, @PublisherName, @QuotedPrice, @AuthorName, @ImageURL, @PageCount, @Description, @Status, @CoverType, @SalePrice, @StockQuantity, @AverageCost, @MinStock)", [DbCommands.P("@BookName", entity.BookName), DbCommands.P("@ISBN", entity.ISBN), DbCommands.P("@PublicationYear", entity.PublicationYear), DbCommands.P("@PublisherName", entity.PublisherName), DbCommands.P("@QuotedPrice", entity.QuotedPrice), DbCommands.P("@AuthorName", entity.AuthorName), DbCommands.P("@ImageURL", entity.ImageURL), DbCommands.P("@PageCount", entity.PageCount), DbCommands.P("@Description", entity.Description), DbCommands.P("@Status", entity.Status), DbCommands.P("@CoverType", entity.CoverType), DbCommands.P("@SalePrice", entity.SalePrice), DbCommands.P("@StockQuantity", entity.StockQuantity), DbCommands.P("@AverageCost", entity.AverageCost), DbCommands.P("@MinStock", entity.MinStock)], conn, tx, true, ct);
    }
    // Cập nhật thông tin sách theo quyền và ràng buộc hiện có.
    public Task<int> Update(Entity entity, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return DbCommands.Write("UPDATE `Books` SET `BookName`=@BookName, `ISBN`=@ISBN, `PublicationYear`=@PublicationYear, `PublisherName`=@PublisherName, `QuotedPrice`=@QuotedPrice, `AuthorName`=@AuthorName, `ImageURL`=@ImageURL, `PageCount`=@PageCount, `Description`=@Description, `Status`=@Status, `CoverType`=@CoverType, `SalePrice`=@SalePrice, `MinStock`=@MinStock WHERE `BookID`=@Id", [DbCommands.P("@BookName", entity.BookName), DbCommands.P("@ISBN", entity.ISBN), DbCommands.P("@PublicationYear", entity.PublicationYear), DbCommands.P("@PublisherName", entity.PublisherName), DbCommands.P("@QuotedPrice", entity.QuotedPrice), DbCommands.P("@AuthorName", entity.AuthorName), DbCommands.P("@ImageURL", entity.ImageURL), DbCommands.P("@PageCount", entity.PageCount), DbCommands.P("@Description", entity.Description), DbCommands.P("@Status", entity.Status), DbCommands.P("@CoverType", entity.CoverType), DbCommands.P("@SalePrice", entity.SalePrice), DbCommands.P("@MinStock", entity.MinStock), DbCommands.P("@Id", entity.BookID)], conn, tx, false, ct);
    }
    // Xóa sách theo mã, kiểm tra các ràng buộc liên quan.
    public Task<int> DeleteById(int id, MySqlConnection? conn = null, MySqlTransaction? tx = null, CancellationToken ct = default)
    {
        return DbCommands.Write("DELETE FROM `Books` WHERE `BookID`=@Id", [DbCommands.P("@Id", id)], conn, tx, false, ct);
    }
    // Thực hiện truy vấn có tham số và trả danh sách đầu sách.
    private Task<List<Entity>> Query(string sql, MySqlParameter[] parameters, MySqlConnection? conn, MySqlTransaction? tx, CancellationToken ct) => DbCommands.Read(sql,parameters,Map,conn,tx,ct);
    // Ánh xạ dòng dữ liệu truy vấn sang đối tượng sách.
    private static Entity Map(MySqlDataReader r) => new()
    {
        BookID = r.GetInt32(0),
        BookName = r.GetString(1),
        ISBN = r.IsDBNull(2) ? null : r.GetString(2),
        PublicationYear = r.GetInt32(3),
        PublisherName = r.GetString(4),
        QuotedPrice = r.GetDecimal(5),
        AuthorName = r.IsDBNull(6) ? null : r.GetString(6),
        ImageURL = r.GetString(7),
        PageCount = r.IsDBNull(8) ? null : r.GetInt32(8),
        Description = r.IsDBNull(9) ? null : r.GetString(9),
        Status = r.GetString(10),
        CoverType = r.GetString(11),
        SalePrice = r.GetDecimal(12),
        StockQuantity = r.GetInt32(13),
        AverageCost = r.GetDecimal(14),
        MinStock = r.GetInt32(15),
    };
}






















































