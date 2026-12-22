/* 5.1 — Thành phần trình bày Enterprise dùng chung. Nguồn dữ liệu tại bloom-api.js. */
window.BloomAdminModules = window.BloomAdminModules || [];
window.BloomAdmin = {
    create(utilities) {
        'use strict';
        const C = { ...utilities, pages: {}, details: {}, actions: {}, forms: {}, changes: {}, states: {}, charts: [], role: '' };
        const { D, esc, icon, money, date, table, modal, closeModal, toast } = C;
        C.$ = (selector, root = document) => root.querySelector(selector);
        C.$$ = (selector, root = document) => [...root.querySelectorAll(selector)];
        C.today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
        C.year = Number(C.today().slice(0, 4));
        C.opt = (value, label, selected) => `<option value="${esc(value)}" ${String(value) === String(selected) ? 'selected' : ''}>${esc(label ?? value)}</option>`;
        C.opts = (items, selected, all = 'Tất cả') => C.opt('', all, selected) + items.map(x => typeof x === 'object' ? C.opt(x.id, x.name, selected) : C.opt(x, x, selected)).join('');
        C.button = (action, label, attrs = '', cls = '') => `<button type="button" data-aa="${action}" class="${cls}" ${attrs}>${esc(label)}</button>`;
        C.iconButton = (action, label, name, attrs = '', cls = '') => `<button type="button" data-aa="${action}" class="icon-button action-icon ${cls}" title="${esc(label)}" aria-label="${esc(label)}" data-tooltip="${esc(label)}" ${attrs}>${icon(name)}</button>`;
        C.eye = hidden => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>${hidden ? '<path d="m3 3 18 18"/>' : ''}</svg>`;
        C.toggleButton = (action, label, hidden, attrs = '') => `<button type="button" data-aa="${action}" class="icon-button action-icon" title="${esc(label)}" aria-label="${esc(label)}" data-tooltip="${esc(label)}" ${attrs}>${C.eye(hidden)}</button>`;
        C.tag = (text, kind = '') => `<span class="badge ${kind || (['Hoàn thành', 'Hoạt động', 'Hiện', 'Đang diễn ra'].includes(text) ? 'green' : ['Ẩn', 'Không hoạt động', 'Đã hủy', 'Đã hết hạn'].includes(text) ? 'gray' : 'orange')}">${esc(text)}</span>`;
        C.state = (key = C.key) => C.states[key] ||= { page: 1, size: 8, filters: {}, selected: null, sort: '' };
        C.attr = id => `data-id="${esc(id)}"`;
        C.field = (name, label, input, cls = '') => `<label class="${cls}">${esc(label)}${input}</label>`;
        C.input = (name, label, type = 'text', attrs = '') => C.field(name, label, `<input name="${name}" type="${type}" value="${esc(C.state().filters[name] || '')}" ${attrs}/>`);
        C.select = (name, label, values, all = 'Tất cả') => C.field(name, label, `<select name="${name}" data-auto-filter>${C.opts(values, C.state().filters[name], all)}</select>`);
        C.search = placeholder => C.input('q', 'Tìm kiếm', 'search', `placeholder="${esc(placeholder)}" title="Tìm nhiều từ khóa cùng lúc: ngăn cách bằng | hoặc chữ “hoặc”, ví dụ: Nam | Lan" data-admin-search autocomplete="off"`);
        C.filterBar = fields => `<form id="admin-filters" class="admin-filter-bar">${fields}<div class="filter-buttons"><button class="primary" type="submit">Tìm kiếm</button>${C.button('reset-filters', 'Xóa bộ lọc')}</div></form>`;
        C.heading = (title, sub, actions = '') => `<div class="admin-page-heading"><div><span class="admin-eyebrow">BLOOM · QUẢN TRỊ CỬA HÀNG</span><h1>${title}</h1><p>${sub}</p></div><div class="row wrap">${actions}</div></div>`;
        C.exports = (canImport = false) => `${canImport ? C.button('import', 'Nhập Excel') : ''}${C.button('excel', 'Xuất Excel')}${C.button('pdf', 'Xuất PDF')}`;
        C.toolbar = (title, canImport = false) => `<div class="toolbar admin-table-toolbar"><div><h2>${title}</h2><small class="muted">${C.state().count || 0} bản ghi phù hợp</small></div><span class="spacer"></span>${C.exports(canImport)}</div>`;
        C.matches = (text, query) => window.BloomSearch ? window.BloomSearch.matches(text, query) : C.fold(text).includes(C.fold(query || ''));
        C.sum = (rows, key = 'total') => rows.reduce((n, row) => n + Number(row[key] || 0), 0);
        C.slice = rows => {
            const s = C.state(); s.count = rows.length; s.page = Math.min(s.page, Math.max(1, Math.ceil(rows.length / s.size)));
            return rows.slice((s.page - 1) * s.size, s.page * s.size);
        };
        C.pagination = (total, key = C.key, fixedSize = false) => {
            const s = C.state(key), last = Math.max(1, Math.ceil(total / s.size)); s.page = Math.max(1, Math.min(s.page, last));
            const pages = Array.from({ length: last }, (_, i) => i + 1).filter(n => n === 1 || n === last || Math.abs(n - s.page) <= 1);
            let previous = 0;
            return `<nav class="pagination enterprise-pagination" aria-label="Phân trang ${esc(key)}"><div class="pagination-info"><span>${total ? (s.page - 1) * s.size + 1 : 0}–${Math.min(s.page * s.size, total)} <span class="muted">trên ${total}</span></span>${fixedSize ? '<span class="muted">Tối đa 4 sách / trang</span>' : `<label>Số dòng / trang <select data-page-size="${key}" aria-label="Số bản ghi mỗi trang">${[8, 16, 24, 48].map(n => C.opt(n, n, s.size)).join('')}</select></label>`}</div><div class="page-buttons">${C.button('page', '‹', `data-key="${key}" data-page="${s.page - 1}" aria-label="Trang trước" ${s.page <= 1 ? 'disabled' : ''}`)}${pages.map(n => { const gap = n - previous > 1 ? '<span class="page-gap">…</span>' : ''; previous = n; return gap + C.button('page', n, `data-key="${key}" data-page="${n}" aria-label="Trang ${n}" ${n === s.page ? 'aria-current="page"' : ''}`, n === s.page ? 'active' : ''); }).join('')}${C.button('page', '›', `data-key="${key}" data-page="${s.page + 1}" aria-label="Trang sau" ${s.page >= last ? 'disabled' : ''}`)}</div></nav>`;
        };
        C.row = (item, cells, link = '') => `<tr tabindex="0" ${link ? `data-admin-link="${esc(link)}" role="link"` : `data-admin-row="${esc(item.id)}" aria-selected="${C.state().selected === item.id}"`} class="interactive-row ${C.state().selected === item.id ? 'selected' : ''}">${cells.map(v => `<td>${v ?? '—'}</td>`).join('')}</tr>`;
        C.fact = (label, value, full = false) => `<div class="${full ? 'full' : ''}"><dt>${label}</dt><dd>${value ?? '—'}</dd></div>`;
        C.detail = (title, sub, content, actions = '') => `<div class="detail-header"><div class="row between"><div><span class="admin-eyebrow">THÔNG TIN CHI TIẾT</span><h2>${esc(title)}</h2></div>${C.iconButton('close-detail', 'Đóng chi tiết', 'close', '', 'detail-close')}</div><p>${esc(sub || '')}</p></div><div class="detail-body">${content}${actions ? `<div class="detail-actions">${actions}</div>` : ''}</div>`;
        C.split = (list, detail, cls = '') => `<div class="admin-split ${cls}"><section class="table-panel">${list}</section><section class="detail-panel" id="admin-detail" aria-label="Panel chi tiết" aria-live="polite">${detail}</section></div>`;
        C.selected = rows => {
            const s = C.state();
            if (!rows.some(x => x.id === s.selected)) s.selected = rows[0]?.id || null;
            return rows.find(x => x.id === s.selected);
        };
        C.selectRow = id => {
            C.state().selected = id;
            C.$$('[data-admin-row]').forEach(el => { el.classList.toggle('selected', el.dataset.adminRow === id); el.setAttribute('aria-selected', el.dataset.adminRow === id); });
            const panel = C.$('#admin-detail');
            if (panel && C.details[C.key]) {
                panel.innerHTML = C.details[C.key](id); panel.classList.add('drawer-open');
                if (window.matchMedia?.('(max-width: 720px)').matches) {
                    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true');
                    C.$('[data-aa="close-detail"]', panel)?.focus();
                }
            }
        };
        C.confirm = (title, message, callback, label = 'Xác nhận') => {
            C.pending = callback;
            modal(title, `<p class="confirmation-copy">${esc(message)}</p><div class="modal-footer">${C.button('cancel', 'Quay lại')}${C.button('confirm', label, '', 'primary')}</div>`);
        };
        C.empty = () => C.emptyState('Chưa có dữ liệu', 'Chọn một dòng trong bảng để xem chi tiết.');
        C.setExport = (title, rows, total) => { C.exportData = { title, rows, total }; };
        C.exportPDF = () => {
            const { title, rows, total } = C.exportData || {};
            if (!rows?.length) return toast('Không có dữ liệu phù hợp để xuất.');
            const headers = Object.keys(rows[0]);
            C.printDocument(title, table(headers, rows.map(row => `<tr>${headers.map(h => `<td>${esc(row[h])}</td>`).join('')}</tr>`)), total);
        };
        C.validRange = v => {
            if ((v.from && v.to && v.from > v.to) || (v.min && v.max && Number(v.min) > Number(v.max))) { toast('Khoảng lọc chưa hợp lệ. Giá trị bắt đầu phải nhỏ hơn hoặc bằng giá trị kết thúc.'); return false; }
            return true;
        };
        C.nextId = (rows, prefix) => prefix + String(Math.max(0, ...rows.map(x => Number(x.id.replace(/\D/g, '')) || 0)) + 1).padStart(3, '0');
        C.renameStaff = (previous, next) => {
            if (previous === next) return;
            [...D.orders, ...D.receipts].filter(o => o.staff === previous).forEach(o => { o.staff = next; });
        };
        C.stockState = b => b.stock <= 0 ? 'Hết hàng' : b.stock <= b.minStock ? 'Sắp hết hàng' : 'Còn hàng';
        C.stockFilter = (b, v) => !v || C.stockState(b) === v;
        C.destroyCharts = () => { C.charts.forEach(chart => chart.destroy()); C.charts = []; };
        C.refresh = () => C.renderRoot();
        C.finishForm = message => { closeModal(); C.refresh(); toast(message || 'Đã cập nhật dữ liệu.'); };
        C.formFooter = (label = 'Lưu thay đổi') => `<div class="modal-footer">${C.button('cancel', 'Hủy')}<button type="submit" class="primary">${label}</button></div>`;

        const menu = [['tong-quan', 'Tổng quan', 'grid'], ['thong-ke', 'Thống kê', 'chart'], ['sach', 'Quản lý sách', 'book'], ['danh-muc', 'Danh mục', 'tag'], ['hoa-don', 'Quản lý hóa đơn', 'receipt'], ['phieu-nhap', 'Phiếu nhập hàng', 'download'], ['kho', 'Quản lý kho', 'box'], ['nha-cung-cap', 'Nhà cung cấp', 'truck'], ['khach-hang', 'Khách hàng', 'users'], ['khuyen-mai', 'Khuyến mãi', 'tag'], ['nhan-vien', 'Nhân viên', 'user']];
        C.render = (route, params) => {
            C.destroyCharts(); C.key = route.split('/').at(-1); C.params = params;
            const locationKey = route + '?' + params.toString();
            if (C.lastLocation !== locationKey) {
                C.lastLocation = locationKey;
                const s = C.state();
                if (params.get('id')) { s.selected = params.get('id'); s.filters = { q: params.get('id') }; s.page = 1; }
                if (C.key === 'kho' && params.get('low')) s.filters.stock = 'Sắp hết hàng';
            }
            C.$('#admin-nav').innerHTML = menu.filter(x => x[0] !== 'nhan-vien' || C.role === 'SuperAdmin').map(x => `<a href="#/admin/${x[0]}" title="${x[1]}" aria-label="${x[1]}" class="${C.key === x[0] ? 'active' : ''}" ${C.key === x[0] ? 'aria-current="page"' : ''}>${icon(x[2])}<span>${x[1]}</span></a>`).join('');
            const title = menu.find(x => x[0] === C.key)?.[1] || 'Thông tin nhân viên';
            C.$('#admin-breadcrumb').textContent = title;
            C.$('#staff-role').textContent = C.role;
            C.$('#staff-name').textContent = D.currentStaff?.name || '';
            C.$('#staff-avatar').textContent = (D.currentStaff?.name || '').split(' ').slice(-2).map(x=>x[0]).join('');
            C.$('#admin-content').innerHTML = C.key === 'nhan-vien' && C.role !== 'SuperAdmin'
                ? C.heading('Bạn không có quyền xem phân hệ này', 'Vai trò Admin không có quyền quản lý nhân viên.') + '<a class="btn primary" href="#/admin/tong-quan">Về tổng quan</a>'
                : (C.pages[C.key]?.() || C.heading('Không tìm thấy phân hệ', 'Chọn một mục trong thanh điều hướng.'));
            document.title = title + ' · Bloom Book Shop';
            C.mountCharts?.();
        };
        C.actions.page = el => { const s = C.state(el.dataset.key); s.page = Number(el.dataset.page); C.refresh(); };
        C.actions['reset-filters'] = () => { const s = C.state(); s.filters = {}; s.page = 1; s.selected = null; C.refresh(); };
        C.actions.cancel = () => { C.pending = null; closeModal(); };
        C.actions['close-nav'] = () => { document.body.classList.remove('collapsed'); C.$('#toggle-sidebar').setAttribute('aria-expanded', 'false'); };
        C.actions.confirm = () => { const callback = C.pending; C.pending = null; closeModal(); callback?.(); };
        C.actions['close-detail'] = () => {
            const panel = C.$('#admin-detail');
            if (!panel?.classList.contains('drawer-open')) return;
            panel.classList.remove('drawer-open'); panel.removeAttribute('role'); panel.removeAttribute('aria-modal');
            C.$$('[data-admin-row]').find(row => row.dataset.adminRow === C.state().selected)?.focus();
        };
        C.actions.excel = () => C.excelDownload(C.exportData?.rows || [], C.exportData?.title || 'Danh sách');
        C.actions.pdf = C.exportPDF;
        C.forms['admin-filters'] = v => { if (!C.validRange(v)) return; const s = C.state(); s.filters = v; s.page = 1; s.selected = null; C.refresh(); };

        window.BloomAdminModules.forEach(register => register(C));
        let timer;
        return {
            render: C.render,
            leave: C.destroyCharts,
            customerOrder: id => C.orderDetail?.(D.orders.find(x => x.id === id), false) || C.empty(),
            onClick(e) {
                const action = e.target.closest('[data-aa]');
                if (action) { e.preventDefault(); e.stopPropagation(); C.actions[action.dataset.aa]?.(action); return true; }
                const row = e.target.closest('[data-admin-row], [data-admin-link]');
                if (row && !e.target.closest('button,input,select,a')) { e.preventDefault(); row.dataset.adminLink ? location.hash = row.dataset.adminLink : C.selectRow(row.dataset.adminRow); return true; }
                return false;
            },
            onKeydown(e) {
                if (e.key === 'Escape') { if (!C.$('.modal')) C.actions['close-detail'](); C.pending = null; }
                const row = e.target.closest('[data-admin-row], [data-admin-link]');
                if (row && ['Enter', ' '].includes(e.key) && e.target === row) { e.preventDefault(); row.dataset.adminLink ? location.hash = row.dataset.adminLink : C.selectRow(row.dataset.adminRow); return true; }
                return false;
            },
            onInput(e) {
                if(e.target.closest('#admin-receipt-form')) {
                    const form=e.target.closest('form'),lines=C.$$('.receipt-editor-row',form);
                    if(form.elements.discount)form.elements.discount.value=(Math.round(lines.reduce((sum,row)=>sum+Number(C.$('[name=qty]',row).value)*Number(C.$('[name=price]',row).value)*Number(C.$('[name=discountRate]',row).value)/100,0)*100)/100).toFixed(2);
                    return true;
                }
                if (!e.target.matches('[data-admin-search]')) return false;
                clearTimeout(timer); const input = e.target;
                timer = setTimeout(() => {
                    if (!input.isConnected) return;
                    const form = input.closest('form'), values = Object.fromEntries(new FormData(form));
                    if (!C.validRange(values)) return;
                    const caret = input.selectionStart; C.forms['admin-filters'](values);
                    const next = C.$('[data-admin-search]'); next?.focus(); next?.setSelectionRange(caret, caret);
                }, 250); return true;
            },
            onChange(e) {
                const el = e.target;
                if (el.dataset.pageSize) { const s = C.state(el.dataset.pageSize); s.size = Number(el.value); s.page = 1; C.refresh(); return true; }
                if (el.matches('[data-auto-filter]')) { el.closest('form').requestSubmit(); return true; }
                if (C.changes[el.id]) { C.changes[el.id](el); return true; }
                return false;
            },
            onSubmit(e) {
                const handler = C.forms[e.target.id]; if (!handler) return false;
                e.preventDefault(); clearTimeout(timer);
                if (e.target.reportValidity()) handler(Object.fromEntries(new FormData(e.target)), e.target);
                return true;
            }
        };
    }
};
