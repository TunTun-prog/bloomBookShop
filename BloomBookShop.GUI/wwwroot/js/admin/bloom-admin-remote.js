/* Bộ nối API cho các component quản trị hiện có; không thay layout/CSS. */
window.BloomAdminModules.push(C => {
  'use strict';
  const R=window.BloomRemote,{D,esc:E,toast,modal,table,money:M}=C;
  let busy=false;
  const failure=error=>{toast(error.message||'Chưa hoàn tất thao tác.');if(error.status===401)location.hash='/admin';};
  const run=fn=>(...args)=>{if(busy)return;busy=true;const buttons=[...document.querySelectorAll('.modal button[type=submit]')];buttons.forEach(b=>b.disabled=true);return Promise.resolve().then(()=>fn(...args)).catch(failure).finally(()=>{busy=false;buttons.forEach(b=>{if(b.isConnected)b.disabled=false;});});};
  const refresh=async(message,close=true,selectedId=null)=>{const key=C.key;await R.refresh();if(selectedId!==null&&key===C.key){const rows=key==='sach'?D.books:key==='khach-hang'?D.customers:D.receipts;const state=C.state();state.filters={};state.selected=String(selectedId);state.page=Math.floor(Math.max(0,rows.findIndex(x=>x.id===String(selectedId)))/state.size)+1;}if(close)C.closeModal();C.refresh();if(message)toast(message);};
  const request=R.request;
  C.role=R.state.role||'';
  C.avgCost=b=>b.avgCost||0;
  C.stockHistory=id=>D.ledger.filter(x=>String(x.bookID)===id).map(x=>({date:R.day(x.createAt),id:String(x.grnid||x.orderID),type:x.transactionType==='import'?'Nhập':x.transactionType==='sale_return'?'Hoàn':'Xuất',qty:x.quantity,old:x.oldValue,next:x.newValue}));
  C.actions.logout=()=>C.confirm('Đăng xuất khỏi quản trị?','Bạn sẽ kết thúc phiên đăng nhập hiện tại.',run(async()=>{await R.logout();location.hash='/admin';toast('Đã đăng xuất.');}),'Đăng xuất');
  C.actions.account=()=>{const me=D.currentStaff;modal('Thông tin nhân viên',`<form id="admin-account"><div class="account-identity"><span class="avatar">${E(me.name.slice(0,2))}</span><div><h3>${E(me.name)}</h3><span class="muted">${E(me.id)} · ${E(R.state.role)}</span></div></div><div class="form-grid">${C.field('name','Họ và tên',`<input name="name" value="${E(me.name)}" required/>`)}${C.field('email','Email',`<input type="email" name="email" value="${E(me.raw.email)}"/>`)}${C.field('phone','Số điện thoại',`<input name="phone" value="${E(me.raw.numberPhone)}" pattern="0[0-9]{9,10}" required/>`)}${C.field('role','Vai trò',`<input value="${E(R.state.role)}" readonly/>`)}</div>${C.formFooter('Lưu thay đổi')}</form>`);};
  C.forms['admin-account']=run(async v=>{await request('/account/me','PUT',{...R.names(v.name),email:v.email,numberPhone:v.phone});await refresh('Đã cập nhật hồ sơ.');});
  C.forms['admin-book-form']=run(async(v,form)=>{
    const existing=D.books.find(x=>x.id===form.dataset.id);let image=C.$('#book-photo-preview img')?.getAttribute('src')||'';
    const file=C.$('#admin-book-photo').files[0];if(file){const payload=new FormData();payload.append('file',file);image=(await request('/books/image','POST',payload)).url;}
    if(image.startsWith('data:'))throw new Error('Ảnh chưa tải lên server. Vui lòng chọn lại ảnh.');
    const category=D.categoryRows.find(x=>x.name===v.category);if(!category)throw new Error('Chọn danh mục hiện có.');
    const categoryIds=[Number(category.id),...(existing?.categoryIds||[]).slice(1)].filter((x,i,a)=>a.indexOf(x)===i);
    const book={...(existing?.raw||{}),bookID:Number(form.dataset.id)||0,bookName:v.name.trim(),authorName:v.author.trim()||null,publisherName:v.publisher.trim(),isbn:v.isbn||null,publicationYear:Number(v.year),quotedPrice:Number(v.original),salePrice:Number(v.price),pageCount:v.pages?Number(v.pages):null,coverType:v.binding==='Bìa cứng'?'HardCover':'PaperBack',status:v.visible==='true'?'show':'hide',minStock:Number(v.minStock),imageURL:image,description:v.description||null};
    const result=await request('/books/profile','POST',{book,categoryIds});C.state().selected=String(result.id);await refresh('Đã lưu sách.',true,result.id);
  });
  C.actions['book-toggle']=run(async el=>{const b=D.books.find(x=>x.id===el.dataset.id);await request('/books/'+b.id,'PUT',{...b.raw,status:b.visible?'hide':'show'});await refresh('Đã cập nhật hiển thị sách.',false);});
  C.actions['book-delete']=el=>{const b=D.books.find(x=>x.id===el.dataset.id);const used=D.orders.some(o=>o.items.some(i=>i.bookId===b.id));C.confirm(used?'Ẩn sách đã có giao dịch?':'Xóa sách?',used?'Sách đã bán sẽ được ẩn để giữ lịch sử giao dịch.':`Bạn muốn xóa “${b.name}”? Server sẽ kiểm tra các ràng buộc trước khi thực hiện.`,run(async()=>{const result=await request('/books/'+b.id,'DELETE');await refresh(result.result==='hidden'?'Sách có tham chiếu đã được ẩn.':'Đã xóa sách.');}),used?'Ẩn sách':'Xóa sách');};
  C.updateOrder=run(async(id,status)=>{const endpoint={'Đang xử lý':'confirm','Đang giao':'ship','Hoàn thành':'complete','Đã hủy':'cancel'}[status];if(!endpoint)throw new Error('Trạng thái không hợp lệ.');await request('/orders/admin/'+id+'/'+endpoint,'POST');await refresh('Đã cập nhật trạng thái đơn hàng.');});
  C.actions['order-confirm']=el=>C.updateOrder(el.dataset.id,'Đang xử lý');
  C.actions['order-cancel']=el=>C.confirm('Hủy đơn hàng?','Chỉ đơn chờ xác nhận được hủy. Server sẽ hoàn số lượng đã xuất theo quy tắc kho.',()=>C.updateOrder(el.dataset.id,'Đã hủy'),'Hủy đơn');
  C.forms['admin-order-status']=(v,form)=>C.updateOrder(form.dataset.id,v.status);
  const legacyOrder=o=>o?.raw.status==='Processing'&&o.items.some(item=>D.ledger.filter(x=>x.orderID===o.raw.orderID&&String(x.bookID)===item.bookId).reduce((sum,x)=>sum+(x.transactionType==='sale'?x.quantity:x.transactionType==='sale_return'?-x.quantity:0),0)!==item.qty);
  const detail=C.orderDetail;C.orderDetail=(o,actions=true)=>{
    let html=detail(o,actions);
    if(o&&actions&&legacyOrder(o)){html=`<div class="notice">Đơn cũ cần đối soát kho trước khi xác nhận. Khi hủy, chỉ hoàn lượng đã có bút toán xuất kho.</div>`+html;for(const action of ['order-confirm','order-status'])html=html.replace('data-aa="'+action+'"','data-aa="'+action+'" disabled title="Cần đối soát dữ liệu đơn cũ"');}
    return html+(o&&actions&&o.raw.paymentStatus==='Unpaid'&&o.raw.status!=='Cancelled'&&!/COD|khi nhận/i.test(o.payment)?`<div class="detail-actions">${C.button('order-paid','Xác nhận thanh toán',C.attr(o.id))}</div>`:'');
  };
  const receiptDetail=C.receiptDetail;C.receiptDetail=(o,actions=true)=>{
    let html=receiptDetail(o,actions);
    if(o&&actions&&o.raw.status==='Draft'&&o.raw.subTotal!==o.raw.finalAmount)html=`<div class="notice">Phiếu nháp cũ cần được lưu lại trước khi hoàn thành để áp dụng tổng sau chiết khấu.</div>`+html.replace('data-aa="receipt-complete"','data-aa="receipt-complete" disabled title="Chỉnh sửa và lưu lại phiếu nháp trước"');
    return html;
  };
  C.actions['order-paid']=el=>C.confirm('Xác nhận đã nhận thanh toán?','Chỉ xác nhận sau khi đã đối soát khoản thanh toán của khách hàng.',run(async()=>{await request('/orders/admin/'+el.dataset.id+'/paid','POST');await refresh('Đã xác nhận thanh toán.');}),'Xác nhận');
  C.actions['receipt-complete']=el=>C.confirm('Hoàn thành phiếu nhập?','Phiếu sẽ được khóa chỉnh sửa, tồn kho và giá nhập bình quân được cập nhật.',run(async()=>{await request('/receipts/'+el.dataset.id+'/complete','POST');await refresh('Đã hoàn thành phiếu nhập và cập nhật kho.');}),'Hoàn thành');
  C.forms['admin-receipt-form']=run(async(v,form)=>{const items=C.$$('.receipt-editor-row',form).map(row=>({bookID:Number(C.$('[name=bookId]',row).value),quantity:Number(C.$('[name=qty]',row).value),purchaseCost:Number(C.$('[name=price]',row).value),discountRate:Number(C.$('[name=discountRate]',row).value)}));const result=await request('/receipts/draft','POST',{id:Number(form.dataset.id)||0,supplierId:Number(D.suppliers.find(s=>s.name===v.supplier)?.id),employeeId:Number(D.staff.find(s=>s.name===v.staff)?.id),items});C.state().selected=String(result.id);await refresh('Đã lưu phiếu nhập.',true,result.id);});
  C.forms['admin-customer-form']=run(async(v,form)=>{const old=D.customers.find(x=>x.id===form.dataset.id);const customer={...(old?.raw||{}),userID:Number(form.dataset.id)||0,userName:v.userName,...R.names(v.name),email:old?.raw.email||'',gender:old?.raw.gender||'',numberPhone:v.phone,status:v.status==='Hoạt động'?'Active':'Lock',password:v.password||''};const address={...(old?.addressRaw||{}),receiverName:v.name,receiverPhone:v.phone,detailAddress:v.address,province:v.province,district:v.district||''};const result=await request('/customers/profile','POST',{customer,address});C.state().selected=String(result.id);await refresh('Đã lưu khách hàng.',true,result.id);});
  C.actions['customer-toggle']=run(async el=>{const x=D.customers.find(x=>x.id===el.dataset.id);await request('/customers/'+x.id+'/status','PUT',{active:x.status!=='Hoạt động'});await refresh('Đã cập nhật trạng thái khách hàng.',false);});
  C.forms['admin-promo-form']=run(async(v,form)=>{const on=key=>form.elements['part-'+key]?.checked;if(!['bill','voucher','product'].some(on)){toast('Chọn ít nhất một loại khuyến mãi cho chương trình.');return;}const promotion={promotionID:Number(form.dataset.id)||0,promotionName:v.name.trim(),startDate:v.start+'T00:00:00',finishDate:v.end+'T23:59:59'};const products=on('product')?C.$$('.promo-product-line',form).map(row=>({bookID:Number(C.$('[name=promoBook]',row).value),discountPercent:Number(C.$('[name=promoPercent]',row).value)})):[];if(new Set(products.map(p=>p.bookID)).size!==products.length){toast('Mỗi sách chỉ được chọn một lần trong chương trình.');return;}const payload={promotion,bill:on('bill')?{minOrderAmount:Number(v.minimum),discountPercent:Number(v.billPercent)}:null,voucher:on('voucher')?{voucherName:v.voucherName.trim(),voucherCode:v.code.trim().toUpperCase(),discountPercent:Number(v.voucherPercent)}:null,products};await request('/promotions'+(form.dataset.id?'/'+form.dataset.id:''),form.dataset.id?'PUT':'POST',payload);await refresh('Đã lưu khuyến mãi.');});
  const directoryForm=C.directoryForm;
  C.directoryForm=id=>{directoryForm(id);const form=C.$('#admin-directory-form');if(!form)return;
    const x=D[C.directories[C.key].key].find(x=>x.id===id);
    if(C.key==='nhan-vien'){form.querySelector('.form-grid').insertAdjacentHTML('afterbegin',`<label>Tên đăng nhập *<input name="userName" required value="${E(x?.raw.userName||'')}" ${id?'readonly':''}/></label>${!id?'<label>Mật khẩu *<input type="password" name="password" required minlength="8" autocomplete="new-password"/></label>':''}`);[...form.elements.role.options].filter(o=>!['Admin','SuperAdmin'].includes(o.value)).forEach(o=>o.remove());}
    const unsupported=C.key==='danh-muc'?['description','status']:C.key==='nha-cung-cap'?['contact','email','status']:[];
    unsupported.forEach(name=>{const input=form.elements[name];if(input){input.disabled=true;input.required=false;input.title='Thông tin này không có trong dữ liệu hiện tại.';}});
  };
  C.forms['admin-directory-form']=run(async(v,form)=>{const type=C.key,id=Number(form.dataset.id)||0;const endpoints={'danh-muc':'categories','nha-cung-cap':'suppliers','nhan-vien':'employees'};const old=D[C.directories[type].key].find(x=>Number(x.id)===id);
    const body=type==='danh-muc'?{categoryID:id,categoryName:v.name.trim()}:type==='nha-cung-cap'?{supplierID:id,supplierName:v.name.trim(),numberPhone:v.phone,address:v.address}:{...(old?.raw||{}),employeeID:id,userName:v.userName,...R.names(v.name),email:v.email,numberPhone:v.phone,role:v.role,status:v.status==='Hoạt động'?'Active':'Lock',password:v.password||''};
    await request('/'+endpoints[type]+(id?'/'+id:''),id?'PUT':'POST',body);await refresh('Đã lưu thông tin.');
  });
  C.actions['directory-delete']=el=>C.confirm('Xóa danh mục?','Danh mục chỉ được xóa khi không còn sách tham chiếu.',run(async()=>{await request('/categories/'+el.dataset.id,'DELETE');await refresh('Đã xóa danh mục.');}),'Xóa danh mục');
  C.actions['employee-toggle']=run(async el=>{const x=D.staff.find(x=>x.id===el.dataset.id);await request('/employees/'+x.id,'PUT',{...x.raw,status:x.status==='Hoạt động'?'Lock':'Active'});await refresh('Đã cập nhật trạng thái nhân viên.',false);});

  // Báo cáo dùng số liệu đã phân bổ giảm giá và giá vốn lịch sử của BUS.
  const reports=new Map();let reportPending='';
  C.pages['thong-ke']=()=>{
    const s=C.state(),group=s.reportGroup||0,scope=C.reportScope(s.filters),financial=group>=4;
    const periods=C.reportPeriods(scope),comparison=periods.length>0;
    const period=comparison?(scope.mode==='Tháng'?'month':'quarter'):financial?(s.filters.period||'month'):(scope.mode==='Ngày'?'day':'month');
    const key=JSON.stringify([group,scope.from,scope.to,period]),names=['Doanh thu – Đơn – Lợi nhuận','Nhân viên','Khách hàng','Sản phẩm','Tổng chi','Thu – Chi'];
    const head=C.heading('Thống kê kinh doanh','Theo dõi doanh số, chi nhập hàng và cân đối thu – chi.')+`<div class="report-tabs enterprise-tabs" role="tablist">${names.map((name,i)=>`<button data-aa="report-group" data-group="${i}" role="tab" aria-selected="${group===i}" class="${group===i?'active':''}">${name}</button>`).join('')}</div><section class="table-panel report-filter-panel">${C.filterBar(C.reportTimeFields())}</section>`;
    if(!reports.has(key)){
      C.exportData=null;
      if(reportPending!==key){reportPending=key;request('/reports?'+new URLSearchParams({from:scope.from,to:scope.to,group:['revenue','employee','customer','product','expense','cashflow'][group],period})).then(data=>{reports.set(key,data);if(C.key==='thong-ke')C.refresh();}).catch(error=>{reports.set(key,{error:error.message});if(C.key==='thong-ke')C.refresh();});}
      return head+'<div class="skeleton" role="status">Đang tải báo cáo…</div>';
    }
    const data=reports.get(key);if(data.error)return head+`<div class="empty"><p>${E(data.error)}</p>${C.button('report-retry','Thử lại')}</div>`;
    const matrix=comparison&&group>=1&&group<=3;
    if(matrix&&data.rows.length&&!Array.isArray(data.periodRows))return head+`<div class="empty"><p>Chưa tải được dữ liệu phân bổ theo kỳ.</p>${C.button('report-retry','Thử lại')}</div>`;
    const periodRows=new Map((data.periodRows||[]).map(r=>[JSON.stringify([r.code,r.periodCode]),r]));
    const periodValue=(row,p,metric)=>periodRows.get(JSON.stringify([row.code,p.code]))?.[metric]||0;
    const allRows=data.rows,sourceRows=group===3?allRows.slice(0,10):allRows;
    const rows=comparison&&!matrix?periods.map(p=>({...{orderCount:0,quantity:0,revenue:0,profit:0,receiptCount:0,income:0,expense:0,balance:0},...allRows.find(r=>r.code===p.code),code:p.code,name:p.name})):sourceRows;
    const headers=matrix?['Mã',group===3?'Tên sách':'Họ tên',...periods.map(p=>p.name),group===3?'Tổng số lượng bán':'Tổng số đơn','Tổng doanh thu']:group===4?['Thời gian','Số phiếu nhập','Tổng chi']:group===5?['Thời gian','Số đơn','Số phiếu nhập','Tổng thu','Tổng chi','Chênh lệch']:group===0?['Thời gian','Số đơn','Doanh thu','Giá vốn','Lợi nhuận']:group===3?['Mã sách','Tên sách','Số lượng bán','Doanh thu']:['Mã','Họ tên','Số đơn','Doanh thu'];
    const values=rows.map(r=>matrix?[r.code,r.name,...periods.map(p=>periodValue(r,p,'revenue')),group===3?r.quantity:r.orderCount,r.revenue]:group===4?[r.name,r.receiptCount,r.expense]:group===5?[r.name,r.orderCount,r.receiptCount,r.income,r.expense,r.balance]:group===0?[r.name,r.orderCount,r.revenue,r.revenue-r.profit,r.profit]:[r.code,r.name,group===3?r.quantity:r.orderCount,r.revenue]);
    const bars=(id,title,rows,value='revenue',count=false,donut=false)=>C.chartCard(id,title,{type:donut?'doughnut':'bar',horizontal:!donut,labels:rows.map(r=>r.name),datasets:[{label:count?'Số lượng':title,data:rows.map(r=>r[value]),metric:count?'count':'money'}]});
    let charts;
    if(financial)charts=C.chartCard('report-cashflow',group===4?'Chi nhập hàng theo kỳ':'Tổng thu và chi nhập hàng theo kỳ',{type:'bar',grouped:comparison,labels:rows.map(r=>r.name),datasets:[...(group===5?[{label:'Tổng thu',data:rows.map(r=>r.income),metric:'money'}]:[]),{label:'Tổng chi',data:rows.map(r=>r.expense),metric:'money'},...(group===5?[{label:'Chênh lệch thu – chi',data:rows.map(r=>r.balance),metric:'money',type:comparison?'bar':'line'}]:[])]},'chart-full');
    else if(group===0)charts=C.chartCard('report-finance','Doanh thu, số đơn và lợi nhuận theo kỳ',{type:'bar',grouped:comparison,countAxis:true,labels:rows.map(r=>r.name),datasets:[{label:'Doanh thu',data:rows.map(r=>r.revenue),metric:'money'},{label:'Lợi nhuận',data:rows.map(r=>r.profit),metric:'money',type:comparison?'bar':'line'},{label:'Số đơn',data:rows.map(r=>r.orderCount),metric:'count',yAxisID:'count',type:comparison?'bar':'line'}]},'chart-full');
    else {
      const revenueTitle=group===1?'So sánh doanh số':group===2?'Top khách hàng chi tiêu':'Top 10 sách theo doanh thu';
      const countTitle=group===1?'Top nhân viên bán hàng':group===2?'Tần suất mua':'Top 10 sách bán chạy',metric=group===3?'quantity':'orderCount';
      const leaders=allRows.slice(0,group===3?10:8),top=[...allRows].sort((a,b)=>b[metric]-a[metric]).slice(0,group===3?10:8);
      const grouped=(id,title,entities,value)=>C.chartCard(id,title,{type:'bar',grouped:true,labels:periods.map(p=>p.name),datasets:entities.length?entities.map(r=>({label:r.name,data:periods.map(p=>periodValue(r,p,value)),metric:value==='revenue'?'money':'count',unit:group===3?'cuốn':'đơn'})):[{label:'Chưa có dữ liệu',data:periods.map(()=>0),metric:value==='revenue'?'money':'count'}]},'chart-full');
      charts=matrix?grouped('report-sales',revenueTitle,leaders,'revenue')+grouped('report-top',countTitle,top,metric):bars('report-sales',revenueTitle,leaders)+bars('report-top',countTitle,top,metric,true);
    }
    if(group===1)charts+=bars('report-share','Tỷ lệ đóng góp',rows,'revenue',false,true);
    if(group===3){const categories=new Map();allRows.forEach(r=>{const name=D.books.find(b=>b.id===r.code)?.category||'Chưa phân loại';categories.set(name,(categories.get(name)||0)+r.revenue);});charts+=bars('report-share','Tỷ trọng doanh thu theo danh mục',[...categories].map(([name,revenue])=>({name,revenue})),'revenue',false,true);}
    const visible=C.slice(values),total=financial?(group===4?data.expense:data.balance):group===0?data.profit:rows.reduce((sum,r)=>sum+r.revenue,0);
    C.setExport('Thống kê '+names[group]+(comparison?' · '+scope.year:''),values.map(row=>Object.fromEntries(headers.map((h,i)=>[h,row[i]]))),total);
    const kpi=(label,value)=>`<div class="kpi"><div class="kpi-top">${label}</div><strong>${value}</strong></div>`;
    const kpis=group===4?kpi('Tổng chi nhập hàng',M(data.expense))+kpi('Phiếu nhập hoàn thành',data.receiptCount):group===5?kpi('Tổng thu',M(data.income))+kpi('Tổng chi nhập hàng',M(data.expense))+kpi('Chênh lệch thu – chi',M(data.balance)):kpi('Doanh thu toàn bộ',M(data.revenue))+kpi('Số đơn hoàn thành',data.orderCount)+kpi('Lợi nhuận',M(data.profit));
    const note=financial?'Chi nhập hàng: giá trị sau chiết khấu của phiếu hoàn thành, theo ngày hoàn thành. Thu: tổng tiền đơn hoàn thành, gồm phí vận chuyển, theo ngày lập đơn. Đây là báo cáo quản trị từ chứng từ; chưa gồm chi phí vận hành và không phản ánh ngày thực nhận/chi tiền.':group===3?'Mỗi biểu đồ lấy 10 sách đứng đầu theo chỉ số tương ứng; bảng và file xuất lấy 10 sách theo doanh thu. Tỷ trọng danh mục tính trên toàn bộ sản phẩm.':'Giá vốn theo snapshot tại thời điểm bán; doanh thu chưa gồm phí vận chuyển.';
    const moneyCell=i=>matrix?(i>=2&&i<2+periods.length)||i===headers.length-1:financial?i>=(group===4?2:3):group===0?i>=2:i===3;
    const comparisonNote=comparison?` So sánh đủ ${periods.length} ${scope.mode.toLowerCase()} của năm ${scope.year}; kỳ không phát sinh hiển thị 0.`:'';
    const footer=matrix?`<tr><td colspan="2">Tổng${group===3?' của 10 sách':''}</td>${periods.map(p=>`<td>${M(rows.reduce((sum,r)=>sum+periodValue(r,p,'revenue'),0))}</td>`).join('')}<td>${E(rows.reduce((sum,r)=>sum+(group===3?r.quantity:r.orderCount),0))}</td><td>${M(total)}</td></tr>`:`<tr><td colspan="${headers.length-1}">Tổng ${financial?(group===4?'chi nhập hàng':'chênh lệch'):group===0?'lợi nhuận':'doanh thu'+(group===3?' của 10 sách':'')}</td><td>${M(total)}</td></tr>`;
    return head+`<div class="report-scope-label">Phạm vi báo cáo: <strong>${C.date(scope.from)} – ${C.date(scope.to)}</strong><span>Chỉ tính chứng từ đã hoàn thành</span></div><div class="kpi-grid report-kpis">${kpis}</div><p class="metric-note">${note}${matrix?' Các cột tháng/quý trong bảng là doanh thu; tổng số đơn/số lượng bán tính trên cả năm.':''}${comparisonNote}</p><div class="analytics-grid analytics-${group}${comparison?' analytics-periods':''}">${charts}</div><section class="table-panel">${C.toolbar('Bảng kết quả · '+names[group]+(group===3?' · Top 10 theo doanh thu':''))}${table(headers,visible.map(row=>`<tr>${row.map((v,i)=>`<td>${moneyCell(i)?M(v):E(v)}</td>`).join('')}</tr>`),footer)}${C.pagination(rows.length)}</section>`;
  };
  C.actions['report-retry']=()=>{reports.clear();reportPending='';C.refresh();};
  let currentSnapshot=R.state.admin,priceTimer=null,pricePageActive=false;
  // Làm mới giá theo thời điểm máy chủ báo, không ghi đè form đang chỉnh sửa.
  const schedulePriceRefresh=(wait=R.state.admin?.bookPricing?.refreshAfterMs)=>{
    clearTimeout(priceTimer);
    if(!pricePageActive||C.key!=='sach'||!R.state.admin?.bookPricing)return;
    priceTimer=setTimeout(async()=>{
      if(!pricePageActive||C.key!=='sach'||!['Admin','SuperAdmin'].includes(R.state.role))return;
      if(C.$('.modal')){schedulePriceRefresh(5000);return;}
      const location=C.lastLocation;
      try{
        const updated=await R.refresh();
        if(updated&&pricePageActive&&C.key==='sach'&&C.lastLocation===location&&!C.$('.modal'))C.refresh();
        else if(pricePageActive&&C.key==='sach')schedulePriceRefresh();
      }catch(error){failure(error);if(R.state.role)schedulePriceRefresh(60000);}
    },Math.max(1000,Math.min(60000,Number(wait)||60000)));
  };
  const destroyCharts=C.destroyCharts;C.destroyCharts=()=>{clearTimeout(priceTimer);priceTimer=null;pricePageActive=false;destroyCharts();};
  const render=C.render;C.render=(route,params)=>{if(currentSnapshot!==R.state.admin){reports.clear();reportPending='';currentSnapshot=R.state.admin;}C.role=R.state.role||'';render(route,params);pricePageActive=C.key==='sach';schedulePriceRefresh();};
  // Nhập Excel thực: xem trước và kiểm tra trước khi gửi từng chứng từ nguyên tử tới BUS.
  let importRows=[], importKey='';
  const importColumns=()=>C.key==='sach'?['Tên sách','Tác giả','Danh mục','Nhà xuất bản','ISBN','Năm xuất bản','Giá bìa','Giá bán','Số trang','Phân loại bìa','Tồn tối thiểu','Mô tả','Ảnh sách']:C.key==='phieu-nhap'?['Nhóm phiếu','Nhà cung cấp','Nhân viên','Mã sách','Số lượng','Giá nhập','Chiết khấu (%)']:C.key==='danh-muc'?['Tên danh mục']:['Tên nhà cung cấp','Số điện thoại','Địa chỉ'];
  C.actions.import=()=>{importRows=[];importKey=C.key;modal('Nhập Excel',`<div class="notice">Kiểm tra bản xem trước trước khi nhập. Mỗi sách/phiếu được lưu qua backend; sách mới có tồn kho bằng 0.</div><div class="import-steps"><strong>01 · Chọn file</strong><span>02 · Kiểm tra dữ liệu</span><span>03 · Xác nhận</span></div><div class="import-drop"><h3>Chọn bảng tính Excel</h3><input id="admin-import-file" type="file" accept=".xlsx,.xls" aria-label="Chọn file Excel"/><span class="muted">Tối đa 5 MB, 500 dòng</span>${C.button('import-template','Tải file mẫu','','text-button')}</div><div id="admin-import-preview"></div><div class="modal-footer">${C.button('cancel','Hủy')}${C.button('import-commit','Xác nhận nhập','id="admin-import-commit" disabled','primary')}</div>`,true);};
  C.actions['import-template']=()=>{C.excelDownload([Object.fromEntries(importColumns().map(k=>[k,'']))],'Mẫu nhập '+C.key);};
  const importPayload=(row,key)=>{
    const str=k=>String(row[k]??'').trim(),number=k=>{const n=Number(str(k));if(!str(k)||!Number.isFinite(n)||n<0)throw new Error(k+' phải là số không âm.');return n;},required=k=>{const s=str(k);if(!s)throw new Error('Thiếu '+k+'.');return s;};
    if(key==='danh-muc'){const categoryName=required('Tên danh mục');if(D.categoryRows.some(x=>C.fold(x.name)===C.fold(categoryName)))throw new Error('Tên danh mục đã tồn tại.');return{categoryName};}
    if(key==='nha-cung-cap'){const numberPhone=required('Số điện thoại');if(!/^0\d{9,10}$/.test(numberPhone))throw new Error('Số điện thoại cần 10–11 chữ số, bắt đầu bằng 0.');return{supplierName:required('Tên nhà cung cấp'),numberPhone,address:required('Địa chỉ')};}
    if(key==='sach'){
      const cat=D.categoryRows.find(x=>x.name===required('Danh mục'));if(!cat)throw new Error('Danh mục chưa tồn tại.');
      const book={bookName:required('Tên sách'),authorName:required('Tác giả'),publisherName:required('Nhà xuất bản'),isbn:str('ISBN')||null,publicationYear:number('Năm xuất bản'),quotedPrice:number('Giá bìa'),salePrice:number('Giá bán'),pageCount:str('Số trang')?number('Số trang'):null,coverType:str('Phân loại bìa')==='Bìa cứng'?'HardCover':'PaperBack',minStock:number('Tồn tối thiểu'),description:str('Mô tả'),imageURL:str('Ảnh sách'),status:'show'};
      if(book.salePrice>book.quotedPrice||!Number.isInteger(book.publicationYear)||book.publicationYear<1450||book.publicationYear>9999||!Number.isInteger(book.minStock)||(book.pageCount!==null&&(!Number.isInteger(book.pageCount)||book.pageCount<1)))throw new Error('Kiểm tra giá, năm xuất bản, số trang và tồn tối thiểu.');
      if(book.isbn&&D.books.some(b=>b.isbn===book.isbn))throw new Error('ISBN đã tồn tại.');return{book,categoryIds:[Number(cat.id)]};
    }
    const supplier=D.suppliers.find(x=>x.name===required('Nhà cung cấp')),employee=D.staff.find(x=>x.name===required('Nhân viên')&&x.status==='Hoạt động'),book=D.books.find(x=>x.id===required('Mã sách'));
    if(!supplier||!employee||!book)throw new Error('Kiểm tra nhà cung cấp, nhân viên đang hoạt động và mã sách.');
    const quantity=number('Số lượng'),purchaseCost=number('Giá nhập'),discountRate=number('Chiết khấu (%)');if(!Number.isInteger(quantity)||quantity<1||discountRate>100)throw new Error('Số lượng hoặc chiết khấu không hợp lệ.');
    return{group:required('Nhóm phiếu'),supplierId:Number(supplier.id),employeeId:Number(employee.id),item:{bookID:Number(book.id),quantity,purchaseCost,discountRate}};
  };
  C.changes['admin-import-file']=async input=>{
    const file=input.files[0],preview=C.$('#admin-import-preview'),commit=C.$('#admin-import-commit');importRows=[];commit.disabled=true;if(!file)return;
    try{
      if(file.size>5*1024*1024||!window.XLSX)throw new Error('Chọn file không quá 5 MB và đảm bảo thư viện Excel đã tải.');
      const workbook=XLSX.read(await file.arrayBuffer(),{type:'array'}),rows=XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]],{defval:''}),columns=importColumns(),errors=[];
      if(!rows.length||rows.length>500)throw new Error('Bảng tính cần từ 1 đến 500 dòng.');
      for(const col of columns)if(!(col in rows[0]))errors.push('Thiếu cột '+col+'.');
      const parsed=rows.map((row,i)=>{try{return importPayload(row,importKey);}catch(error){errors.push('Dòng '+(i+2)+': '+error.message);}});
      if(importKey==='sach'){const seen=new Set();for(const p of parsed.filter(Boolean)){if(p.book.isbn&&seen.has(p.book.isbn))errors.push('ISBN trùng trong bảng tính.');seen.add(p.book.isbn);}}
      if(importKey==='danh-muc'){const seen=new Set();for(const p of parsed.filter(Boolean)){const name=C.fold(p.categoryName);if(seen.has(name))errors.push('Tên danh mục trùng trong bảng tính.');seen.add(name);}}
      if(importKey==='phieu-nhap'){
        const groups=new Map();for(const p of parsed.filter(Boolean)){const group=groups.get(p.group)||{supplierId:p.supplierId,employeeId:p.employeeId,items:[]};if(group.supplierId!==p.supplierId||group.employeeId!==p.employeeId||group.items.some(i=>i.bookID===p.item.bookID))errors.push('Nhóm phiếu '+p.group+' có thông tin không nhất quán hoặc trùng sách.');group.items.push(p.item);groups.set(p.group,group);}importRows=[...groups.values()];
      }else importRows=parsed;
      preview.innerHTML=`<h3>Xem trước · ${rows.length} dòng</h3>${errors.length?`<div class="import-error">${errors.slice(0,15).map(E).join('<br/>')}</div>`:'<p class="badge green">Sẵn sàng nhập</p>'}${table(columns,rows.slice(0,5).map(row=>`<tr>${columns.map(k=>`<td>${E(row[k])}</td>`).join('')}</tr>`))}`;
      commit.disabled=Boolean(errors.length);if(errors.length)importRows=[];
    }catch(error){if(preview.isConnected)preview.textContent=error.message;}
  };
  C.actions['import-commit']=run(async()=>{
    if(!importRows.length||importKey!==C.key)return;
    C.$('#admin-import-commit').disabled=true;const rows=importRows;importRows=[];let count=0;
    try{for(const row of rows){await request('/'+({'sach':'books/profile','phieu-nhap':'receipts/draft','danh-muc':'categories','nha-cung-cap':'suppliers'}[importKey]),'POST',row);count++;}await refresh('Đã nhập '+count+' bản ghi/chứng từ.');}
    catch(error){await refresh(undefined,false);const preview=C.$('#admin-import-preview');if(preview)preview.textContent='Đã xác nhận '+count+' bản ghi/chứng từ. '+error.message+' Kiểm tra danh sách trước khi chọn lại file để tránh nhập trùng.';throw error;}
  });
  // Xóa cache báo cáo sau mọi lần tải lại dữ liệu nghiệp vụ.
  const oldRefresh=R.refresh;R.refresh=async()=>{reports.clear();reportPending='';return oldRefresh();};
});
