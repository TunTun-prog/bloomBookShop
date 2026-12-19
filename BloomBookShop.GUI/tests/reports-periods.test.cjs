const {test}=require('node:test'),assert=require('node:assert/strict');
const {runtime,tick}=require('./remote-fixture.cjs');

async function report(group,time,data,filters={}){
  const f=await runtime('SuperAdmin');f.report(data);
  const {api,C}=f.admin(),charts=[],mountCharts=C.mountCharts;
  C.mountCharts=()=>{charts.splice(0,charts.length,...C.chartSpecs);C.chartSpecs=[];};
  C.key='thong-ke';C.state().reportGroup=group;C.state().filters={time,year:'2026',...filters};
  api.render('/admin/thong-ke',new URLSearchParams());await tick();api.render('/admin/thong-ke',new URLSearchParams());
  return {f,api,C,charts,mountCharts};
}
const zero={orderCount:0,quantity:0,revenue:0,profit:0,receiptCount:0,income:0,expense:0,balance:0};

test('Tháng/Quý lấy cả năm, bỏ chọn kỳ đơn lẻ và ưu tiên kỳ đang chọn trên cả 6 nhóm',async()=>{
  for(const time of ['Tháng','Quý'])for(let group=0;group<6;group++){
    const {f,C}=await report(group,time,{rows:[],periodRows:[],...zero},{month:'2',quarter:'3',period:'day'});
    const q=new URLSearchParams(f.requests.filter(r=>r.route.startsWith('/reports?')).at(-1).route.split('?')[1]);
    assert.equal(q.get('from'),'2026-01-01');assert.equal(q.get('to'),'2026-12-31');assert.equal(q.get('period'),time==='Tháng'?'month':'quarter');
    const fields=C.reportTimeFields();assert.doesNotMatch(fields,/name="(?:month|quarter|period)"/);assert.match(fields,/name="year"/);
  }
});

test('Doanh thu đủ 12 tháng/4 quý, bù 0 kỳ trống; bảng và xuất cùng số liệu biểu đồ cột nhóm',async()=>{
  for(const [time,code,count] of [['Tháng','2026-12',12],['Quý','2026-Q4',4]]){
    const {f,C,charts}=await report(0,time,{rows:[{...zero,code,name:'Kỳ cuối',revenue:300,profit:90,orderCount:2}],revenue:300,profit:90,orderCount:2});
    const chart=charts.find(x=>x.id==='report-finance');assert.equal(chart.labels.length,count);assert.equal(chart.type,'bar');assert.equal(chart.grouped,true);
    assert.equal(chart.labels[0],time+' 1');assert.equal(chart.labels.at(-1),time+' '+count);
    assert.equal(chart.datasets.every(d=>!d.type||d.type==='bar'),true);
    assert.equal(chart.datasets[0].data.slice(0,-1).every(x=>x===0),true);assert.equal(chart.datasets[0].data.at(-1),300);
    assert.equal(chart.datasets[2].yAxisID,'count');assert.equal(C.exportData.rows.length,count);
    assert.equal(C.exportData.rows.at(-1)['Doanh thu'],300);assert.equal(C.exportData.rows[0]['Số đơn'],0);assert.equal(C.exportData.total,90);
    assert.match(f.nodes['#admin-content'].innerHTML,new RegExp('So sánh đủ '+count));
  }
});

test('Nhân viên/khách hàng/sản phẩm phân bổ đúng theo kỳ, bảng ma trận khớp tổng năm',async()=>{
  for(const group of [1,2,3])for(const [time,first,last] of [['Tháng','2026-01','2026-12'],['Quý','2026-Q1','2026-Q4']]){
    const rows=[{code:'1',name:'Đối tượng A',revenue:300,profit:100,orderCount:2,quantity:3},{code:'2',name:'Đối tượng B',revenue:200,profit:50,orderCount:1,quantity:2}];
    const periodRows=[{...rows[0],periodCode:first,revenue:100,orderCount:1,quantity:1},{...rows[0],periodCode:last,revenue:200,orderCount:1,quantity:2},{...rows[1],periodCode:last}];
    const {C,charts}=await report(group,time,{rows,periodRows,revenue:500,profit:150,orderCount:3});
    const sales=charts.find(c=>c.id==='report-sales'),counts=charts.find(c=>c.id==='report-top');
    assert.equal(sales.labels.length,time==='Tháng'?12:4);assert.equal(sales.horizontal,undefined);assert.equal(sales.datasets[0].data[0],100);assert.equal(sales.datasets[0].data.at(-1),200);
    assert.equal(sales.datasets[1].data[0],0);assert.equal(sales.datasets[1].data.at(-1),200);
    assert.equal(counts.datasets[0].metric,'count');assert.equal(counts.datasets[0].data.at(-1),group===3?2:1);
    const row=C.exportData.rows[0];assert.equal(row[time+' 1'],100);assert.equal(row[time+' '+sales.labels.length],200);assert.equal(row['Tổng doanh thu'],300);
    assert.equal(C.exportData.total,500);assert.equal(Object.values(row).includes(undefined),false);
  }
});

test('Tổng chi/Thu–Chi đủ các kỳ, giữ số âm và thống nhất các cột xuất',async()=>{
  for(const group of [4,5])for(const [time,code,count] of [['Tháng','2026-02',12],['Quý','2026-Q2',4]]){
    const row={...zero,code,name:'Kỳ có dữ liệu',income:group===5?100:0,expense:200,balance:group===5?-100:-200,receiptCount:1,orderCount:group===5?1:0};
    const {C,charts}=await report(group,time,{...row,rows:[row]});
    const chart=charts.find(c=>c.id==='report-cashflow');assert.equal(chart.labels.length,count);assert.equal(chart.grouped,true);assert.equal(chart.datasets.every(d=>!d.type||d.type==='bar'),true);
    assert.equal(C.exportData.rows.length,count);assert.equal(C.exportData.rows[1]['Tổng chi'],200);assert.equal(C.exportData.rows[0]['Tổng chi'],0);
    assert.equal(C.exportData.total,group===5?-100:200);
  }
});

test('Top 10 vẫn xếp theo tổng năm và cả 10 bộ dữ liệu có màu pastel',async()=>{
  const rows=Array.from({length:12},(_,i)=>({code:String(i+1),name:'Sách '+(i+1),orderCount:1,quantity:i+1,revenue:1200-i*10,profit:100}));
  const data={rows,periodRows:rows.map(r=>({...r,periodCode:'2026-01'})),revenue:13740,profit:1200,orderCount:12};
  const {f,C,charts,mountCharts}=await report(3,'Tháng',data);assert.equal(C.exportData.rows.length,10);assert.equal(charts.find(c=>c.id==='report-sales').datasets.length,10);
  assert.equal(charts.find(c=>c.id==='report-top').datasets[0].label,'Sách 12');
  const configs=[];f.sandbox.Chart=f.sandbox.window.Chart=class{constructor(canvas,config){configs.push(config);}destroy(){}};
  f.nodes['#report-sales']={};f.nodes['#report-top']={};f.nodes['#report-share']={};
  // Dùng bộ dựng Chart thật của module với constructor giả để kiểm tra cấu hình cuối.
  C.chartSpecs=charts;mountCharts();
  const config=configs.find(c=>c.data.datasets.length===10);assert.ok(config);assert.equal(config.type,'bar');assert.equal(config.options.scales.x.stacked,false);
  assert.equal(config.options.scales.x.ticks.autoSkip,false);assert.equal(config.data.datasets.every(d=>/^#[A-F0-9]{6}$/i.test(d.backgroundColor)&&d.grouped),true);
  assert.equal(new Set(config.data.datasets.map(d=>d.backgroundColor)).size,10);
});

test('Ngày giữ khoảng ngày đã chọn; Năm giữ cấu hình báo cáo hiện có',async()=>{
  const {C,f,charts}=await report(0,'Ngày',{rows:[],...zero},{from:'2024-02-01',to:'2024-02-29'});
  const q=new URLSearchParams(f.requests.filter(r=>r.route.startsWith('/reports?')).at(-1).route.split('?')[1]);assert.equal(q.get('from'),'2024-02-01');assert.equal(q.get('to'),'2024-02-29');assert.equal(q.get('period'),'day');
  assert.equal(charts.find(c=>c.id==='report-finance').datasets[1].type,'line');assert.equal(C.exportData.rows.length,0);
});
