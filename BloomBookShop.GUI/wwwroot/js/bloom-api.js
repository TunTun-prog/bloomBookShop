/* Nguồn dữ liệu thực dùng chung. Không khôi phục tài khoản, giỏ hoặc đơn từ localStorage. */
/* Tìm kiếm "hoặc": nhiều từ khóa ngăn cách bằng | hoặc chữ "hoặc"/"OR"; khớp khi có ít nhất một từ khóa. */
window.BloomSearch = (() => {
  const fold=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'d').toLowerCase();
  const terms=query=>fold(query).split(/\s*\|\s*|\s+(?:hoac|or)\s+/).map(x=>x.trim()).filter(Boolean);
  const matches=(text,query)=>{const list=terms(query);if(!list.length)return true;const value=fold(text);return list.some(t=>value.includes(t));};
  return {fold,terms,matches};
})();
window.BloomRemote = (() => {
  'use strict';
  const D = window.BloomData = {books:[],categories:[],categoryRows:[],staff:[],customers:[],suppliers:[],orders:[],receipts:[],promotions:[],ledger:[]};
  const catalog = window.BloomStoreCatalog = [];
  const state = {me:null,role:null,admin:null,public:null,member:null};
  let token = '', generation = 0;
  const fullName = x => [x?.lastName,x?.firstName].filter(Boolean).join(' ');
  const day = x => String(x || '').slice(0,10);
  const id = x => String(x);
  class ApiError extends Error {constructor(message,status){super(message);this.status=status;}}
  async function request(path,method='GET',body,signal) {
    if (method !== 'GET' && !token) token = (await request('/account/token')).token;
    const headers = method === 'GET' ? {} : {'X-CSRF-TOKEN':token};
    if (body !== undefined && !(body instanceof FormData)) headers['Content-Type']='application/json';
    let response;
    try {response=await fetch('/backend'+path,{method,headers,credentials:'same-origin',body:body===undefined?undefined:body instanceof FormData?body:JSON.stringify(body),signal});}
    catch(error){if(error.name==='AbortError')throw error;throw new ApiError('Không kết nối được server. Kiểm tra kết nối rồi thử lại.',0);}
    let data;try{data=await response.json();}catch{data=null;}
    if (!response.ok) {
      if (response.status===401) {state.me=null;state.role=null;state.member=null;token='';}
      const validation=data?.errors?Object.values(data.errors).flat().join(' '):'';
      throw new ApiError(data?.message||validation||({400:'Dữ liệu hoặc phiên yêu cầu không hợp lệ. Hãy tải lại trang.',401:'Vui lòng đăng nhập để tiếp tục.',403:'Bạn không có quyền thực hiện thao tác này.',404:'Không tìm thấy dữ liệu.',503:'Không truy cập được database. Kiểm tra MySQL trong XAMPP.'}[response.status]||'Thao tác chưa hoàn tất. Vui lòng thử lại.'),response.status);
    }
    return data;
  }
  async function session() {
    try {state.me=await request('/account/me');state.role=state.me.role||'Customer';}
    catch(error){if(error.status!==401)throw error;state.me=null;state.role=null;}
  }
  function mapBook(x, source=state.public) {
    const categories=(source?.categoryLinks||[]).filter(l=>l.bookID===x.bookID).map(l=>(source.categories||[]).find(c=>c.categoryID===l.categoryID)).filter(Boolean);
    const pricing=source?.bookPricing?.books.find(p=>p.bookID===x.bookID)||null;
    return {id:id(x.bookID),name:x.bookName,author:x.authorName||'Đang cập nhật',category:categories[0]?.categoryName||'Chưa phân loại',categoryNames:categories.map(c=>c.categoryName),categoryIds:categories.map(c=>c.categoryID),publisher:x.publisherName,price:x.salePrice,effectivePrice:pricing?.effectivePrice??x.salePrice,pricing,original:x.quotedPrice,year:x.publicationYear,pages:x.pageCount,isbn:x.isbn||'',binding:x.coverType==='HardCover'?'Bìa cứng':'Bìa mềm',stock:x.stockQuantity,minStock:x.minStock??0,avgCost:x.averageCost??0,image:x.imageURL,description:x.description||'',visible:x.status!=='hide',language:'',source:'https://nhanam.vn',sold:source?.sales?.[x.bookID]||0,rating:null,raw:x};
  }
  const offerLabels={bill:'Hóa đơn',voucher:'Voucher',product:'Sản phẩm'};
  // Một chương trình có thể gồm nhiều loại; loại được suy ra từ phần bill/voucher/products có dữ liệu.
  function mapOffer(x) {
    const p=x.promotion, products=x.products||[];
    const keys=['bill','voucher','product'].filter(k=>k==='product'?products.length>0:!!x[k]);
    const types=keys.map(k=>offerLabels[k]);
    const billPercent=x.bill?.discountPercent??0, voucherPercent=x.voucher?.discountPercent??0;
    return {id:id(p.promotionID),name:p.promotionName,types,type:types.join(' + '),start:day(p.startDate),end:day(p.finishDate),
      percent:Math.max(billPercent,voucherPercent),billPercent,voucherPercent,minimum:x.bill?.minOrderAmount??0,
      min:x.voucher?0:(x.bill?.minOrderAmount??0),hasBill:!!x.bill,hasVoucher:!!x.voucher,orderLevel:!!(x.bill||x.voucher),
      code:x.voucher?.voucherCode||('HD'+p.promotionID),voucherName:x.voucher?.voucherName||'',
      products:products.map(p=>({bookId:id(p.bookID),percent:p.discountPercent})),raw:x};
  }
  function mapOrder(x,items,source=state.admin) {
    const payments=source?.payments||state.public?.payments||[],shipping=source?.shipping||state.public?.shipping||[];
    return {id:id(x.orderID),customerId:id(x.userID),customer:fullName(source?.customers?.find(c=>c.userID===x.userID))||x.receiverName,name:x.receiverName,phone:x.receiverPhone,address:x.shippingAddress,staff:fullName(source?.staff?.find(e=>e.employeeID===x.employeeID))||'Chưa phân công',date:day(x.createAt),status:{Processing:'Chờ xác nhận',Confirmed:'Đang xử lý',Shipping:'Đang giao',Completed:'Hoàn thành',Cancelled:'Đã hủy'}[x.status],payment:payments.find(p=>p.paymentID===x.paymentID)?.paymentName||'Đang cập nhật',delivery:shipping.find(s=>s.shippingMethodID===x.shippingMethodID)?.methodName||'Đang cập nhật',paid:{Paid:'Đã thanh toán',Unpaid:'Chưa thanh toán',Refunded:'Đã hoàn tiền'}[x.paymentStatus],subtotal:x.subTotal,discount:x.discountAmount,shipping:x.shippingFee,total:x.finalAmount,items:items.filter(i=>i.orderID===x.orderID).map(i=>({bookId:id(i.bookID),id:id(i.bookID),qty:i.quantity,price:i.unitPrice,cost:i.costPrice})),raw:x};
  }
  function applyAdmin(raw) {
    state.admin=raw;D.currentStaff={id:id(raw.actor.employeeID),name:fullName(raw.actor),raw:raw.actor};
    D.books=raw.books.map(x=>mapBook(x,raw));D.categories=raw.categories.map(x=>x.categoryName);
    D.categoryRows=raw.categories.map(x=>({id:id(x.categoryID),name:x.categoryName,description:'',status:'Hiện',raw:x}));
    D.staff=raw.staff.map(x=>({id:id(x.employeeID),name:fullName(x),email:x.email||'',phone:x.numberPhone||'',role:x.role||'',status:x.status==='Active'?'Hoạt động':'Không hoạt động',raw:x}));
    D.customers=raw.customers.map(x=>{const a=raw.addresses.find(a=>a.userID===x.userID&&a.isDefault)||raw.addresses.find(a=>a.userID===x.userID);return{id:id(x.userID),name:fullName(x),email:x.email,phone:x.numberPhone,address:a?[a.detailAddress,a.district,a.province].filter(Boolean).join(', '):'',status:x.status==='Active'?'Hoạt động':'Không hoạt động',raw:x,addressRaw:a};});
    D.suppliers=raw.suppliers.map(x=>({id:id(x.supplierID),name:x.supplierName,phone:x.numberPhone,address:x.address,contact:'',email:'',status:'Hoạt động',raw:x}));
    D.orders=raw.orders.map(x=>mapOrder(x,raw.orderItems,raw)).sort((a,b)=>b.raw.createAt.localeCompare(a.raw.createAt)||Number(b.id)-Number(a.id));
    D.receipts=raw.receipts.map(x=>({id:id(x.grnid),supplier:raw.suppliers.find(s=>s.supplierID===x.supplierID)?.supplierName||'',staff:fullName(raw.staff.find(e=>e.employeeID===x.employeeID)),date:day(x.createAt),completed:day(x.completedDate),status:x.status==='Completed'?'Hoàn thành':'Bản nháp',items:raw.receiptItems.filter(i=>i.grnid===x.grnid).map(i=>({bookId:id(i.bookID),qty:i.quantity,price:i.purchaseCost,discountRate:i.discountRate})),subtotal:raw.receiptItems.filter(i=>i.grnid===x.grnid).reduce((s,i)=>s+i.quantity*i.purchaseCost,0),discount:raw.receiptItems.filter(i=>i.grnid===x.grnid).reduce((s,i)=>s+i.quantity*i.purchaseCost,0)-x.finalAmount,total:x.finalAmount,shipping:0,raw:x})).sort((a,b)=>b.date.localeCompare(a.date));
    D.promotions=raw.offers.map(mapOffer);D.ledger=raw.ledger;
  }
  async function prepare(route) {
    const seq=++generation;await session();
    const publicData=await request('/presentation/catalog');if(seq!==generation)return false;
    state.public=publicData;catalog.splice(0,catalog.length,...publicData.books.map(x=>mapBook(x,publicData)));
    if (route.startsWith('/admin/')&&['Admin','SuperAdmin'].includes(state.role)) {const raw=await request('/presentation/admin');if(seq!==generation)return false;applyAdmin(raw);}
    if(state.role==='Customer') {
      const raw=await request('/presentation/customer');if(seq!==generation)return false;state.member=raw;
    } else state.member=null;
    return seq===generation;
  }
  async function login(userName,password,employee) {token='';const result=await request('/account/login','POST',{userName,password,employee});token='';return result;}
  async function logout(){await request('/account/logout','POST');token='';state.me=null;state.role=null;state.member=null;state.admin=null;for(const key of Object.keys(D))if(Array.isArray(D[key]))D[key]=[];}
  function names(name) {const parts=name.trim().split(/\s+/);if(parts.length<2)throw new Error('Vui lòng nhập đầy đủ họ và tên.');return{lastName:parts.shift(),firstName:parts.join(' ')};}
  return {D,state,catalog,request,prepare,login,logout,mapBook,mapOffer,mapOrder,fullName,day,names,
    async refresh(){return prepare(location.hash.slice(1).split('?')[0]||'/');},
    invalidateToken(){token='';}
  };
})();
