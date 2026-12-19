const {test}=require('node:test'),assert=require('node:assert/strict');
const {runtime}=require('./remote-fixture.cjs');

async function categories(){
  const f=await runtime('SuperAdmin');
  f.db.categories.push({categoryID:2,categoryName:'Thiếu nhi'},{categoryID:3,categoryName:'Danh mục trống'});
  f.db.categoryLinks=f.db.categoryLinks.filter(x=>x.bookID!==2);
  f.db.categoryLinks.push({bookID:1,categoryID:2},{bookID:2,categoryID:2});
  await f.R.prepare('/admin/danh-muc');
  const {api,C}=f.admin();api.render('/admin/danh-muc',new URLSearchParams());
  return {f,api,C};
}

test('bấm bất kỳ ô của dòng danh mục cập nhật panel ngay, không gọi API hoặc điều hướng',async()=>{
  const {f,api,C}=await categories(),before=f.nodes['#admin-content'].innerHTML,requests=f.requests.length;
  assert.match(before,/categories-split/);assert.match(before,/data-admin-row="1" aria-selected="true"/);
  f.sandbox.location.hash='/admin/danh-muc';
  for(let cell=0;cell<6;cell++){
    const row={dataset:{adminRow:'2'}};
    const event={preventDefault(){},target:{closest:s=>s==='[data-admin-row], [data-admin-link]'?row:null}};
    assert.equal(api.onClick(event),true);
    assert.equal(C.state().selected,'2');assert.match(f.nodes['#admin-detail'].innerHTML,/Thiếu nhi/);
    assert.equal(f.nodes['#admin-content'].innerHTML,before);assert.equal(f.requests.length,requests);assert.equal(f.sandbox.location.hash,'/admin/danh-muc');
  }
  assert.match(C.pages['danh-muc'](),/data-admin-row="2" aria-selected="true"/);
});

test('panel lấy đúng sách qua liên kết danh mục, tổng tồn và đường dẫn sách khớp dữ liệu',async()=>{
  const {C}=await categories(),html=C.details['danh-muc']('2');
  assert.match(html,/Mã danh mục/);assert.match(html,/Tên danh mục/);assert.match(html,/2 đầu sách/);assert.match(html,/3 cuốn/);
  assert.match(html,/#\/admin\/sach\?id=1/);assert.match(html,/#\/admin\/sach\?id=2/);assert.doesNotMatch(html,/#\/admin\/sach\?id=3/);
  assert.match(html,/Sách 1/);assert.match(html,/Sách 2/);
});

test('chọn bằng bàn phím, lọc rỗng và đổi trang không để lại chi tiết danh mục sai',async()=>{
  const {f,api,C}=await categories();
  const row={dataset:{adminRow:'3'},closest:()=>row};
  assert.equal(api.onKeydown({key:'Enter',target:row,preventDefault(){}}),true);assert.equal(C.state().selected,'3');
  assert.match(f.nodes['#admin-detail'].innerHTML,/Danh mục trống/);assert.match(f.nodes['#admin-detail'].innerHTML,/0 cuốn/);
  C.state().filters={q:'KHONG_TON_TAI'};const empty=C.pages['danh-muc']();assert.equal(C.state().selected,null);assert.doesNotMatch(empty,/Chi tiết danh mục · 3/);
  for(let id=4;id<=12;id++)f.R.D.categoryRows.push({id:String(id),name:'Danh mục '+id,status:'Hiện',description:''});
  C.state().filters={};C.state().page=2;C.pages['danh-muc']();assert.equal(C.state().selected,'9');
});

test('các nút sửa/xóa vẫn xử lý riêng, layout nhà cung cấp không bị chuyển sang master-detail',async()=>{
  const {api,C}=await categories();let edited='';C.actions['directory-edit']=el=>edited=el.dataset.id;
  const action={dataset:{aa:'directory-edit',id:'2'}};
  api.onClick({preventDefault(){},stopPropagation(){},target:{closest:s=>s==='[data-aa]'?action:null}});
  assert.equal(edited,'2');assert.equal(C.state().selected,'1');
  api.render('/admin/nha-cung-cap',new URLSearchParams());
  assert.doesNotMatch(C.pages['nha-cung-cap'](),/categories-split|id="admin-detail"/);
});
