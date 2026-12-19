const {test}=require('node:test'),assert=require('node:assert/strict');
const {runtime}=require('./remote-fixture.cjs');

async function pricing(){
  const f=await runtime('SuperAdmin'),timers=new Map();let nextTimer=0,redraws=0;
  f.db.books[0].salePrice=120000;f.db.books[0].quotedPrice=150000;
  const promotion={promotionID:7,name:'Ưu đãi sách cuối năm',startDate:'2026-01-01T00:00:00',finishDate:'2026-12-31T23:59:59',discountPercent:20};
  f.db.bookPricing={asOf:'2026-12-09T12:00:00',refreshAfterMs:15000,books:f.db.books.map(b=>({bookID:b.bookID,basePrice:b.salePrice,effectivePrice:b.bookID===1?96000:b.salePrice,discountPercent:b.bookID===1?20:0,promotion:b.bookID===1?promotion:null,upcomingPromotion:b.bookID===3?{...promotion,promotionID:8,name:'Ưu đãi sắp tới',startDate:'2027-01-01T00:00:00',finishDate:'2027-01-31T23:59:59'}:null}))};
  await f.R.prepare('/admin/sach');f.sandbox.location.hash='#/admin/sach';
  f.sandbox.setTimeout=(fn,wait)=>{const id=++nextTimer;timers.set(id,{wait,fn:()=>{timers.delete(id);return fn();}});return id;};
  f.sandbox.clearTimeout=id=>timers.delete(id);f.u.renderRoot=()=>redraws++;
  const {api,C}=f.admin();api.render('/admin/sach',new URLSearchParams());
  return {f,api,C,timers,get redraws(){return redraws;}};
}

test('giá hiện tại nổi bật, giá cơ bản gạch ngang và phần trăm không tính từ giá bìa',async()=>{
  const {f,api,C}=await pricing(),book=f.R.D.books[0],html=C.bookPriceCell(book);
  assert.match(html,/<strong>96000đ<\/strong>/);assert.match(html,/<del[^>]*>120000đ<\/del>/);assert.match(html,/Giảm 20%/);assert.doesNotMatch(html,/<del[^>]*>150000đ/);
  assert.equal(book.price,120000);assert.equal(book.raw.salePrice,120000);assert.equal(f.db.books[0].salePrice,120000);
  const detail=C.details.sach('1');assert.match(detail,/Giá bán cơ bản/);assert.match(detail,/Ưu đãi sách cuối năm/);assert.match(detail,/#\/admin\/khuyen-mai\?id=7/);assert.match(detail,/không cộng dồn/);
  api.leave();
});

test('lọc và dữ liệu xuất dùng đúng giá đang áp dụng, giữ riêng giá cơ bản và chương trình',async()=>{
  const {api,C}=await pricing();C.state().filters={min:'90000',max:'97000'};
  assert.deepEqual(Array.from(C.bookRows(),b=>b.id),['1']);C.pages.sach();
  const row=C.exportData.rows[0];assert.equal(row['Giá bán cơ bản'],120000);assert.equal(row['Giá đang áp dụng'],96000);assert.equal(row['Giảm giá sản phẩm (%)'],20);assert.equal(row['Chương trình khuyến mãi'],'Ưu đãi sách cuối năm');
  api.leave();
});

test('form sửa gửi giá cơ bản, giá sau giảm chỉ đọc và không ghi vào payload sách',async()=>{
  const {f,api,C}=await pricing();C.bookForm('1');
  assert.match(f.popup,/Giá bán cơ bản/);assert.match(f.popup,/name="price"[^>]*value="120000"/);assert.match(f.popup,/name="currentPrice"[^>]*value="96000"[^>]*readonly/);
  f.nodes['#admin-book-photo']={files:[]};f.nodes['#book-photo-preview img']={getAttribute:()=>'/images/book-placeholder.svg'};
  f.mutate(async()=>({ok:true,status:200,json:async()=>({id:1})}));
  await C.forms['admin-book-form']({name:'Sách 1',author:'Tác giả',publisher:'NXB',category:'Văn học',isbn:'',year:'2026',original:'150000',price:'121000',currentPrice:'96000',pages:'100',binding:'Bìa mềm',visible:'true',minStock:'10',description:''},{dataset:{id:'1'}});
  const body=JSON.parse(f.requests.find(r=>r.route==='/books/profile').options.body);assert.equal(body.book.salePrice,121000);assert.equal(body.book.currentPrice,undefined);assert.equal(body.book.effectivePrice,undefined);
  api.leave();
});

test('sách thường/sắp giảm/hết hạn hiển thị đúng; giảm 100% vẫn hiển thị giá 0',async()=>{
  const {f,api,C}=await pricing();assert.doesNotMatch(C.bookPriceCell(f.R.D.books[1]),/<del|Giảm/);assert.match(C.bookPriceCell(f.R.D.books[2]),/Sắp khuyến mãi/);
  const price=f.db.bookPricing.books[0];price.effectivePrice=price.basePrice;price.discountPercent=0;price.promotion=null;
  await f.R.prepare('/admin/sach');assert.doesNotMatch(C.bookPriceCell(f.R.D.books[0]),/<del|Giảm/);assert.match(C.details.sach('1'),/Không có khuyến mãi sản phẩm đang áp dụng/);
  const free={...f.R.D.books[0],effectivePrice:0,pricing:{discountPercent:100}};assert.match(C.bookPriceCell(free),/<strong>0đ<\/strong>/);assert.match(C.bookPriceCell(free),/100%/);
  api.leave();
});

test('giá tự đọc lại khi đến hạn mà không gửi thao tác ghi',async()=>{
  const p=await pricing(),{f,api,timers}=p,scheduled=timers.values().next().value;
  assert.equal(scheduled.wait,15000);
  f.db.bookPricing.books[0].effectivePrice=120000;f.db.bookPricing.books[0].discountPercent=0;f.db.bookPricing.books[0].promotion=null;
  await scheduled.fn();assert.equal(f.R.D.books[0].effectivePrice,120000);assert.equal(p.redraws,1);assert.equal(f.requests.some(r=>r.method!=='GET'),false);api.leave();assert.equal(timers.size,0);
});

test('không làm mới đè form đang mở; rời trang thì dừng cả cập nhật đang chờ',async()=>{
  const p=await pricing(),{f,api,timers}=p,before=f.requests.length;
  f.nodes['.modal']={};await timers.values().next().value.fn();assert.equal(f.requests.length,before);assert.equal(timers.values().next().value.wait,5000);
  delete f.nodes['.modal'];let finish;f.R.refresh=()=>new Promise(resolve=>finish=resolve);
  const pending=timers.values().next().value.fn();api.leave();finish(true);await pending;
  assert.equal(p.redraws,0);assert.equal(timers.size,0);
});
