/* 5.3 / 5.8 — Quản lý sách và lịch sử kho theo bố cục danh sách–chi tiết. */
window.BloomAdminModules.push(C => {
    const { D, esc, money, date, table, modal, toast } = C;
    C.avgCost = b => b.avgCost || 0;
    C.bookArt = b => `<img class="uploaded-book-image" src="${esc(b.image || '/images/book-placeholder.svg')}" alt="Bìa ${esc(b.name)}"/>`;
    C.bookActions = b => C.iconButton('book-edit', 'Chỉnh sửa sách', 'edit', C.attr(b.id)) + C.toggleButton('book-toggle', b.visible ? 'Ẩn sách' : 'Hiện sách', b.visible, C.attr(b.id)) + C.iconButton('book-delete', 'Xóa sách', 'trash', C.attr(b.id), 'danger');
    C.currentBookPrice = b => b.effectivePrice ?? b.price;
    const percent = value => new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2}).format(value);
    const offerDate = value => new Date(value).toLocaleString('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
    C.bookPriceCell = b => {
        const discount = b.pricing?.discountPercent || 0, reduced = discount > 0 && C.currentBookPrice(b) < b.price;
        return `<div class="admin-price-cell"><strong>${money(C.currentBookPrice(b))}</strong>${reduced ? `<div class="admin-price-offer"><del aria-label="Giá bán cơ bản">${money(b.price)}</del>${C.tag('Giảm ' + percent(discount) + '%','orange')}</div>` : !b.pricing?.promotion && b.pricing?.upcomingPromotion ? C.tag('Sắp khuyến mãi','gray') : ''}</div>`;
    };
    C.bookPromotionDetails = b => {
        const active = b.pricing?.promotion, upcoming = b.pricing?.upcomingPromotion;
        const offer = (p,soon=false) => `<div class="book-promotion-card"><div class="row between"><strong>${esc(p.name)}</strong>${C.tag((soon?'Sắp giảm ':'Giảm ') + percent(p.discountPercent) + '%',soon?'gray':'orange')}</div><p>${esc(offerDate(p.startDate))} – ${esc(offerDate(p.finishDate))}</p><a class="book-promotion-link" href="#/admin/khuyen-mai?id=${encodeURIComponent(p.promotionID)}">Xem chương trình →</a></div>`;
        return `<section class="book-promotion-details"><h3>Khuyến mãi đang áp dụng</h3>${active ? offer(active) + '<p class="form-help">Áp dụng mức giảm cao nhất, không cộng dồn các khuyến mãi sản phẩm.</p>' : '<p class="muted">Không có khuyến mãi sản phẩm đang áp dụng.</p>'}${upcoming ? '<h3>Khuyến mãi sắp tới</h3>' + offer(upcoming,true) : ''}</section>`;
    };
    C.bookRows = () => {
        const f = C.state().filters;
        return D.books.filter(b => C.matches(b.id + ' ' + b.name + ' ' + b.author, f.q)
            && (!f.category || b.categoryNames.includes(f.category)) && (!f.publisher || b.publisher === f.publisher)
            && (!f.min || C.currentBookPrice(b) >= Number(f.min)) && (!f.max || C.currentBookPrice(b) <= Number(f.max))
            && (!f.status || (b.visible ? 'Hiện' : 'Ẩn') === f.status) && C.stockFilter(b, f.stock));
    };
    const stockOptions = ['Còn hàng', 'Sắp hết hàng', 'Hết hàng'];
    C.pages.sach = () => {
        const rows = C.bookRows(), visible = C.slice(rows), selected = C.selected(visible);
        C.setExport('Danh sách sách', rows.map(b => ({ 'Mã sách': b.id, 'Tên sách': b.name, 'Tác giả': b.author, 'Danh mục': b.category, ISBN: b.isbn, 'Năm xuất bản': b.year, 'Nhà xuất bản': b.publisher, 'Giá bìa': b.original, 'Số trang': b.pages, 'Mô tả': b.description, 'Trạng thái': b.visible ? 'Hiện' : 'Ẩn', 'Phân loại bìa': b.binding, 'Giá bán cơ bản': b.price, 'Giảm giá sản phẩm (%)': b.pricing?.discountPercent || 0, 'Giá đang áp dụng': C.currentBookPrice(b), 'Chương trình khuyến mãi': b.pricing?.promotion?.name || '', 'Bắt đầu khuyến mãi': b.pricing?.promotion ? offerDate(b.pricing.promotion.startDate) : '', 'Kết thúc khuyến mãi': b.pricing?.promotion ? offerDate(b.pricing.promotion.finishDate) : '', 'Tồn kho': b.stock, 'Tồn tối thiểu': b.minStock, 'Giá nhập trung bình': C.avgCost(b) })));
        return C.heading('Quản lý sách', 'Danh mục sách rõ ràng, thông tin đầy đủ trong một không gian.', C.button('book-add', 'Thêm sách', '', 'primary'))
            + C.split(C.toolbar('Tủ sách Bloom', true)
                + C.filterBar(C.search('Mã sách, tên sách hoặc tác giả') + C.input('min', 'Giá đang bán từ', 'number', 'min="0"') + C.input('max', 'Giá đang bán đến', 'number', 'min="0"') + C.select('status', 'Trạng thái', ['Hiện', 'Ẩn']) + C.select('stock', 'Tồn kho', stockOptions))
                + table(['Mã sách', 'Tên sách / Tác giả', 'Danh mục', 'Giá đang bán', 'Tồn kho', 'Trạng thái', 'Thao tác'], visible.map(b => C.row(b, [esc(b.id), `<div class="admin-book-cell">${C.bookArt(b)}<div><strong>${esc(b.name)}</strong><small>${esc(b.author)}</small></div></div>`, esc(b.category), C.bookPriceCell(b), `<strong>${b.stock}</strong><small>${C.stockState(b)}</small>`, C.tag(b.visible ? 'Hiện' : 'Ẩn'), `<div class="table-actions">${C.bookActions(b)}</div>`])))
                + C.pagination(rows.length), C.details.sach(selected?.id), 'books-split');
    };
    C.details.sach = id => {
        const b = D.books.find(x => x.id === id); if (!b) return C.empty();
        return C.detail(b.name, b.id + ' · ' + b.category,
            `<div class="detail-book-art">${C.bookArt(b)}</div><dl class="detail-facts">${[
                ['Mã sách', b.id], ['Tên sách', b.name], ['Tác giả', b.author], ['Danh mục', b.category], ['ISBN', b.isbn], ['Năm xuất bản', b.year], ['Nhà xuất bản', b.publisher], ['Giá bìa', money(b.original)], ['Số trang', b.pages], ['Trạng thái', b.visible ? 'Hiện' : 'Ẩn'], ['Phân loại bìa', b.binding], ['Giá bán cơ bản', money(b.price)], ['Tồn kho', b.stock + ' cuốn'], ['Tồn tối thiểu', b.minStock + ' cuốn'], ['Giá nhập trung bình', money(C.avgCost(b))]
            ].map(([k, v]) => C.fact(k, esc(v))).join('')}${C.fact('Giá đang áp dụng', C.bookPriceCell(b), true)}${C.fact('Mô tả', `<p class="detail-description">${esc(b.description)}</p>`, true)}</dl>${C.bookPromotionDetails(b)}`, C.bookActions(b));
    };
    let editingImage = '';
    C.bookForm = id => {
        const existing = D.books.find(b => b.id === id);
        const b = existing ? { ...existing, author: existing.raw?.authorName || '' } : { name: '', author: '', category: D.categoryRows[0]?.name, publisher: '', price: '', original: '', year: C.year, pages: '', isbn: '', binding: 'Bìa mềm', minStock: 10, stock: 0, avgCost: 0, description: '', visible: true, image: '' };
        editingImage = b.image;
        const input = (key, label, type = 'text', attrs = '') => C.field(key, label, `<input name="${key}" type="${type}" value="${esc(b[key])}" ${attrs}/>`);
        modal(existing ? 'Chỉnh sửa sách · ' + b.id : 'Thêm sách mới', `<form id="admin-book-form" data-id="${esc(id || '')}"><div class="form-grid">
            <div class="full book-upload"><div id="book-photo-preview">${existing ? C.bookArt(b) : '<span class="muted">Chưa có ảnh</span>'}</div><label>Ảnh sách<input id="admin-book-photo" type="file" accept="image/png,image/jpeg,image/webp"/><small class="muted">PNG, JPG, WebP · Tối đa 2 MB</small></label>${C.button('book-remove-photo', 'Bỏ ảnh')}</div>
            ${input('name', 'Tên sách *', 'text', 'required maxlength="180"')}${input('author', 'Tác giả', 'text', 'maxlength="255"')}
            ${C.field('category', 'Danh mục *', `<select name="category" required>${D.categoryRows.map(x => C.opt(x.name, x.name, b.category)).join('')}</select>`)}
            ${input('isbn', 'ISBN', 'text', 'pattern="[0-9-]{10,17}" title="ISBN gồm 10 hoặc 13 chữ số, có thể có dấu gạch ngang"')}
            ${C.field('year', 'Năm xuất bản *', `<select name="year">${Array.from({ length: C.year - 1899 }, (_, i) => C.opt(C.year - i, C.year - i, b.year)).join('')}</select>`)}
            ${input('publisher', 'Nhà xuất bản *', 'text', 'required')}${input('original', 'Giá bìa (đ) *', 'number', 'required min="0" step="0.01"')}${input('price', 'Giá bán cơ bản (đ) *', 'number', 'required min="0" step="0.01"')}
            ${existing ? C.field('currentPrice', 'Giá đang áp dụng (đ)', `<input name="currentPrice" type="number" value="${C.currentBookPrice(b)}" readonly aria-readonly="true"/><small>Khuyến mãi tính từ giá bán cơ bản. Giá áp dụng được tính lại sau khi lưu.</small>`) : ''}
            ${input('pages', 'Số trang', 'number', 'min="1" step="1"')}${C.field('binding', 'Phân loại bìa', `<select name="binding">${['Bìa mềm', 'Bìa cứng'].map(x => C.opt(x, x, b.binding)).join('')}</select>`)}
            ${input('stock', 'Tồn kho', 'number', 'readonly aria-readonly="true" title="Cập nhật qua phiếu nhập và hóa đơn"')}${input('minStock', 'Tồn tối thiểu *', 'number', 'required min="0" step="1"')}
            ${C.field('avgCost', 'Giá nhập trung bình (đ)', `<input name="avgCost" type="number" value="${existing ? C.avgCost(b) : 0}" readonly aria-readonly="true"/><small>Được tính từ nghiệp vụ nhập kho; không chỉnh sửa trực tiếp.</small>`)}
            ${C.field('visible', 'Trạng thái', `<select name="visible">${C.opt('true', 'Hiện', b.visible)}${C.opt('false', 'Ẩn', b.visible)}</select>`)}
            ${C.field('description', 'Mô tả', `<textarea name="description" rows="4" maxlength="3000">${esc(b.description)}</textarea>`, 'full')}
            </div>${C.formFooter(existing ? 'Cập nhật sách' : 'Thêm sách')}</form>`, true);
    };
    C.actions['book-add'] = () => C.bookForm();
    C.actions['book-edit'] = el => C.bookForm(el.dataset.id);
    C.actions['book-remove-photo'] = () => { editingImage = ''; C.$('#book-photo-preview').innerHTML = '<span class="muted">Chưa có ảnh</span>'; C.$('#admin-book-photo').value = ''; };
    C.changes['admin-book-photo'] = async input => {
        const file = input.files[0]; if (!file) return;
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) { input.value = ''; toast('Chọn ảnh PNG, JPG hoặc WebP dưới 2 MB.'); return; }
        const reader = new FileReader(); reader.onload = () => { if (!C.$('#book-photo-preview')) return; editingImage = String(reader.result); C.$('#book-photo-preview').innerHTML = `<img class="uploaded-book-image" src="${esc(editingImage)}" alt="Xem trước ảnh sách"/>`; }; reader.readAsDataURL(file);
    };
    C.stockHistory = id => [...D.receipts.filter(o => o.status === 'Hoàn thành').flatMap(o => o.items.filter(x => x.bookId === id).map(x => ({ date: o.date, id: o.id, type: 'Nhập', qty: x.qty }))), ...D.orders.filter(o => o.status === 'Hoàn thành').flatMap(o => o.items.filter(x => x.bookId === id).map(x => ({ date: o.date, id: o.id, type: 'Xuất', qty: x.qty })))].sort((a, b) => b.date.localeCompare(a.date));
    C.pages.kho = () => {
        const rows = C.bookRows(), visible = C.slice(rows), selected = C.selected(visible);
        C.setExport('Tồn kho hiện tại', rows.map(b => ({ 'Mã sách': b.id, 'Tên sách': b.name, 'Danh mục': b.category, 'Nhà xuất bản': b.publisher, 'Tồn kho': b.stock, 'Tồn tối thiểu': b.minStock, 'Tình trạng': C.stockState(b) })));
        return C.heading('Quản lý kho', 'Theo dõi tồn kho và đối chiếu lịch sử theo từng đầu sách.') + C.split(
            C.toolbar('Tồn kho hiện tại') + C.filterBar(C.search('Mã sách hoặc tên sách') + C.select('category', 'Danh mục', D.categoryRows.map(x => x.name)) + C.select('publisher', 'Nhà xuất bản', [...new Set(D.books.map(x => x.publisher))]) + C.select('stock', 'Tồn kho', stockOptions))
            + table(['Mã sách', 'Tên sách', 'Danh mục', 'Nhà xuất bản', 'Tồn kho', 'Tồn tối thiểu', 'Tình trạng'], visible.map(b => C.row(b, [esc(b.id), esc(b.name), esc(b.category), esc(b.publisher), b.stock, b.minStock, C.tag(C.stockState(b), b.stock <= b.minStock ? 'orange' : 'green')]))) + C.pagination(rows.length), C.details.kho(selected?.id));
    };
    C.details.kho = id => {
        const b = D.books.find(x => x.id === id); if (!b) return C.empty();
        const history = C.stockHistory(id);
        return C.detail('Lịch sử kho', b.id + ' · ' + b.name, `<div class="stock-summary"><span>Tồn kho hiện tại<strong>${b.stock}<small> cuốn</small></strong></span>${C.tag(C.stockState(b), b.stock <= b.minStock ? 'orange' : 'green')}</div><p class="form-help">Lịch sử từ sổ giao dịch kho của hệ thống.</p>${table(['Ngày', 'Chứng từ', 'Loại', 'Số lượng'], history.map(x => `<tr><td>${date(x.date)}</td><td>${esc(x.id)}</td><td>${C.tag(x.type, x.type === 'Nhập' ? 'green' : '')}</td><td>${x.type === 'Xuất' ? '−' : '+'}${x.qty}</td></tr>`))}`);
    };
});
