/* 5.9 / 5.10 — Khách hàng và khuyến mãi với panel chi tiết theo ngữ cảnh. */
window.BloomAdminModules.push(C => {
    const { D, esc, money, date, table, modal, toast } = C;
    D.customers.forEach(x => { if (x.status === 'Đã khóa') x.status = 'Không hoạt động'; });
    C.promoStatus = x => C.today() < x.start ? 'Sắp diễn ra' : C.today() > x.end ? 'Đã hết hạn' : 'Đang diễn ra';
    C.customerActions = x => C.iconButton('customer-edit', 'Chỉnh sửa khách hàng', 'edit', C.attr(x.id)) + C.iconButton('customer-toggle', x.status === 'Hoạt động' ? 'Chuyển sang không hoạt động' : 'Kích hoạt khách hàng', 'shield', C.attr(x.id));
    C.pages['khach-hang'] = () => {
        const f = C.state().filters, rows = D.customers.filter(x => C.matches(x.id + ' ' + x.name, f.q) && (!f.status || x.status === f.status)), visible = C.slice(rows), selected = C.selected(visible);
        C.setExport('Danh sách khách hàng', rows.map(x => ({ 'Mã': x.id, 'Họ tên': x.name, 'Số điện thoại': x.phone, 'Địa chỉ': x.address, 'Trạng thái': x.status })));
        return C.heading('Khách hàng', 'Thông tin và hành trình mua sách của từng bạn đọc.', C.button('customer-add', 'Thêm khách hàng', '', 'primary'))
            + C.split(C.toolbar('Danh sách khách hàng') + C.filterBar(C.search('Mã hoặc tên khách hàng') + C.select('status', 'Trạng thái', ['Hoạt động', 'Không hoạt động']))
                + table(['Mã khách hàng', 'Họ tên', 'Số điện thoại', 'Trạng thái', 'Thao tác'], visible.map(x => C.row(x, [esc(x.id), esc(x.name), esc(x.phone), C.tag(x.status), `<div class="table-actions">${C.customerActions(x)}</div>`]))) + C.pagination(rows.length), C.details['khach-hang'](selected?.id));
    };
    C.details['khach-hang'] = id => {
        const x = D.customers.find(x => x.id === id); if (!x) return C.empty();
        const orders = D.orders.filter(o => o.customerId === id).sort((a, b) => b.date.localeCompare(a.date));
        return C.detail(x.name, x.id, `<dl class="detail-facts">${C.fact('Mã khách hàng', esc(x.id))}${C.fact('Họ tên', esc(x.name))}${C.fact('Số điện thoại', esc(x.phone))}${C.fact('Trạng thái', C.tag(x.status))}${C.fact('Địa chỉ', esc(x.address), true)}</dl><div class="row between detail-section-heading"><h3>Lịch sử đơn hàng</h3><span class="muted">${orders.length} đơn</span></div>${table(['Mã đơn', 'Ngày đặt', 'Tổng tiền', 'Trạng thái'], orders.map(o => C.row(o, [esc(o.id), date(o.date), money(o.total), C.tag(o.status)], '/admin/hoa-don?id=' + encodeURIComponent(o.id))))}<div class="summary-line total"><span>Chi tiêu đã hoàn thành</span><span>${money(C.sum(orders.filter(o => o.status === 'Hoàn thành')))}</span></div>`, C.customerActions(x));
    };
    C.customerForm = id => {
        const x = D.customers.find(x => x.id === id) || {};
        modal(id ? 'Chỉnh sửa khách hàng' : 'Thêm khách hàng', `<form id="admin-customer-form" data-id="${esc(id || '')}"><div class="form-grid"><label>Tên đăng nhập *<input name="userName" required value="${esc(x.raw?.userName || '')}" ${id ? 'readonly' : ''}/></label><label>Họ tên *<input name="name" value="${esc(x.name || '')}" required maxlength="120"/></label><label>Số điện thoại *<input name="phone" value="${esc(x.phone || '')}" pattern="[0-9]{10,11}" required inputmode="tel" title="Nhập số điện thoại gồm 10–11 chữ số"/></label><label class="full">Địa chỉ *<textarea name="address" rows="2" required maxlength="300">${esc(x.addressRaw?.detailAddress || '')}</textarea></label><label>Tỉnh / Thành phố *<input name="province" required value="${esc(x.addressRaw?.province || '')}"/></label><label>Quận / Huyện (nếu có)<input name="district" value="${esc(x.addressRaw?.district || '')}"/></label>${!id ? '<label class="full">Mật khẩu cấp cho khách hàng *<input type="password" name="password" minlength="8" maxlength="128" autocomplete="new-password" required/><small class="muted">Mật khẩu được mã hóa khi cấp tài khoản.</small></label>' : ''}<label>Trạng thái<select name="status">${['Hoạt động', 'Không hoạt động'].map(v => C.opt(v, v, x.status || 'Hoạt động')).join('')}</select></label></div>${C.formFooter(id ? 'Cập nhật khách hàng' : 'Thêm khách hàng')}</form>`);
    };
    C.actions['customer-add'] = () => C.customerForm();
    C.actions['customer-edit'] = el => C.customerForm(el.dataset.id);
    C.pages['khuyen-mai'] = () => {
        const f = C.state().filters, rows = D.promotions.filter(x => C.matches(x.id + ' ' + x.name + ' ' + x.type + ' ' + (x.hasVoucher ? x.code : ''), f.q) && (!f.status || C.promoStatus(x) === f.status) && (!f.type || x.types.includes(f.type)) && (!f.from || x.end >= f.from) && (!f.to || x.start <= f.to)), visible = C.slice(rows), selected = C.selected(visible);
        C.setExport('Danh sách khuyến mãi', rows.map(x => ({ 'Mã': x.id, 'Tên khuyến mãi': x.name, 'Loại khuyến mãi': x.type, 'Ngày bắt đầu': date(x.start), 'Ngày kết thúc': date(x.end), 'Trạng thái': C.promoStatus(x) })));
        return C.heading('Khuyến mãi', 'Mỗi chương trình có thể kết hợp giảm theo hóa đơn, voucher và giảm giá sách.', C.button('promo-add', 'Thêm khuyến mãi', '', 'primary'))
            + C.split(C.toolbar('Danh sách chương trình') + C.filterBar(C.search('Mã, tên, loại hoặc mã voucher') + C.select('status', 'Trạng thái', ['Đang diễn ra', 'Đã hết hạn', 'Sắp diễn ra']) + C.input('from', 'Từ ngày', 'date') + C.input('to', 'Đến ngày', 'date') + C.select('type', 'Có loại khuyến mãi', ['Hóa đơn', 'Voucher', 'Sản phẩm']))
                + table(['Mã', 'Tên khuyến mãi', 'Loại khuyến mãi', 'Ngày bắt đầu', 'Ngày kết thúc'], visible.map(x => C.row(x, [esc(x.id), esc(x.name), C.promoTypeTags(x), date(x.start), date(x.end)]))) + C.pagination(rows.length), C.details['khuyen-mai'](selected?.id));
    };
    C.promoTypeTags = x => `<div class="promo-type-tags">${x.types.map(t => C.tag(t, 'blue')).join('')}</div>`;
    C.details['khuyen-mai'] = id => {
        const x = D.promotions.find(x => x.id === id); if (!x) return C.empty();
        let content = `<dl class="detail-facts">${C.fact('Mã', esc(x.id))}${C.fact('Trạng thái', C.tag(C.promoStatus(x)))}${C.fact('Ngày bắt đầu', date(x.start))}${C.fact('Ngày kết thúc', date(x.end))}${C.fact('Loại khuyến mãi', C.promoTypeTags(x), true)}</dl>`;
        if (x.hasBill) content += `<h3 class="detail-section-heading">Giảm theo hóa đơn</h3><dl class="detail-facts">${C.fact('Hóa đơn tối thiểu', money(x.minimum))}${C.fact('Mức giảm', esc(x.billPercent) + '%')}</dl>`;
        if (x.hasVoucher) content += `<h3 class="detail-section-heading">Voucher</h3><dl class="detail-facts">${C.fact('Tên voucher', esc(x.voucherName))}${C.fact('Mã code', `<code>${esc(x.code)}</code>`)}${C.fact('Mức giảm', esc(x.voucherPercent) + '%')}</dl>`;
        if (x.hasBill && x.hasVoucher) content += '<p class="form-help">Khi khách chọn chương trình lúc thanh toán, hệ thống áp dụng mức giảm cao nhất giữa hóa đơn và voucher (không cộng dồn).</p>';
        if (x.products.length) content += `<h3 class="detail-section-heading">Sách được giảm giá (${x.products.length})</h3>${table(['Mã sách', 'Tên sách', 'Giảm'], x.products.map(p => `<tr><td>${esc(p.bookId)}</td><td>${esc(D.books.find(b => b.id === p.bookId)?.name || 'Sách đã xóa')}</td><td>${p.percent}%</td></tr>`))}`;
        return C.detail(x.name, 'Chương trình ưu đãi · ' + x.type, content, C.iconButton('promo-edit', 'Chỉnh sửa khuyến mãi', 'edit', C.attr(x.id)));
    };
    const productLine = x => `<div class="promo-product-line"><label>Sách<select name="promoBook">${D.books.map(b => C.opt(b.id, b.id + ' · ' + b.name, x?.bookId)).join('')}</select></label><label>Khuyến mãi (%)<input name="promoPercent" type="number" required min="1" max="100" step="1" value="${x?.percent || 10}"/></label>${C.iconButton('promo-remove-product', 'Xóa sách khuyến mãi', 'trash', '', 'danger')}</div>`;
    const part = (key, title, help, on, body) => `<fieldset class="promo-part ${on ? 'on' : ''}" data-part="${key}"><legend><label class="promo-part-toggle"><input type="checkbox" id="promo-part-${key}" name="part-${key}" ${on ? 'checked' : ''}/><span><strong>${title}</strong><small>${help}</small></span></label></legend><fieldset class="promo-part-body" ${on ? '' : 'disabled'}>${body}</fieldset></fieldset>`;
    C.promoForm = id => {
        const x = D.promotions.find(x => x.id === id) || { types: ['Voucher'], start: C.today(), end: C.today(), products: [] };
        const has = t => x.types.includes(t);
        modal(id ? 'Chỉnh sửa khuyến mãi' : 'Thêm khuyến mãi', `<form id="admin-promo-form" data-id="${esc(id || '')}"><div class="form-grid"><label class="full">Tên khuyến mãi *<input name="name" value="${esc(x.name || '')}" required maxlength="50"/></label><label>Ngày bắt đầu *<input name="start" type="date" value="${x.start}" required/></label><label>Ngày kết thúc *<input name="end" type="date" value="${x.end}" required/></label></div>`
            + '<h3 class="form-section-title">Các loại khuyến mãi trong chương trình</h3><p class="form-help">Chọn một hoặc nhiều loại. Giảm giá sách áp dụng tự động; hóa đơn và voucher áp dụng khi khách chọn chương trình lúc thanh toán (lấy mức cao nhất, không cộng dồn).</p>'
            + part('bill', 'Giảm theo hóa đơn', 'Giảm % khi tổng tiền sách đạt mức tối thiểu', has('Hóa đơn'), `<div class="form-grid"><label>Tổng tiền hóa đơn tối thiểu (đ) *<input name="minimum" type="number" required min="0" step="1" value="${x.minimum || 0}"/></label><label>Khuyến mãi (%) *<input name="billPercent" type="number" min="1" max="100" step="1" required value="${x.billPercent || 5}"/></label></div>`)
            + part('voucher', 'Voucher', 'Khách nhập hoặc chọn mã để được giảm %', has('Voucher'), `<div class="form-grid"><label>Tên voucher *<input name="voucherName" required maxlength="120" value="${esc(x.voucherName || '')}"/></label><label>Mã code voucher *<input name="code" required pattern="[A-Za-z0-9_\-]{3,20}" title="3–20 ký tự chữ, số, gạch ngang hoặc gạch dưới" value="${esc(x.hasVoucher ? x.code : '')}"/></label><label>Khuyến mãi (%) *<input name="voucherPercent" type="number" min="1" max="100" step="1" required value="${x.voucherPercent || 10}"/></label></div>`)
            + part('product', 'Giảm giá sách', 'Giảm % trực tiếp trên giá bán của từng sách', has('Sản phẩm'), `<div id="promo-products">${(x.products.length ? x.products : [null]).map(productLine).join('')}</div>${C.button('promo-add-product', 'Thêm sách khuyến mãi', '', 'text-button')}`)
            + `${C.formFooter(id ? 'Cập nhật khuyến mãi' : 'Thêm khuyến mãi')}</form>`, true);
    };
    ['bill', 'voucher', 'product'].forEach(key => {
        C.changes['promo-part-' + key] = box => {
            const wrap = box.closest('.promo-part'); wrap.classList.toggle('on', box.checked);
            C.$('.promo-part-body', wrap).disabled = !box.checked;
        };
    });
    C.actions['promo-add'] = () => C.promoForm();
    C.actions['promo-edit'] = el => C.promoForm(el.dataset.id);
    C.actions['promo-add-product'] = () => C.$('#promo-products').insertAdjacentHTML('beforeend', productLine());
    C.actions['promo-remove-product'] = el => C.$$('.promo-product-line').length > 1 ? el.closest('.promo-product-line').remove() : toast('Phần giảm giá sách cần có ít nhất một sách. Bỏ chọn loại này nếu không dùng.');
});
