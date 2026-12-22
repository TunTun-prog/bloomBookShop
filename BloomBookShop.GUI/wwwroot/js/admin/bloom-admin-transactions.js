/* 5.6 / 5.7 — Hóa đơn và phiếu nhập. Bộ lọc luôn hiện, chi tiết cập nhật tại chỗ. */
window.BloomAdminModules.push(C => {
    const { D, esc, money, date, table, modal, toast } = C;
    const statuses = ['Chờ xác nhận', 'Đang xử lý', 'Đang giao', 'Hoàn thành', 'Đã hủy'];
    C.transactionRows = () => {
        const f = C.state().filters, receipt = C.key === 'phieu-nhap';
        return (receipt ? D.receipts : D.orders).filter(o => C.matches(o.id + ' ' + (receipt ? o.supplier : o.customer), f.q)
            && (!f.staff || o.staff === f.staff) && (!f.from || o.date >= f.from) && (!f.to || o.date <= f.to)
            && (!f.status || o.status === f.status) && (!f.address || C.matches(o.address, f.address))
            && (!f.payment || o.payment === f.payment) && (!f.min || o.total >= Number(f.min)) && (!f.max || o.total <= Number(f.max)));
    };
    const totals = (o, receipt = false) => `<div class="summary-line"><span>Tiền sách</span><span>${money(o.subtotal)}</span></div><div class="summary-line"><span>${receipt ? 'Chiết khấu' : 'Giảm giá'}</span><span>−${money(o.discount)}</span></div>${!receipt ? `<div class="summary-line"><span>Phí vận chuyển</span><span>${money(o.shipping)}</span></div>` : ''}<div class="summary-line total"><span>Tổng cộng</span><span>${money(o.total)}</span></div>`;
    C.transactionPage = receipt => {
        const rows = C.transactionRows(), visible = C.slice(rows), selected = C.selected(visible), title = receipt ? 'Phiếu nhập hàng' : 'Quản lý hóa đơn';
        C.setExport(title, rows.map(o => ({ 'Mã': o.id, [receipt ? 'Nhà cung cấp' : 'Khách hàng']: receipt ? o.supplier : o.customer, 'Nhân viên': o.staff, 'Ngày lập': date(o.date), 'Tổng tiền': o.total, 'Trạng thái': o.status })), C.sum(rows));
        return C.heading(title, receipt ? 'Kiểm soát phiếu nhập, đối chiếu sách và giá nhập ngay trên một màn hình.' : 'Tra cứu nhanh từng đơn hàng và theo dõi tiến trình xử lý.', receipt ? C.button('receipt-add', 'Thêm phiếu', '', 'primary') : '')
            + C.split(C.toolbar(receipt ? 'Danh sách phiếu nhập' : 'Danh sách hóa đơn', receipt)
                + C.filterBar(C.search(receipt ? 'Mã phiếu hoặc nhà cung cấp' : 'Mã đơn hoặc khách hàng')
                    + (receipt ? C.select('staff', 'Nhân viên', D.staff.map(x => x.name)) : '')
                    + C.input('from', 'Từ ngày', 'date') + C.input('to', 'Đến ngày', 'date')
                    + C.select('status', 'Trạng thái', receipt ? ['Bản nháp', 'Hoàn thành'] : statuses)
                    + (!receipt ? C.input('address', 'Địa chỉ', 'text', 'placeholder="Phường, thành phố…"') + C.select('payment', 'Phương thức thanh toán', (window.BloomRemote.state.admin?.payments||[]).map(p=>p.paymentName)) : '')
                    + C.input('min', 'Tổng tiền từ', 'number', 'min="0"') + C.input('max', 'Tổng tiền đến', 'number', 'min="0"'))
                + table(receipt ? ['Mã phiếu', 'Nhà cung cấp', 'Nhân viên', 'Ngày tạo', 'Tổng tiền', 'Trạng thái'] : ['Mã hóa đơn', 'Khách hàng', 'Ngày lập', 'Tổng tiền', 'Trạng thái'], visible.map(o => C.row(o, [esc(o.id), esc(receipt ? o.supplier : o.customer), ...(receipt ? [esc(o.staff)] : []), date(o.date), money(o.total), C.tag(o.status)])))
                + C.pagination(rows.length), receipt ? C.receiptDetail(selected, true) : C.orderDetail(selected, true), 'transaction-split');
    };
    C.pages['hoa-don'] = () => C.transactionPage(false);
    C.pages['phieu-nhap'] = () => C.transactionPage(true);
    const itemTable = (o, receipt) => table(['Tên sách', 'SL', receipt ? 'Giá nhập' : 'Đơn giá', 'Thành tiền'], o.items.map(i => `<tr><td>${esc(D.books.find(x => x.id === i.bookId)?.name || i.bookId)}</td><td>${i.qty}</td><td>${money(i.price)}</td><td>${money(i.qty * i.price)}</td></tr>`));
    // Khối tóm tắt: con số và trạng thái quan trọng nhất hiện ngay đầu panel chi tiết.
    const summary = (label, total, tags) => `<div class="detail-summary"><div class="detail-summary-total"><span>${label}</span><strong>${money(total)}</strong></div><div class="detail-summary-tags">${tags}</div></div>`;
    const facts = (pairs, cls = '') => `<dl class="detail-facts ${cls}">${pairs.map(([k, v, full]) => C.fact(k, v, full)).join('')}</dl>`;
    C.orderDetail = (o, actions = true) => {
        if (!o) return C.empty();
        const promo = o.raw?.appliedPromotionID ? D.promotions.find(p => p.id === String(o.raw.appliedPromotionID)) : null;
        const content = summary('Tổng thanh toán', o.total, C.tag(o.status) + C.tag(o.paid))
            + facts([['Mã hóa đơn', esc(o.id)], ['Ngày lập', date(o.date)], ['Khách hàng', esc(o.customer)], ['Phương thức thanh toán', esc(o.payment)]], 'detail-key-facts')
            + `<h3 class="detail-section-heading">Sách trong đơn (${o.items.length})</h3>${itemTable(o, false)}${totals(o)}`
            + `<h3 class="detail-section-heading">Thông tin giao hàng</h3>` + facts([['Người nhận', esc(o.name)], ['Số điện thoại', esc(o.phone)], ['Phương thức giao', esc(o.delivery)], ['Địa chỉ nhận hàng', esc(o.address), true]])
            + `<h3 class="detail-section-heading">Thông tin khác</h3>` + facts([['Nhân viên xử lý', esc(o.staff)], ['Mã khách hàng', esc(o.customerId)], ['Khuyến mãi cấp đơn', promo ? esc(promo.name) : 'Không áp dụng', true]]);
        return C.detail('Hóa đơn ' + o.id, 'Ngày lập: ' + date(o.date), content,
            actions ? `${o.status === 'Chờ xác nhận' ? C.button('order-confirm', 'Xác nhận', C.attr(o.id), 'primary') : ''}${!['Hoàn thành', 'Đã hủy'].includes(o.status) ? C.button('order-status', 'Cập nhật trạng thái', C.attr(o.id)) + C.button('order-cancel', 'Hủy đơn', C.attr(o.id), 'danger') : ''}${C.button('transaction-pdf', 'Xuất PDF', C.attr(o.id))}` : '');
    };
    C.receiptDetail = (o, actions = true) => {
        if (!o) return C.empty();
        const quantity = o.items.reduce((n, i) => n + Number(i.qty || 0), 0);
        const content = summary('Tổng tiền phiếu nhập', o.total, C.tag(o.status))
            + facts([['Mã phiếu nhập', esc(o.id)], ['Nhà cung cấp', esc(o.supplier)], ['Ngày tạo', date(o.date)], ['Ngày hoàn thành', o.completed ? date(o.completed) : 'Chưa hoàn thành']], 'detail-key-facts')
            + `<h3 class="detail-section-heading">Sách nhập (${o.items.length})</h3>${itemTable(o, true)}${totals(o, true)}`
            + `<h3 class="detail-section-heading">Thông tin khác</h3>` + facts([['Nhân viên lập phiếu', esc(o.staff)], ['Tổng số lượng nhập', quantity + ' cuốn']])
            + (o.status === 'Hoàn thành' ? '<p class="read-only-note">Phiếu đã hoàn thành · Chỉ xem thông tin</p>' : '');
        return C.detail('Phiếu nhập ' + o.id, 'Ngày tạo: ' + date(o.date), content,
            actions ? `${o.status === 'Bản nháp' ? C.iconButton('receipt-edit', 'Chỉnh sửa phiếu nhập', 'edit', C.attr(o.id)) + C.button('receipt-complete', 'Hoàn thành', C.attr(o.id), 'primary') : ''}${C.button('transaction-pdf', 'Xuất PDF', C.attr(o.id))}` : '');
    };
    C.details['hoa-don'] = id => C.orderDetail(D.orders.find(x => x.id === id), true);
    C.details['phieu-nhap'] = id => C.receiptDetail(D.receipts.find(x => x.id === id), true);
    C.actions['transaction-pdf'] = el => {
        const receipt = C.key === 'phieu-nhap', o = (receipt ? D.receipts : D.orders).find(x => x.id === el.dataset.id);
        if (o) C.printDocument((receipt ? 'Phiếu nhập ' : 'Hóa đơn ') + o.id, receipt ? C.receiptDetail(o, false) : C.orderDetail(o, false));
    };
    const nextStatus = { 'Chờ xác nhận': 'Đang xử lý', 'Đang xử lý': 'Đang giao', 'Đang giao': 'Hoàn thành' };
    C.actions['order-confirm'] = el => C.updateOrder(el.dataset.id, 'Đang xử lý');
    C.actions['order-status'] = el => {
        const o = D.orders.find(x => x.id === el.dataset.id); if (!o || !nextStatus[o.status]) return;
        modal('Cập nhật trạng thái đơn hàng', `<form id="admin-order-status" data-id="${esc(o.id)}"><label class="field">Trạng thái tiếp theo<select name="status">${C.opt(nextStatus[o.status], nextStatus[o.status])}</select></label>${C.formFooter('Cập nhật trạng thái')}</form>`);
    };
    C.forms['admin-order-status'] = (v, form) => C.updateOrder(form.dataset.id, v.status);
    const receiptItem = item => `<div class="receipt-editor-row"><label>Sách<select name="bookId">${D.books.map(b => C.opt(b.id, b.id + ' · ' + b.name, item?.bookId)).join('')}</select></label><label>Số lượng<input name="qty" type="number" min="1" step="1" max="10000" required value="${item?.qty || 1}"/></label><div><label>Giá nhập (đ)<input name="price" type="number" min="0" step="0.01" required value="${item?.price || 0}"/></label><label>Chiết khấu (%)<input name="discountRate" type="number" min="0" max="100" step="0.01" required value="${item?.discountRate || 0}"/></label></div>${C.iconButton('receipt-remove-line', 'Xóa dòng sách', 'trash', '', 'danger')}</div>`;
    C.receiptForm = id => {
        const o = D.receipts.find(x => x.id === id);
        if (o?.status === 'Hoàn thành') return toast('Phiếu đã hoàn thành, chỉ được xem.');
        modal(o ? 'Chỉnh sửa phiếu nhập ' + o.id : 'Thêm phiếu nhập', `<form id="admin-receipt-form" data-id="${esc(id || '')}"><div class="form-grid"><label>Nhà cung cấp<select name="supplier">${D.suppliers.map(x => C.opt(x.name, x.name, o?.supplier)).join('')}</select></label><label>Nhân viên<select name="staff">${D.staff.filter(x => x.status === 'Hoạt động').map(x => C.opt(x.name, x.name, o?.staff)).join('')}</select></label><label>Ngày tạo<input name="date" readonly type="date" value="${o?.date || C.today()}" required/></label><label>Chiết khấu (đ)<input name="discount" readonly type="number" min="0" step="1" required value="${o?.discount || 0}"/></label></div><h3 class="form-section-title">Sách nhập</h3><div id="admin-receipt-items">${(o?.items || [null]).map(receiptItem).join('')}</div>${C.button('receipt-add-line', 'Thêm dòng sách', '', 'text-button')}${C.formFooter('Lưu phiếu nhập')}</form>`, true);
    };
    C.actions['receipt-add'] = () => C.receiptForm();
    C.actions['receipt-edit'] = el => C.receiptForm(el.dataset.id);
    C.actions['receipt-add-line'] = () => C.$('#admin-receipt-items').insertAdjacentHTML('beforeend', receiptItem());
    C.actions['receipt-remove-line'] = el => C.$$('.receipt-editor-row').length > 1 ? el.closest('.receipt-editor-row').remove() : toast('Phiếu cần có ít nhất một đầu sách.');
});
