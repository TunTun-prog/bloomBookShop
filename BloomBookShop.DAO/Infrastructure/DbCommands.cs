// Mục đích: thực thi ADO.NET, sở hữu connection khi không được truyền transaction; phụ thuộc MySqlConnector.
using MySqlConnector;
using BloomBookShop.DAO.Exceptions;
namespace BloomBookShop.DAO.Infrastructure;
// Thực hiện truy vấn có tham số và quản lý tài nguyên kết nối.
public static class DbCommands
{
    // Thực hiện truy vấn và ánh xạ các dòng kết quả, tự giải phóng tài nguyên.
    public static async Task<List<T>> Read<T>(string sql, MySqlParameter[] parameters, Func<MySqlDataReader,T> map, MySqlConnection? conn, MySqlTransaction? tx, CancellationToken ct)
    {
        await using var owned = conn is null ? DbConnectionFactory.CreateConnection() : null;
        var connection = conn ?? owned!;
        try
        {
            if (owned is not null) await connection.OpenAsync(ct);
            await using var command = new MySqlCommand(sql, connection, tx);
            command.Parameters.AddRange(parameters);
            await using var reader = await command.ExecuteReaderAsync(ct);
            var result = new List<T>();
            while (await reader.ReadAsync(ct)) result.Add(map(reader));
            return result;
        }
        catch (MySqlException ex) { throw new DAOException("Không thể đọc dữ liệu MySQL.", ex); }
    }

    // Thực hiện lệnh ghi và trả mã mới hoặc số dòng bị ảnh hưởng.
    public static async Task<int> Write(string sql, MySqlParameter[] parameters, MySqlConnection? conn, MySqlTransaction? tx, bool identity, CancellationToken ct)
    {
        await using var owned = conn is null ? DbConnectionFactory.CreateConnection() : null;
        var connection = conn ?? owned!;
        try
        {
            if (owned is not null) await connection.OpenAsync(ct);
            await using var command = new MySqlCommand(sql, connection, tx);
            command.Parameters.AddRange(parameters);
            var changed = await command.ExecuteNonQueryAsync(ct);
            return identity ? checked((int)command.LastInsertedId) : changed;
        }
        catch (MySqlException ex) { throw new DAOException("Không thể ghi dữ liệu MySQL.", ex); }
    }

    // Tạo tham số truy vấn, chuyển giá trị rỗng thành NULL.
    public static MySqlParameter P(string name, object? value) => new(name, value ?? DBNull.Value);
}
