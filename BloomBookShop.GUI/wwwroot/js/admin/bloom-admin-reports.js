/* 5.2 / 5.4 — Tổng quan và bốn nhóm phân tích, dùng chung phạm vi thời gian. */
window.BloomAdminModules.push(C => {
    const { D, esc, money, date, table } = C;
    C.chartSpecs = [];
    const palette = ['#A9C7E8', '#B8DEC9', '#C8BCE8', '#F1C9AE', '#EDBCCA', '#F1DFAB', '#AFD8DE', '#C8D3E0', '#DCCDBD', '#CEDDAE'];
    const borderPalette = ['#7EA5CD', '#8DBAA4', '#A697C5', '#D3A78B', '#CC94A6', '#CFB976', '#82B6BE', '#9BAFC5', '#B6A38B', '#A1B87B'];
    // Chỉ định dạng nhãn hiển thị; không đổi nhãn nguồn hoặc số liệu của biểu đồ.
    const displayLabel = label => {
        const text = String(label ?? '');
        const month = /^(\d{4})-(\d{2})$/.exec(text);
        if (month) return `Tháng ${Number(month[2])} / ${month[1]}`;
        const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
        if (day) return `${day[3]}/${day[2]}/${day[1]}`;
        return text.replace(/^T(\d+)$/, 'Tháng $1');
    };
    function categoryLabel(value) {
        return displayLabel(this.getLabelForValue(value));
    }
    C.chartCard = (id, title, spec, cls = '') => {
        C.chartSpecs.push({ id, ...spec });
        return `<section class="panel analytics-chart ${cls}"><h2>${title}</h2><div class="analytics-canvas"><canvas id="${id}" role="img" aria-label="${title}"></canvas></div></section>`;
    };
    C.mountCharts = () => {
        const specs = C.chartSpecs; C.chartSpecs = [];
        specs.forEach(spec => {
            const canvas = C.$('#' + spec.id); if (!canvas) return;
            if (!window.Chart) {
                canvas.parentElement.innerHTML = `<div class="chart-data-fallback"><p class="muted">Dữ liệu biểu đồ</p>${table(['Nhãn', ...spec.datasets.map(x => x.label)], spec.labels.map((x, i) => `<tr><td>${esc(x)}</td>${spec.datasets.map(d => `<td>${d.metric === 'count' ? esc(d.data[i]) : money(d.data[i])}</td>`).join('')}</tr>`))}</div>`;
                return;
            }
            const donut = spec.type === 'doughnut', horizontal = spec.horizontal;
            const chart = new Chart(canvas, {
                type: spec.type || 'bar',
                data: { labels: spec.labels, datasets: spec.datasets.map((d, i) => ({ backgroundColor: donut ? palette : palette[i % palette.length], borderColor: donut ? '#ffffff' : borderPalette[i % borderPalette.length], borderWidth: donut ? 3 : 2, borderRadius: donut ? 0 : 4, maxBarThickness: 28, pointRadius: 2, tension: .25, grouped: true, ...d })) },
                options: {
                    responsive: true, maintainAspectRatio: false, indexAxis: horizontal ? 'y' : 'x', cutout: donut ? '70%' : undefined,
                    plugins: { legend: { display: donut || spec.datasets.length > 1, position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, font: { size: 10 } } }, tooltip: { callbacks: { title: items => displayLabel(items[0]?.label), label: item => item.dataset.label + ': ' + (item.dataset.metric === 'count' ? item.raw + ' ' + (item.dataset.unit || '') : money(item.raw)) } } },
                    scales: donut ? {} : {
                        x: { type: horizontal ? 'linear' : 'category', beginAtZero: true, stacked: false, grid: { display: horizontal }, ticks: { ...(spec.grouped ? { autoSkip: false } : {}), color: '#62778b', font: { size: 10 }, callback: horizontal ? n => spec.datasets[0]?.metric === 'count' ? n : (Number(n) / 1000000).toFixed(1) + ' tr' : categoryLabel } },
                        y: { type: horizontal ? 'category' : 'linear', beginAtZero: true, stacked: false, grid: { display: !horizontal, color: '#eef4ed' }, border: { display: false }, ticks: { color: '#62778b', font: { size: 10 }, callback: horizontal ? categoryLabel : n => spec.datasets[0]?.metric === 'count' ? n : (Number(n) / 1000000).toFixed(1) + ' tr' } },
                        ...(spec.countAxis ? { count: { type: 'linear', position: 'right', beginAtZero: true, grid: { drawOnChartArea: false }, ticks: { precision: 0 }, title: { display: true, text: 'Số đơn' } } } : {})
                    }
                }
            });
            C.charts.push(chart);
        });
    };
    const net = o => o.subtotal - o.discount;
    const years = () => [...new Set([C.year, ...D.orders.map(o => Number(o.date.slice(0, 4))), ...D.receipts.map(o => Number((o.completed || o.date).slice(0, 4)))])].filter(Number.isFinite).sort((a, b) => b - a).concat(C.year - 1).filter((x, i, a) => a.indexOf(x) === i);
    const kpi = (label, value, note, ic) => `<div class="kpi"><div class="kpi-top">${label}<span class="kpi-icon">${C.icon(ic)}</span></div><strong>${value}</strong><small>${note}</small></div>`;
    C.pages['tong-quan'] = () => {
        const s = C.state(); s.dashboardYear ||= C.year; s.dashboardPeriod ||= 'month';
        const completed = D.orders.filter(o => o.status === 'Hoàn thành'), low = D.books.filter(b => b.visible && b.stock > 0 && b.stock <= b.minStock), lowState = C.state('low-stock'); lowState.size = 4;
        const max = Math.max(1, Math.ceil(low.length / 4)); lowState.page = Math.min(lowState.page, max);
        const lowRows = low.slice((lowState.page - 1) * 4, lowState.page * 4), n = s.dashboardPeriod === 'quarter' ? 4 : 12, values = Array(n).fill(0);
        completed.filter(o => Number(o.date.slice(0, 4)) === Number(s.dashboardYear)).forEach(o => { const month = Number(o.date.slice(5, 7)) - 1; values[s.dashboardPeriod === 'quarter' ? Math.floor(month / 3) : month] += net(o); });
        const chartHtml = C.chartCard('dashboard-revenue', 'Tổng quan doanh thu', { type: 'line', labels: values.map((_, i) => (s.dashboardPeriod === 'quarter' ? 'Quý ' : 'T') + (i + 1)), datasets: [{ label: 'Doanh thu', data: values, metric: 'money', backgroundColor: '#A9C7E833', fill: true }] }, 'dashboard-revenue');
        return C.heading(`Chào ${esc(D.currentStaff?.name || 'bạn')}, một ngày làm việc hiệu quả`, 'Những thông tin cần chú ý tại cửa hàng hôm nay.', `<span class="dashboard-date">${date(C.today())}</span>`)
            + `<div class="kpi-grid">${kpi('Doanh thu đã hoàn thành', money(completed.reduce((n, o) => n + net(o), 0)), 'Tiền sách sau giảm giá, chưa gồm vận chuyển', 'wallet')}${kpi('Tổng đơn hàng', D.orders.length, 'Tất cả hóa đơn tại cửa hàng', 'bag')}${kpi('Đơn đang xử lý', D.orders.filter(o => ['Chờ xác nhận', 'Đang xử lý'].includes(o.status)).length, 'Cần được nhân viên xử lý', 'receipt')}${kpi('Sách sắp hết hàng', low.length, 'Tồn kho ≤ tồn tối thiểu', 'book')}</div>
            <div class="dashboard-grid"><div class="dashboard-chart-container"><div class="dashboard-chart-filters"><label>Năm<select id="admin-dashboard-year" aria-label="Năm biểu đồ">${years().map(y => C.opt(y, y, s.dashboardYear)).join('')}</select></label><label>Hiển thị<select id="admin-dashboard-period" aria-label="Kỳ biểu đồ">${C.opt('month', 'Theo tháng', s.dashboardPeriod)}${C.opt('quarter', 'Theo quý', s.dashboardPeriod)}</select></label></div>${chartHtml}</div>
            <section class="panel latest-orders"><div class="panel-head"><div><h2>Đơn hàng mới nhất</h2><p>Chọn một dòng để mở đúng hóa đơn</p></div><a href="#/admin/hoa-don">Xem tất cả →</a></div>${table(['Mã đơn hàng', 'Khách hàng', 'Tổng tiền', 'Trạng thái'], D.orders.slice(0, 5).map(o => C.row(o, [esc(o.id), esc(o.customer), money(o.total), C.tag(o.status)], '/admin/hoa-don?id=' + encodeURIComponent(o.id))))}</section>
            <section class="panel low-stock-panel"><div class="panel-head"><div><h2>Sách sắp hết hàng</h2><p>Chọn sách để xem thông tin và tồn kho</p></div><a href="#/admin/kho?low=1">Xem kho →</a></div>${lowRows.map(b => `<div class="low-stock" role="link" tabindex="0" data-admin-link="/admin/sach?id=${encodeURIComponent(b.id)}" aria-label="Xem sách ${esc(b.name)}">${C.bookArt(b)}<div><strong>${esc(b.name)}</strong><p>${esc(b.id)} · Tồn tối thiểu ${b.minStock}</p></div><span class="badge orange">Còn ${b.stock}</span></div>`).join('') || C.emptyState('Kệ sách đã sẵn sàng', 'Chưa có sách dưới mức tồn tối thiểu.')}${low.length > 4 ? C.pagination(low.length, 'low-stock', true) : ''}</section></div>`;
    };
    C.changes['admin-dashboard-year'] = el => { C.state().dashboardYear = Number(el.value); C.refresh(); };
    C.changes['admin-dashboard-period'] = el => { C.state().dashboardPeriod = el.value; C.refresh(); };

    C.reportScope = f => {
        const mode = f.time || 'Năm', year = Number(f.year || C.year);
        const from = mode === 'Ngày' ? f.from || `${year}-01-01` : `${year}-01-01`;
        const to = mode === 'Ngày' ? f.to || `${year}-12-31` : `${year}-12-31`;
        return { mode, year, from, to };
    };
    C.reportTimeFields = () => {
        const f = C.state().filters, mode = f.time || 'Năm';
        let html = C.field('time', 'Bộ lọc thời gian', `<select name="time" id="admin-report-time">${['Ngày', 'Tháng', 'Quý', 'Năm'].map(x => C.opt(x, x, mode)).join('')}</select>`);
        if (mode === 'Ngày') html += C.field('from', 'Từ ngày', `<input name="from" type="date" value="${f.from || C.year + '-01-01'}" required/>`) + C.field('to', 'Đến ngày', `<input name="to" type="date" value="${f.to || C.year + '-12-31'}" required/>`);
        else html += C.field('year', 'Năm', `<select name="year" data-auto-filter>${years().map(x => C.opt(x, x, f.year || C.year)).join('')}</select>`);
        if ((C.state().reportGroup || 0) >= 4 && !['Tháng','Quý'].includes(mode)) html += C.field('period', 'Hiển thị theo', `<select name="period">${[['day','Ngày'],['month','Tháng'],['quarter','Quý'],['year','Năm']].map(([value,label]) => C.opt(value,label,f.period || 'month')).join('')}</select>`);
        return html;
    };
    C.changes['admin-report-time'] = el => {
        const values = Object.fromEntries(new FormData(el.closest('form')));
        const filters = { ...C.state().filters, ...values, time: el.value };
        delete filters.month; delete filters.quarter;
        C.state().filters = filters; C.state().page = 1; C.refresh();
    };
    // Cùng một trục thời gian cho biểu đồ, bảng và file xuất; kỳ trống có giá trị 0.
    C.reportPeriods = scope => ['Tháng','Quý'].includes(scope.mode)
        ? Array.from({length:scope.mode === 'Tháng' ? 12 : 4}, (_, i) => ({code:scope.mode === 'Tháng' ? `${scope.year}-${String(i+1).padStart(2,'0')}` : `${scope.year}-Q${i+1}`,name:`${scope.mode} ${i+1}`}))
        : [];
    C.actions['report-group'] = el => { C.state().reportGroup = Number(el.dataset.group); C.state().page = 1; C.refresh(); };
});
