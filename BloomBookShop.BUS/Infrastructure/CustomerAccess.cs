// Mục đích: khóa chủ sở hữu khi thao tác nhiều bảng; phụ thuộc UserDAO.
using MySqlConnector;
using BloomBookShop.DAO.DataAccess;
using BloomBookShop.DTO.Entities;
namespace BloomBookShop.BUS.Infrastructure;
// Kiểm tra và khóa tài khoản khách hàng khi thực hiện giao dịch.
internal static class CustomerAccess
{
    // Khóa bản ghi khách hàng và kiểm tra tài khoản còn hoạt động.
    internal static async Task<User> Lock(int userId,MySqlConnection conn,MySqlTransaction tx,CancellationToken ct)
    {
        var user=await new UserDAO().FindByIdForUpdate(userId,conn,tx,ct);
        ValidationUtil.Require(user is not null && user.Status=="Active","Khách hàng không tồn tại hoặc đã bị khóa.");
        return user!;
    }
}
