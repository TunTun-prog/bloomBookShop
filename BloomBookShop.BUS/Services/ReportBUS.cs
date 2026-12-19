// Mục đích: doanh thu/lợi nhuận dựa trên snapshot đơn hoàn thành; phụ thuộc DAO, tính toán nằm tại BUS.
using BloomBookShop.DAO.DataAccess;
using BloomBookShop.DTO.Entities;
using BloomBookShop.BUS.Infrastructure;
using BloomBookShop.BUS.Models;
namespace BloomBookShop.BUS.Services;
// Xử lý nghiệp vụ dữ liệu.
public sealed class ReportBUS
{
    // Phân bổ giảm giá theo tỷ lệ, giữ đúng tổng đến từng xu.
    public static IReadOnlyList<decimal> AllocateDiscount(IReadOnlyList<decimal> amounts,decimal discount)
    {
        var total=amounts.Sum();ValidationUtil.Require(amounts.All(x=>x>=0)&&discount>=0&&discount<=total,"Phân bổ giảm giá không hợp lệ.");
        if(total==0)return amounts.Select(_=>0m).ToList();
        var raw=amounts.Select(x=>discount*x/total).ToArray();var result=raw.Select(x=>decimal.Floor(x*100)/100).ToArray();
        var remaining=(int)decimal.Round((discount-result.Sum())*100,0,MidpointRounding.AwayFromZero);
        foreach(var index in Enumerable.Range(0,result.Length).OrderByDescending(i=>raw[i]-result[i]).Take(remaining))result[index]+=0.01m;
        return result;
    }
    // Tính báo cáo doanh số hoặc thu chi theo nhóm và kỳ được chọn.
    public async Task<ReportResult> GetSales(DateTime from,DateTime to,string group,string period,int actorId,CancellationToken ct=default)
    {
        await AuthorizationUtil.Staff(actorId,ct:ct);ValidationUtil.Require(from.Year>=1000&&to.Date<DateTime.MaxValue.Date&&from.Date<=to.Date&&group is "revenue" or "employee" or "customer" or "product" or "expense" or "cashflow","Bộ lọc thống kê không hợp lệ.");
        ValidationUtil.Require(period is "day" or "month" or "quarter" or "year","Kỳ thống kê không hợp lệ.");
        return await TransactionRunner.Run(async(conn,tx)=>{
            var end=to.Date.AddDays(1);var orders=(await new OrderDAO().FindByDateRange(from.Date,end,conn,tx,ct)).Where(x=>x.Status=="Completed").ToList();
            if(group is "expense" or "cashflow")
            {
                var receipts=await new GoodsReceivedNoteDAO().FindCompletedInPeriod(from.Date,end,conn,tx,ct);
                return AggregateCashFlow(group=="expense"?[]:orders,receipts,period);
            }
            var details=await new OrderDetailDAO().FindByDateRange(from.Date,end,conn,tx,ct);
            var books=(await new BookDAO().FindUsedInPeriod(from.Date,end,conn,tx,ct)).ToDictionary(x=>x.BookID,x=>x.BookName);
            var staff=(await new EmployeeDAO().FindUsedInPeriod(from.Date,end,conn,tx,ct)).ToDictionary(x=>x.EmployeeID,x=>x.LastName+" "+x.FirstName);
            var customers=(await new UserDAO().FindUsedInPeriod(from.Date,end,conn,tx,ct)).ToDictionary(x=>x.UserID,x=>x.LastName+" "+x.FirstName);
            return Aggregate(orders,details,books,staff,customers,group,period);
        },ct);
    }
    // Gộp thu từ đơn hoàn thành và chi nhập hàng theo kỳ.
    public static ReportResult AggregateCashFlow(IEnumerable<Order> orders,IEnumerable<GoodsReceivedNote> receipts,string period)
    {
        ValidationUtil.Require(period is "day" or "month" or "quarter" or "year","Kỳ thống kê không hợp lệ.");
        var facts=orders.Where(o=>o.Status=="Completed").Select(o=>new{At=o.CreateAt,Income=o.FinalAmount,Expense=0m,Orders=1,Receipts=0})
            .Concat(receipts.Where(r=>r.Status=="Completed"&&r.CompletedDate.HasValue).Select(r=>new{At=r.CompletedDate!.Value,Income=0m,Expense=r.FinalAmount,Orders=0,Receipts=1}));
        var rows=facts.GroupBy(x=>Period(x.At,period)).OrderBy(g=>g.Key,StringComparer.Ordinal).Select(g=>new ReportRow(g.Key,PeriodName(g.First().At,period),g.Sum(x=>x.Orders),0,0m,0m){Income=g.Sum(x=>x.Income),Expense=g.Sum(x=>x.Expense),ReceiptCount=g.Sum(x=>x.Receipts)}).ToList();
        return new ReportResult(rows,0m,0m,rows.Sum(x=>x.OrderCount)){Income=rows.Sum(x=>x.Income),Expense=rows.Sum(x=>x.Expense),ReceiptCount=rows.Sum(x=>x.ReceiptCount)};
    }
    // Gộp doanh thu, số lượng và lợi nhuận theo nhóm thống kê.
    private static ReportResult Aggregate(List<Order> orders,List<OrderDetail> details,Dictionary<int,string> books,Dictionary<int,string> staff,Dictionary<int,string> customers,string group,string period)
    {
        var facts=new List<(string Code,string Name,string PeriodCode,string PeriodName,int Order,int Quantity,decimal Revenue,decimal Profit)>();
        foreach(var order in orders)
        {
            var items=details.Where(x=>x.OrderID==order.OrderID).OrderBy(x=>x.OrderDetailID).ToList();var discounts=AllocateDiscount(items.Select(x=>x.UnitPrice*x.Quantity).ToList(),order.DiscountAmount);
            for(var i=0;i<items.Count;i++)
            {
                var item=items[i];var code=group=="product"?item.BookID.ToString():group=="employee"?(order.EmployeeID??0).ToString():group=="customer"?order.UserID.ToString():Period(order.CreateAt,period);
                var name=group=="product"?books.GetValueOrDefault(item.BookID,code):group=="employee"?staff.GetValueOrDefault(order.EmployeeID??0,"Chưa phân công"):group=="customer"?customers.GetValueOrDefault(order.UserID,code):PeriodName(order.CreateAt,period);
                var revenue=item.UnitPrice*item.Quantity-discounts[i];facts.Add((code,name,Period(order.CreateAt,period),PeriodName(order.CreateAt,period),order.OrderID,item.Quantity,revenue,revenue-item.CostPrice*item.Quantity));
            }
        }
        var rows=facts.GroupBy(x=>(x.Code,x.Name)).Select(g=>new ReportRow(g.Key.Code,g.Key.Name,g.Select(x=>x.Order).Distinct().Count(),g.Sum(x=>x.Quantity),g.Sum(x=>x.Revenue),g.Sum(x=>x.Profit))).ToList();
        rows=group=="revenue"?rows.OrderBy(x=>x.Code,StringComparer.Ordinal).ToList():rows.OrderByDescending(x=>x.Revenue).ThenBy(x=>x.Code,StringComparer.Ordinal).ToList();
        var periodRows=facts.GroupBy(x=>(x.Code,x.Name,x.PeriodCode,x.PeriodName)).Select(g=>new ReportRow(g.Key.Code,g.Key.Name,g.Select(x=>x.Order).Distinct().Count(),g.Sum(x=>x.Quantity),g.Sum(x=>x.Revenue),g.Sum(x=>x.Profit)){PeriodCode=g.Key.PeriodCode,PeriodName=g.Key.PeriodName}).OrderBy(x=>x.PeriodCode,StringComparer.Ordinal).ThenBy(x=>x.Code,StringComparer.Ordinal).ToList();
        return new ReportResult(rows,rows.Sum(x=>x.Revenue),rows.Sum(x=>x.Profit),orders.Count){PeriodRows=periodRows};
    }
    // Tạo mã kỳ ngày, tháng, quý hoặc năm để nhóm và sắp xếp dữ liệu.
    private static string Period(DateTime at,string period)=>period switch{"day"=>at.ToString("yyyy-MM-dd"),"month"=>at.ToString("yyyy-MM"),"quarter"=>$"{at.Year}-Q{(at.Month-1)/3+1}",_=>at.Year.ToString()};
    // Tạo nhãn ngày, tháng, quý hoặc năm bằng tiếng Việt.
    private static string PeriodName(DateTime at,string period)=>period switch{"day"=>at.ToString("dd/MM/yyyy"),"month"=>$"Tháng {at.Month}/{at.Year}","quarter"=>$"Quý {(at.Month-1)/3+1}/{at.Year}",_=>at.Year.ToString()};
}
