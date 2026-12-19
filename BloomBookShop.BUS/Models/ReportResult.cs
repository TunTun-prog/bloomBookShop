// Mục đích: kết quả tính báo cáo tại BUS, không phải DTO ánh xạ database; phụ thuộc kiểu .NET.
namespace BloomBookShop.BUS.Models;
// Dữ liệu một dòng thống kê.
public sealed record ReportRow(string Code,string Name,int OrderCount,int Quantity,decimal Revenue,decimal Profit)
{
    // Mã kỳ dùng để ghép dữ liệu của từng đối tượng vào cột tháng hoặc quý.
    public string PeriodCode { get; init; } = string.Empty;
    // Nhãn kỳ bằng tiếng Việt.
    public string PeriodName { get; init; } = string.Empty;
    // Tổng giá trị đơn hoàn thành gồm phí vận chuyển.
    public decimal Income { get; init; }
    // Tổng giá trị phiếu nhập hoàn thành sau chiết khấu.
    public decimal Expense { get; init; }
    // Số phiếu nhập hoàn thành trong kỳ.
    public int ReceiptCount { get; init; }
    // Chênh lệch thu trừ chi nhập hàng, không phải lợi nhuận kế toán.
    public decimal Balance => Income-Expense;
}
// Dữ liệu kết quả thống kê.
public sealed record ReportResult(IReadOnlyList<ReportRow> Rows,decimal Revenue,decimal Profit,int OrderCount)
{
    // Phân bổ theo kỳ của từng đối tượng; danh sách Rows vẫn giữ tổng theo đối tượng.
    public IReadOnlyList<ReportRow> PeriodRows { get; init; } = Array.Empty<ReportRow>();
    // Tổng thu của các kỳ.
    public decimal Income { get; init; }
    // Tổng chi nhập hàng của các kỳ.
    public decimal Expense { get; init; }
    // Tổng số phiếu nhập đã hoàn thành.
    public int ReceiptCount { get; init; }
    // Tổng thu trừ tổng chi nhập hàng.
    public decimal Balance => Income-Expense;
}
