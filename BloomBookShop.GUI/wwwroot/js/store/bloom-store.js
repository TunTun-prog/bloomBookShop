/* Cửa hàng desktop. Dữ liệu giao dịch được đọc/ghi qua backend đã xác thực. */
window.BloomStore = {
  create(u) {
    "use strict";
    const { esc: E, icon: I, money: M, modal, closeModal, toast } = u,
      $ = (s) => document.querySelector(s),
      books = window.BloomStoreCatalog || [];
    const R = window.BloomRemote;
    const fold = (s) =>
      String(s || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .toLowerCase();
    // Tìm kiếm "hoặc": "Nam Cao | Tô Hoài" hoặc "Nam Cao hoặc Tô Hoài" trả về sách khớp một trong các từ khóa.
    const anyTerm = (text, query) =>
      window.BloomSearch ? window.BloomSearch.matches(text, query) : fold(text).includes(fold(query));
    const read = (k, d) => {
        try {
          return JSON.parse(localStorage.getItem("bloom-shop-" + k)) ?? d;
        } catch {
          return d;
        }
      },
      write = (k, v) => {
        try {
          localStorage.setItem("bloom-shop-" + k, JSON.stringify(v));
        } catch {}
      };
    let cart = [], profile = {name:'',email:'',phone:'',birthday:'',gender:''}, signed = false, addresses = [];
    const statuses = [
      "Chờ xác nhận",
      "Đã xác nhận",
      "Đang giao",
      "Đã giao",
      "Đã hủy",
    ];
    const locations = {
      "TP. Hồ Chí Minh": {
        "Quận 1": ["Phường Bến Nghé", "Phường Bến Thành"],
        "Quận 5": ["Phường Chợ Quán", "Phường An Đông"],
      },
      "Hà Nội": {
        "Hoàn Kiếm": ["Phường Hàng Bạc", "Phường Tràng Tiền"],
        "Ba Đình": ["Phường Kim Mã", "Phường Ngọc Hà"],
      },
      "Đà Nẵng": { "Hải Châu": ["Phường Hải Châu", "Phường Hòa Cường"] },
    };
    function radio(name, value, title, sub, checked = false, icon = "truck") {
      return `<label class="shop-radio-card"><input type="radio" name="${name}" value="${value}" ${checked ? "checked" : ""}/>${I(icon)}<span><strong>${title}</strong><small>${sub}</small></span></label>`;
    }
    function checkout() {
      if(!selected().length)return directPurchase()?empty('Sách chưa sẵn sàng để thanh toán','Sách không khả dụng hoặc số lượng mua vượt quá tồn kho. Vui lòng chọn lại sách.') : cartPage();
      const a=addresses.find(a=>a.default)?.raw||addresses[0]?.raw||{};
      const shipping=R.state.public?.shipping||[],payments=R.state.public?.payments||[];
      return `${top('Thanh toán','Hoàn tất thông tin để sách sẵn sàng đến bên bạn.')}<form id="shop-checkout" class="shop-checkout shop-checkout-grid"><div class="shop-card"><div class="shop-stepper"><span class="active">1 · Thông tin</span><span>2 · Giao hàng</span><span>3 · Thanh toán</span></div><h2>Thông tin nhận hàng</h2><div class="shop-form-grid">${field('Họ và tên *',input('name',a.receiverName||profile.name,'required autocomplete="name"'))}${field('Số điện thoại *',input('phone',a.receiverPhone||profile.phone,'required type="tel" pattern="0[0-9]{9,10}"'))}</div><h2>Địa chỉ giao hàng</h2><div class="shop-location-grid">${field('Tỉnh / Thành phố *',input('city',a.province||'','required autocomplete="address-level1"'))}${field('Quận / Huyện (nếu có)',input('district',a.district||''))}${field('Phường / Xã',input('ward','','placeholder="Bổ sung nếu chưa có trong địa chỉ chi tiết"'))}</div>${field('Địa chỉ chi tiết *',input('address',a.detailAddress||'','required autocomplete="street-address" placeholder="Số nhà, tên đường, phường/xã…"'))}${field('Ghi chú','<textarea name="note" rows="2" disabled placeholder="Chưa hỗ trợ lưu ghi chú"></textarea>')}<h2>Phương thức vận chuyển</h2><div class="shop-form-grid">${shipping.map(s=>radio('delivery',String(s.shippingMethodID),E(s.methodName),E(s.description)+' · '+M(s.fee)+(s.freeShipThreshold!==null?' · Miễn phí từ '+M(s.freeShipThreshold):''),String(s.shippingMethodID)===shippingMethod)).join('')}</div><h2>Phương thức thanh toán</h2><div class="shop-form-grid">${payments.map((p,i)=>radio('payment',String(p.paymentID),E(p.paymentName),/COD|khi nhận/i.test(p.paymentName)?'Thanh toán khi nhận sách':'Chờ cửa hàng đối soát thanh toán',i===0,'wallet')).join('')}</div></div><aside class="shop-card shop-summary"><h2>Đơn hàng của bạn</h2><div class="shop-mini-items">${selected().map(x=>`<div>${img(get(x.id))}<span>${E(get(x.id).name)}<small>Số lượng: ${x.qty}</small></span><strong data-shop-line-total="${x.id}">${M(get(x.id).price*x.qty)}</strong></div>`).join('')}</div><div id="shop-live-totals">${totalsHTML(totals())}</div>${voucherHTML()}<button type="submit" class="shop-btn accent shop-wide shop-order-button" ${!quote?'disabled':''}>Đặt hàng</button><small>Đơn chỉ được tạo sau khi cửa hàng kiểm tra tồn kho, giá và ưu đãi.</small></aside></form>`;
    }
    function orderItems(o) {
      return `<div class="shop-order-items">${o.items
        .map((x) => {
          const b = get(x.id);
          return b
            ? `<a href="#/sach/${b.id}">${img(b)}<span><strong>${E(b.name)}</strong><small>${E(b.author)} · SL: ${x.qty}</small></span><strong>${M(x.price * x.qty)}</strong></a>`
            : "";
        })
        .join("")}</div>`;
    }
    function timeline(o) {
      const current =
        o.status === "Đã hủy"
          ? -1
          : ["Chờ xác nhận", "Đã xác nhận", "Đang giao", "Đã giao"].indexOf(
              o.status,
            );
      return `<div class="shop-timeline">${["Đã đặt", "Đã xác nhận", "Đang giao", "Đã giao"].map((s, i) => `<div class="${i <= current ? "done" : ""}"><span>${I(i <= current ? "check" : i === 2 ? "truck" : "box")}</span>${s}</div>`).join("")}</div>`;
    }
    function confirmation() {
      const id = route.startsWith("/don-hang/")
          ? route.split("/")[2]
          : params.get("id"),
        o = orders.find((o) => o.id === id);
      if (!o)
        return empty(
          "Chưa tìm thấy đơn hàng",
          "Bạn có thể xem các đơn đã đặt trong lịch sử.",
        );
      return `<div class="shop-confirmation"><div class="shop-success-hero"><div>${I(o.status === "Đã hủy" ? "close" : "check")}</div><h1>${o.status === "Đã hủy" ? "Đơn hàng đã hủy" : route === "/xac-nhan-don-hang" ? "Đặt hàng thành công!" : "Chi tiết đơn hàng"}</h1><p>Mã đơn <strong>${o.id}</strong> ${btn("copy", I("receipt"), "ghost", `data-id="${o.id}" title="Sao chép mã đơn" aria-label="Sao chép mã đơn"`)} · ${new Date(o.date).toLocaleString("vi-VN")}</p><small>Trạng thái được cập nhật từ cửa hàng.</small></div>${timeline(o)}<section class="shop-card"><div class="shop-order-summary"><div class="left"><h3>Sách bạn đã chọn</h3>${orderItems(o)}</div><div><div class="top"><h3>Địa chỉ nhận hàng</h3><p>${E(o.name)} · ${E(o.phone)}</p><p>${E(o.address)}</p></div><div class = "bottom"><h3>Thanh toán & vận chuyển</h3><p>${E(o.payment)}<br/>${E(o.delivery)}</p><small>Dự kiến giao: ${new Date(new Date(o.date).getTime() + 3 * 86400000).toLocaleDateString("vi-VN")} (ước tính)</small>${badge(o.status, o.status === "Đã hủy" ? "error" : "success")}</div></div></div>${totalsHTML(o)}</section><div class="shop-row shop-confirm-actions">${o.status === "Chờ xác nhận" ? btn("cancel-order", "Hủy đơn", "ghost danger", `data-id="${o.id}"`) : ""}${link("/tai-khoan?tab=orders&id=" + o.id, "Xem lịch sử đơn", "secondary")}${link("/sach", "Tiếp tục mua sắm", "primary")}</div></div>${shelf("Sách cùng chủ đề bạn có thể thích", "Để hành trình đọc tiếp tục.", books.slice(0, 8), 6, true)}`;
    }
    function history() {
      const q = fold(params.get("q")),
        status = params.get("status") || "",
        from = params.get("from") || "",
        to = params.get("to") || "";
      const rows = orders.filter(
        (o) =>
          (!status || o.status === status) &&
          anyTerm(
            o.id + " " + o.items.map((x) => get(x.id)?.name).join(" "),
            params.get("q"),
          ) &&
          (!from || o.date.slice(0, 10) >= from) &&
          (!to || o.date.slice(0, 10) <= to),
      );
      const pagination = pager(rows.length);
      return `${top("Đơn hàng của bạn", "Theo dõi từng hành trình sách đến tay bạn.")}<div class="shop-tabs" role="navigation" aria-label="Trạng thái đơn hàng">${["", ...statuses].map((s) => btn("order-status", s || "Tất cả", s === status ? "active" : "ghost", `data-status="${s}"`)).join("")}</div><form id="shop-order-search" class="shop-order-toolbar">${input("q", params.get("q") || "", 'placeholder="Tìm mã đơn hoặc tên sách…" aria-label="Tìm đơn hàng"')}${field("Từ ngày", input("from", from, 'type="date"'))}${field("Đến ngày", input("to", to, 'type="date"'))}<button class="shop-btn secondary" type="submit">Tìm kiếm</button></form>${
        rows.length
          ? rows
              .slice((page - 1) * size, page * size)
              .map(
                (o) =>
                  `<article class="shop-card shop-order-card ${params.get("id") === o.id ? "selected" : ""}"><header><div><a href="#/don-hang/${o.id}"><strong>${o.id}</strong></a><small>${new Date(o.date).toLocaleDateString("vi-VN")}</small></div>${badge(o.status, o.status === "Đã hủy" ? "error" : o.status === "Đã giao" ? "success" : "")}</header>${orderItems(o)}<footer><strong>Tổng tiền: ${M(o.total)}</strong><div class="shop-row">${link("/don-hang/" + o.id, o.status === "Đang giao" ? "Theo dõi đơn" : "Chi tiết đơn", "ghost")}${o.status === "Chờ xác nhận" ? btn("cancel-order", "Hủy đơn", "ghost danger", `data-id="${o.id}"`) : o.status === "Đang giao" ? btn("receive-order", "Đã nhận hàng", "primary", `data-id="${o.id}"`) : ["Đã giao", "Đã hủy"].includes(o.status) ? btn("reorder", "Mua lại", "primary", `data-id="${o.id}"`) : ""}</div></footer></article>`,
              )
              .join("") + pagination
          : empty(
              "Chưa có đơn hàng phù hợp",
              "Cuốn sách tiếp theo của bạn đang đợi trên kệ.",
            )
      }`;
    }
    function account() {
      const tab = params.get("tab") || "profile";
      if (["login", "register"].includes(tab)) return auth(tab === "register");
      if (tab === "orders") return history();
      let content = "";
      if (tab === "addresses")
        content = `<div class="shop-row shop-between"><h2>Sổ địa chỉ</h2>${btn("address-add", "Thêm địa chỉ", "primary")}</div><div class="shop-address-grid">${addresses.map((a, i) => `<article class="shop-address"><h3>${E(a.name)}</h3>${a.default ? badge("Mặc định", "success") : ""}<p>${E(a.recipient || profile.name)} · ${E(a.phone)}</p><p>${E(a.address)}</p><div class="shop-row">${!a.default ? btn("address-default", "Đặt mặc định", "ghost", `data-index="${i}"`) : ""}${btn("address-edit", I("edit"), "ghost", `data-index="${i}" title="Sửa địa chỉ" aria-label="Sửa địa chỉ"`)}${btn("address-delete", I("trash"), "ghost danger", `data-index="${i}" title="Xóa địa chỉ" aria-label="Xóa địa chỉ"`)}</div></article>`).join("")}</div>`;
      else if (tab === "password")
        content = `<h2>Đổi mật khẩu</h2><p>Sử dụng mật khẩu mạnh để bảo vệ tài khoản.</p><form id="shop-password" class="shop-password-form">${field("Mật khẩu hiện tại", input("current", "", 'type="password" required autocomplete="current-password"'))}${field("Mật khẩu mới", input("password", "", 'type="password" minlength="8" required autocomplete="new-password" data-strength'))}<div class="shop-strength"><span id="shop-strength-bar"></span></div><small id="shop-strength-text">Tối thiểu 8 ký tự; kết hợp chữ hoa, chữ thường và số.</small>${field("Xác nhận mật khẩu mới", input("confirm", "", 'type="password" minlength="8" required autocomplete="new-password"'))}<button class="shop-btn primary">Cập nhật mật khẩu</button></form>`;
      else
        content = `<h2>Hồ sơ của bạn</h2><p>Cập nhật thông tin liên hệ của bạn.</p><form id="shop-profile"><div class="shop-profile-layout"><div class="shop-avatar-upload"><div class="shop-avatar large">${avatar ? `<img src="${E(avatar)}" alt="Ảnh đại diện"/>` : I("user")}</div><label class="shop-btn ghost">Chọn ảnh<input type="file" accept="image/png,image/jpeg,image/webp" id="shop-avatar-file" disabled hidden/></label><small>Ảnh đại diện chưa hỗ trợ cập nhật</small></div><div class="shop-form-grid">${field("Họ và tên", input("name", profile.name, 'required autocomplete="name"'))}${field("Email", input("email", profile.email, 'type="email" autocomplete="email"'))}${field("Số điện thoại", input("phone", profile.phone, 'type="tel" required pattern="0[0-9]{9,10}"'))}${field("Ngày sinh", input("birthday", profile.birthday, 'type="date" disabled title="Chưa hỗ trợ cập nhật ngày sinh" max="' + new Date().toISOString().slice(0, 10) + '"'))}${field("Giới tính", `<select name="gender">${options(["Nữ", "Nam", "Khác"], profile.gender, "Không muốn tiết lộ")}</select>`)}</div></div><div class="shop-row"><button class="shop-btn primary">Lưu thay đổi</button>${btn("profile-cancel", "Hủy", "ghost")}</div></form><section class="shop-section"><div class="shop-section-title"><h3>Đơn hàng của bạn</h3><a href="#/tai-khoan?tab=orders">Xem lịch sử →</a></div><div class="shop-order-stats">${[
          ["Tổng đơn", orders.length],
          ["Đang giao", orders.filter((o) => o.status === "Đang giao").length],
          ["Đã giao", orders.filter((o) => o.status === "Đã giao").length],
          ["Đã hủy", orders.filter((o) => o.status === "Đã hủy").length],
        ]
          .map(([t, n]) => `<div><strong>${n}</strong><span>${t}</span></div>`)
          .join("")}</div></section>`;
      return `${top("Góc nhỏ của bạn", "Chào " + profile.name + ", hôm nay bạn đọc gì?")}<div class="shop-account-layout"><aside class="shop-card shop-account-nav"><div class="shop-avatar large">${avatar ? `<img src="${E(avatar)}" alt="Ảnh đại diện"/>` : I("user")}</div><h3>${E(profile.name)}</h3>${[
        ["profile", "Hồ sơ"],
        ["addresses", "Địa chỉ"],
        ["orders", "Đơn hàng"],
        ["password", "Đổi mật khẩu"],
      ]
        .map(
          ([v, t]) =>
            `<a href="#/tai-khoan?tab=${v}" class="${tab === v ? "active" : ""}">${t}</a>`,
        )
        .join(
          "",
        )}</aside><section class="shop-card shop-account-content">${content}</section></div>`;
    }
    function auth(register) {
      return `${top(register ? "Tạo tài khoản Bloom" : "Chào mừng bạn trở lại")}<div class="shop-card shop-auth"><h2>${register ? "Thêm một người bạn yêu sách" : "Đăng nhập cùng Bloom"}</h2><p>Sử dụng tên đăng nhập của bạn.</p><form id="shop-auth" data-register="${register}">${register ? field("Họ và tên",input("name","",'required autocomplete="name"'))+field("Email",input("email","",'type="email" autocomplete="email"'))+field("Số điện thoại",input("phone","",'required type="tel" pattern="0[0-9]{9,10}"')) : ''}${field("Tên đăng nhập",input("userName","",'required autocomplete="username" maxlength="50"'))}${field("Mật khẩu",input("password","",'type="password" required minlength="6" autocomplete="'+(register?'new-password':'current-password')+'"'))}${register ? field("Nhập lại mật khẩu",input("confirm","",'type="password" required autocomplete="new-password"')) : ''}<button class="shop-btn primary shop-wide">${register?'Đăng ký':'Đăng nhập'}</button></form><p>${register?'Đã có tài khoản?':'Bạn chưa có tài khoản?'} <a href="#/tai-khoan?tab=${register?'login':'register'}">${register?'Đăng nhập':'Đăng ký ngay'}</a></p></div>`;
    }
    function support() {
      return `${top('Bloom luôn ở đây','Thông tin để bạn an tâm chọn sách.')}<section class="shop-card shop-support"><h2>Giao hàng & đổi trả</h2><p>Phương thức, phí giao hàng và ngưỡng miễn phí được hiển thị ở bước thanh toán theo chính sách hiện hành.</p><h3>Thanh toán</h3><p>Đơn thanh toán khi nhận hàng được đối soát khi giao. Thanh toán trực tuyến cần cửa hàng xác nhận; website chưa tích hợp cổng thu tiền tự động.</p><h3>Tài khoản</h3><p>Thông tin tài khoản, địa chỉ, giỏ hàng và đơn được lưu tại cửa hàng. Bạn có thể theo dõi trong mục tài khoản.</p><h3>Nguồn sách</h3><p>Ảnh bìa và thông tin sách tham khảo từ <a href="https://nhanam.vn" target="_blank" rel="noopener">Nhã Nam</a>. Thông tin chưa được cung cấp hiển thị “Đang cập nhật”.</p></section>`;
    }
    let orders = [];
    let route = "/",
      params = new URLSearchParams(),
      page = 1,
      size = 20,
      view = "grid",
      productQty = 1,
      productTab = "description",
      voucher = "",
      quote = null, quoteVersion = 0, pending = false, owner = '',
      shippingMethod = "",
      confirmAction = null,
      avatar = "",
      filterTimer;
    const metrics = b => ({sold:b.sold||0,rating:b.rating||0});
    const categories = [], get = id => books.find(b=>b.id===id) || (()=>{const x=R.state.member?.books.find(x=>String(x.book.bookID)===id);if(!x)return;const b=R.mapBook(x.book);b.stock=x.available?b.stock:0;b.visible=x.available;return b;})();
    function sync() {
      const member=R.state.member, me=R.state.me, identity=(R.state.role||'')+':'+(me?.userID||me?.employeeID||''),previous=new Map((identity===owner?cart:[]).map(x=>[x.id,x.selected]));
      if(identity!==owner){voucher='';shippingMethod='';owner=identity;}
      signed=Boolean(me);profile={name:R.fullName(me),email:me?.email||'',phone:me?.numberPhone||'',birthday:'',gender:me?.gender||''};
      categories.splice(0,categories.length,...(R.state.public?.categories||[]).map(x=>x.categoryName));
      cart=(member?.cart||[]).map(x=>({id:String(x.bookID),detailId:x.cartDetailID,qty:x.quantity,selected:previous.get(String(x.bookID))!==false}));
      addresses=(member?.addresses||[]).map(x=>({id:x.addressID,name:x.isDefault?'Địa chỉ mặc định':'Địa chỉ nhận hàng',recipient:x.receiverName,phone:x.receiverPhone,address:[x.detailAddress,x.district,x.province].filter(Boolean).join(', '),default:x.isDefault,raw:x}));
      orders=(member?.orders||[]).map(x=>{const o=R.mapOrder(x,member.orderItems);o.status={Confirmed:'Đã xác nhận',Completed:'Đã giao'}[x.status]||o.status;o.date=x.createAt;return o;});
      if(!(R.state.public?.shipping||[]).some(x=>String(x.shippingMethodID)===shippingMethod))shippingMethod=String(R.state.public?.shipping?.[0]?.shippingMethodID||'');
      quote=null;
    }
    const img = (b, cls = "") =>
      `<img class="${cls}" src="${E(b?.image||'/images/book-placeholder.svg')}" alt="Bìa sách ${E(b?.name||'')}" loading="lazy" width="300" height="400"/>`;
    const btn = (action, label, cls = "", attrs = "") =>
      `<button type="button" class="shop-btn ${cls}" data-shop="${action}" ${attrs}>${label}</button>`;
    const link = (href, label, cls = "") =>
      `<a class="shop-btn ${cls}" href="#${href}">${label}</a>`;
    const opt = (v, label, chosen) =>
      `<option value="${E(v)}" ${String(chosen) === String(v) ? "selected" : ""}>${E(label)}</option>`;
    const options = (values, chosen = "", all = "Tất cả") =>
      opt("", all, chosen) + values.map((v) => opt(v, v, chosen)).join("");
    const field = (label, html, full = false) =>
      `<label class="shop-field ${full ? "shop-full" : ""}"><span>${label}</span>${html}</label>`;
    const input = (name, value = "", extra = "") =>
      `<input name="${name}" value="${E(value)}" ${extra}/>`;
    const badge = (text, cls = "") =>
      `<span class="shop-badge ${cls}">${E(text)}</span>`;
    const crumb = (title) =>
      `<div class="shop-breadcrumb"><a href="#/">Trang chủ</a><span>/</span><span>${E(title)}</span></div>`;
    const top = (title, sub = "") =>
      `${crumb(title)}<div class="shop-page-title"><h1>${E(title)}</h1><p>${E(sub)}</p></div>`;
    const empty = (title, sub) =>
      `<div class="shop-empty">${I("book")}<h2>${title}</h2><p>${sub}</p>${link("/sach", "Khám phá sách", "primary")}</div>`;
    function persist() { /* Chỉ trạng thái lọc/chọn và lịch sử xem ở phía trình duyệt. */ }
    function filterGroup(name, label, values) {
      const chosen = params.getAll(name);
      return `<details open class="shop-filter-group"><summary>${label}</summary>${values.length > 6 ? `<input placeholder="Tìm ${label.toLowerCase()}…" data-filter-search="${name}" aria-label="Tìm ${label.toLowerCase()}"/>` : ""}<div class="shop-filter-options">${!values.length ? "<small>Nguồn chưa cung cấp thông tin.</small>" : ""}${values.map((v) => `<label data-filter-option="${name}"><input type="checkbox" name="${name}" value="${E(v)}" ${chosen.includes(String(v)) ? "checked" : ""}/><span>${E(v)}</span>${name === "category" ? `<small>${books.filter((b) => b.categoryNames?.includes(v)).length}</small>` : ""}</label>`).join("")}</div></details>`;
    }
    function filtered() {
      const q = fold(params.get("q")),
        min = Number(params.get("min") || 0),
        max = Number(params.get("max") || 1000000);
      let rows = books.filter(
        (b) =>
          anyTerm(b.name + " " + b.author + " " + b.publisher, params.get("q")) &&
          b.visible !== false && b.price >= min &&
          b.price <= max &&
          [
            "category",
            "author",
            "publisher",
            "language",
            "year",
            "binding",
          ].every(
            (k) =>
              !params.getAll(k).length ||
              (k === "category" ? b.categoryNames?.some(c=>params.getAll(k).includes(c)) : params.getAll(k).includes(String(b[k]))),
          ),
      );
      const sort = params.get("sort");
      if (sort === "asc") rows.sort((a, b) => a.price - b.price);
      if (sort === "desc") rows.sort((a, b) => b.price - a.price);
      if (sort === "new")
        rows.sort((a, b) => Number(b.category === "Sách mới") - Number(a.category === "Sách mới") || a.id.localeCompare(b.id));
      if (sort === "best")
        rows.sort((a, b) => metrics(b).sold - metrics(a).sold);
      if (sort === "rating")
        rows.sort((a, b) => metrics(b).rating - metrics(a).rating);
      return rows;
    }
    function catalog() {
      const rows = filtered(),
        pagination = pager(rows.length);
      return `${top("Khám phá tủ sách", "Tìm một câu chuyện để đồng cảm. Một ý tưởng để lớn lên.")}<form id="shop-catalog-search" class="shop-catalog-toolbar"><div class="shop-search">${I("search")}${input("q", params.get("q") || "", 'placeholder="Tìm trong tủ sách…" aria-label="Tìm trong danh mục"')}<button type="submit">Tìm kiếm</button></div><select data-shop-change="sort" aria-label="Sắp xếp">${[
        ["", "Liên quan"],
        ["best", "Bán chạy"],
        ["asc", "Giá tăng"],
        ["desc", "Giá giảm"],
        ["new", "Mới nhất"],
        ["rating", "Đánh giá cao"],
      ]
        .map(([v, t]) => opt(v, t, params.get("sort")))
        .join(
          "",
        )}</select><div class="shop-row">${btn("view", I("grid"), view === "grid" ? "primary" : "ghost", 'data-view="grid" aria-label="Hiển thị lưới"')}${btn("view", I("menu"), view === "list" ? "primary" : "ghost", 'data-view="list" aria-label="Hiển thị danh sách"')}</div></form><div class="shop-active-filters">${[
        ...params,
      ]
        .filter(([k]) => !["q", "sort", "categories"].includes(k))
        .map(([k, v]) =>
          btn(
            "remove-filter",
            E(v) + " ×",
            "ghost",
            `data-key="${k}" data-value="${E(v)}" aria-label="Bỏ bộ lọc ${E(v)}"`,
          ),
        )
        .join(
          "",
        )}</div><div class="shop-catalog"><form id="shop-filters" class="shop-filters"><div class="shop-row shop-between"><h3>Bộ lọc sách</h3>${I("filter")}</div>${filterGroup("category", "Danh mục", categories)}<details open class="shop-filter-group"><summary>Khoảng giá</summary><div class="shop-price-range"><input type="range" min="0" max="500000" step="10000" name="min" value="${params.get("min") || 0}" aria-label="Giá từ"/><input type="range" min="0" max="500000" step="10000" name="max" value="${params.get("max") || 500000}" aria-label="Giá đến"/></div><div class="shop-row">${input("min", params.get("min") || 0, 'type="number" min="0" max="500000" aria-label="Giá từ"')}${input("max", params.get("max") || 500000, 'type="number" min="0" max="500000" aria-label="Giá đến"')}</div></details>${filterGroup("author", "Tác giả", [...new Set(books.map((b) => b.author))])}${filterGroup("publisher", "Nhà xuất bản", [...new Set(books.map((b) => b.publisher).filter(Boolean))])}${filterGroup("language", "Ngôn ngữ", ["Tiếng Việt"])}${filterGroup("year", "Năm xuất bản", [...new Set(books.map((b) => b.year).filter(Boolean))])}${filterGroup("binding", "Loại bìa", ["Bìa mềm", "Bìa cứng"])}<div class="shop-row">${btn("reset-filters", "Xóa tất cả", "ghost")}<button class="shop-btn primary" type="submit">Áp dụng</button></div></form><div id="shop-results" aria-live="polite"><p class="shop-result-count"><strong>${rows.length}</strong> cuốn sách dành cho bạn</p>${
        rows.length
          ? `<div class="shop-books ${view === "list" ? "shop-list" : ""}" style="--columns:4">${rows
              .slice((page - 1) * size, page * size)
              .map((b) => card(b))
              .join("")}</div>${pagination}`
          : `${empty("Chưa tìm thấy cuốn sách phù hợp", "Thử bỏ bớt điều kiện hoặc tìm kiếm theo tên tác giả.")}${btn("reset-filters", "Xóa tất cả bộ lọc", "secondary")}`
      }</div></div>`;
    }
    function quantity(id, n, max) {
      return `<div class="shop-quantity">${btn("qty", "−", "ghost", `data-id="${id}" data-delta="-1" aria-label="Giảm số lượng" ${n <= 1 ? "disabled" : ""}`)}<input type="number" min="1" max="${max}" value="${n}" data-qty="${id}" aria-label="Số lượng"/>${btn("qty", "+", "ghost", `data-id="${id}" data-delta="1" aria-label="Tăng số lượng" ${n >= max ? "disabled" : ""}`)}</div>`;
    }
    function product(id) {
      const b = get(id);
      if (!b)
        return empty(
          "Không tìm thấy sách",
          "Mời bạn khám phá các tựa sách khác.",
        );
      let recent = read("recent", []).filter((x) => x !== id);
      recent.unshift(id);
      write("recent", recent.slice(0, 10));
      const facts = [
        ["Nhà xuất bản", b.publisher],
        ["Năm xuất bản", b.year],
        ["Số trang", b.pages],
        ["Loại bìa", b.binding],
        ["ISBN", b.isbn],
        ["Ngôn ngữ", b.language],
      ];
      return `${crumb(b.name)}<section class="shop-product"><div class="shop-gallery">${img(b)}<a href="${E(b.source)}" target="_blank" rel="noopener">Ảnh bìa & thông tin từ Nhã Nam ↗</a></div><div class="shop-product-copy">${badge(b.category)}<h1>${E(b.name)}</h1><p class="shop-sales-note">Đã bán ${metrics(b).sold} · Chưa có đánh giá</p><p>Tác giả: <a href="#/sach?author=${encodeURIComponent(b.author)}">${E(b.author)}</a></p><div class="shop-product-price"><strong>${M(b.price)}</strong>${b.original > b.price ? `<del>${M(b.original)}</del>` : ""}${b.price < b.original ? badge("-" + Math.round((1 - b.price / b.original) * 100) + "%") : ""}</div><div class="shop-facts">${facts.map(([k, v]) => `<div><small>${k}</small><span>${E(v || "Đang cập nhật")}</span></div>`).join("")}</div><p>${badge(b.stock ? "Còn hàng" : "Hết hàng", b.stock ? "success" : "error")} <small>Tồn kho: ${b.stock} cuốn</small></p><div class="shop-row shop-versions"><span>Phiên bản</span>${btn("variant", b.binding, "selected", 'aria-pressed="true"')}</div><div class="shop-row"><span>Số lượng</span>${quantity("product", productQty, b.stock)}</div><div class="shop-purchase">${btn("add-product", "Thêm vào giỏ", "secondary", `data-id="${id}" ${!b.stock ? "disabled" : ""}`)}${btn("buy-product", "Mua ngay", "accent", `data-id="${id}" ${!b.stock ? "disabled" : ""}`)}</div><div class="shop-policies">${[
        ["truck", "Giao hàng tận nơi"],
        ["return", "Đổi trả thuận tiện"],
        ["shield", "Thông tin bảo mật"],
      ]
        .map(([i, t]) => `<span>${I(i)}${t}</span>`)
        .join(
          "",
        )}</div></div></section><section class="shop-card shop-section"><div class="shop-tabs">${[
        ["description", "Mô tả"],
        ["details", "Thông tin chi tiết"],
      ]
        .map(([v, t]) =>
          btn(
            "product-tab",
            t,
            productTab === v ? "active" : "ghost",
            `data-tab="${v}"`,
          ),
        )
        .join(
          "",
        )}</div><div class="shop-description">${productTab === "description" ? `<h2>Về cuốn sách này</h2><p>${E(b.description || "Khám phá " + b.name + " của " + b.author + ". Thông tin giới thiệu chi tiết được cung cấp tại trang sản phẩm của Nhã Nam.")}</p><a href="${E(b.source)}" target="_blank" rel="noopener">Đọc giới thiệu đầy đủ tại Nhã Nam ↗</a>` : `<div class="shop-facts">${facts.map(([k, v]) => `<div><small>${k}</small><span>${E(v || "Đang cập nhật")}</span></div>`).join("")}</div>`}</div></section>${shelf(
        "Sách cùng tác giả",
        "Tiếp tục khám phá một giọng văn bạn yêu thích.",
        books.filter((x) => x.author === b.author && x.id !== id),
        6,
        true,
      )}${shelf("Sách cùng danh mục", "Một vài gợi ý cho hành trình đọc tiếp theo.", books.filter((x) => x.category === b.category && x.id !== id).slice(0, 5))}${shelf("Đã xem gần đây", "Những cuốn sách bạn vừa ghé qua.", recent.map(get).filter(Boolean).slice(0, 5))}`;
    }
    const vouchers = [];
    const directPurchase = () => route==='/thanh-toan' && params.has('bookId');
    function selected() {
      if(!directPurchase())return cart.filter(x=>x.selected!==false&&get(x.id)?.stock>0);
      const id=params.get('bookId'),qty=Number(params.get('quantity')||1),book=get(id);
      return book && book.visible!==false && Number.isSafeInteger(qty) && qty>0 && qty<=book.stock ? [{id,qty}] : [];
    }
    function totals() { return quote; }
    function totalsHTML(t) {
      if(!t)return '<div class="skeleton" role="status">Đang tính tổng tiền…</div>';
      return `<div class="shop-totals"><div><span>Tạm tính</span><span>${M(t.subtotal)}</span></div><div><span>Giảm giá voucher</span><span>−${M(t.discount)}</span></div><div><span>Phí vận chuyển (ước tính)</span><span>${t.shipping ? M(t.shipping) : "Miễn phí"}</span></div><div class="shop-total"><strong>Tổng cộng</strong><strong>${M(t.total)}</strong></div></div>`;
    }
    function voucherHTML() {
      const t = totals() || {subtotal:0,discount:0},
        chosen = vouchers.find((x) => x.code === voucher);
      return `<div class="shop-vouchers"><h3>Mã giảm giá</h3><div class="shop-row"><input id="shop-voucher-code" aria-label="Mã giảm giá" placeholder="Nhập mã ưu đãi" value="${E(voucher)}"/>${btn("apply-voucher", "Áp dụng", "secondary")}</div>${chosen ? `<div class="shop-voucher-applied">Đang áp dụng: <strong>${chosen.code}</strong> — Giảm ${M(t.discount)}${btn("clear-voucher", "Bỏ chọn", "ghost")}</div>` : ""}<div class="shop-voucher-list">${vouchers.slice(0,3)
        .map((v) => {
          const reason =
            t.subtotal < v.min
              ? "Đơn hàng chưa đạt " + M(v.min)
              : new Date(v.endsAt) < new Date()
                ? "Mã đã hết hạn"
                : "";
          return `<div class="shop-voucher ${reason ? "disabled" : ""}" title="${E(reason)}"><strong>${v.percent ? v.percent + "%" : M(v.amount)}<small>Đơn từ ${M(v.min)}</small></strong><div><span>${v.code}</span><small>HSD ${E(v.expiry)}</small><label class="shop-voucher-choice"><input type="radio" name="shopVoucher" value="${E(v.code)}" data-shop-change="voucher" ${voucher===v.code?"checked":""} ${reason?"disabled":""} aria-label="${E("Chọn mã " + v.code + (reason?": "+reason:""))}"/><span>Chọn mã</span></label></div></div>`;
        })
        .join(
          "",
        )}</div><small>Chỉ áp dụng một ưu đãi cấp đơn. Giá và điều kiện được kiểm tra lại khi đặt hàng.</small></div>`;
    }
    function cartPage() {
      return `${top("Giỏ hàng của bạn", cart.length + " tựa sách đang chờ cùng bạn về nhà.")}${
        !cart.length
          ? empty(
              "Giỏ hàng còn trống",
              "Chọn một cuốn sách để bắt đầu hành trình mới.",
            )
          : `<div class="shop-cart-grid"><section class="shop-card shop-cart-items"><div class="shop-row shop-between shop-cart-head"><label><input type="checkbox" data-shop-change="select-all" ${selected().length === cart.filter((x) => get(x.id).stock).length ? "checked" : ""}/> Chọn tất cả (${cart.length})</label>${btn("remove-selected", "Xóa đã chọn", "ghost danger")}</div>${cart
              .map((x) => {
                const b = get(x.id);
                return `<article class="shop-cart-row"><input type="checkbox" data-shop-change="select" data-id="${b.id}" ${x.selected !== false && b.stock ? "checked" : ""} ${!b.stock ? "disabled" : ""} aria-label="Chọn ${E(b.name)}"/><a href="#/sach/${b.id}">${img(b)}</a><div><a href="#/sach/${b.id}"><h3>${E(b.name)}</h3></a><p>${E(b.author)}</p><small>${E(b.binding)}</small><div>${badge(!b.stock ? "Hết hàng" : b.stock <= 5 ? "Sắp hết" : "Còn hàng", b.stock ? "success" : "error")}</div></div><div><strong data-shop-unit-price="${b.id}">${M(b.price)}</strong>${quantity(b.id, x.qty, b.stock)}</div>${btn("remove", I("trash"), "ghost danger", `data-id="${b.id}" title="Xóa sách" aria-label="Xóa ${E(b.name)}"`)}</article>`;
              })
              .join(
                "",
              )}</section><aside class="shop-card shop-summary"><h2>Tóm tắt đơn hàng</h2><div id="shop-live-totals">${totalsHTML(totals())}</div>${voucherHTML()}${selected().length ? link("/thanh-toan", "Tiến hành thanh toán", "accent shop-wide") : btn("none", "Chọn sách để thanh toán", "accent shop-wide", "disabled")}${field("Ghi chú giao hàng", '<textarea id="shop-cart-note" rows="2" disabled placeholder="Chưa hỗ trợ lưu ghi chú">' + E("") + "</textarea>")}<small>Chưa phát sinh thanh toán ở bước này.</small></aside></div>`
      }`;
    }
    function card(b, tag = "") {
      return `<article class="shop-book"><a class="shop-cover" href="#/sach/${b.id}">${img(b)}${badge(tag || (b.price < b.original ? "-" + Math.round((1 - b.price / b.original) * 100) + "%" : "Tuyển chọn"))}</a><div class="shop-book-copy"><a href="#/sach/${b.id}"><h3>${E(b.name)}</h3></a><p>${E(b.author)}</p><div class="shop-prices"><strong>${M(b.price)}</strong>${b.original > b.price ? `<del>${M(b.original)}</del>` : ""}</div><div class="shop-book-actions">${btn("add", I("plus"), "ghost shop-quick", `data-id="${b.id}" title="Thêm vào giỏ" aria-label="Thêm ${E(b.name)} vào giỏ" ${!b.stock ? "disabled" : ""}`)}${btn("buy", b.stock ? "Mua ngay" : "Hết hàng", "primary", `data-id="${b.id}" ${!b.stock ? "disabled" : ""}`)}</div></div></article>`;
    }
    function shelf(title, sub, rows, columns = 5, carousel = false, tag = "") {
      if (!rows.length) return "";
      return `<section class="shop-section"><div class="shop-section-title"><div><h2>${title}</h2><p>${sub}</p></div><div class="shop-row">${carousel ? btn("scroll", "‹", "ghost", 'data-delta="-1" aria-label="Xem trước"') + btn("scroll", "›", "ghost", 'data-delta="1" aria-label="Xem tiếp"') : ""}<a href="#/sach">Xem tất cả ↗</a></div></div><div class="shop-books ${carousel ? "shop-carousel" : ""}" style="--columns:${columns}">${rows.map((b) => card(b, tag)).join("")}</div></section>`;
    }
    function pager(total) {
      const max = Math.max(1, Math.ceil(total / size));
      page = Math.max(1, Math.min(page, max));
      return `<div class="shop-pagination"><span>${total ? (page - 1) * size + 1 : 0}–${Math.min(page * size, total)} / ${total} kết quả</span><div class="shop-row"><label>Số mục/trang <select data-shop-change="size">${[20, 40, 60].map((n) => opt(n, n, size)).join("")}</select></label>${btn("page", "‹", "ghost", `data-page="${page - 1}" ${page === 1 ? "disabled" : ""} aria-label="Trang trước"`)}${Array.from(
        { length: max },
        (_, i) => i + 1,
      )
        .filter(
          (n) => max < 8 || n === 1 || n === max || Math.abs(n - page) < 2,
        )
        .map((n) =>
          btn(
            "page",
            n,
            n === page ? "primary" : "ghost",
            `data-page="${n}" ${n === page ? 'aria-current="page"' : ""}`,
          ),
        )
        .join(
          "",
        )}${btn("page", "›", "ghost", `data-page="${page + 1}" ${page === max ? "disabled" : ""} aria-label="Trang sau"`)}</div></div>`;
    }
    function home() {
      return `${crumb("Hiệu sách của những điều hay")}<section class="shop-hero"><div><span class="shop-eyebrow">MỘT TRANG SÁCH. MUÔN ĐIỀU HAY.</span><h1>Khám phá thế giới<br/>qua từng trang sách</h1><p>Những câu chuyện để đồng cảm, những ý tưởng để lớn lên.<br/>Tìm cuốn sách dành cho bạn, ngay tại Bloom.</p><div class="shop-row">${link("/sach", "Mua ngay " + I("arrow"), "primary")}${link("/sach?categories=all", "Xem danh mục", "ghost")}</div><div class="shop-hero-note">${I("book")} Được chọn lọc cho những người yêu đọc</div></div><div class="shop-hero-art">${books
        .slice(0, 3)
        .map((b) => `<a href="#/sach/${b.id}">${img(b)}</a>`)
        .join(
          "",
        )}<span>ĐỌC MỘT CHÚT · HIỂU THÊM NHIỀU</span></div></section><section class="shop-section"><div class="shop-section-title"><div><h2>Bạn muốn đọc gì hôm nay?</h2><p>Mỗi sở thích, một tủ sách riêng.</p></div></div><div class="shop-category-tiles">${categories.map((c, i) => `<a href="#/sach?category=${encodeURIComponent(c)}">${I(["book", "chart", "leaf", "spark", "book", "receipt", "grid", "plus"][i])}<span>${c}</span></a>`).join("")}</div></section><section class="shop-section shop-sale"><div class="shop-section-title"><div><span class="shop-eyebrow">THÊM SÁCH HAY, THÊM NIỀM VUI</span><h2>Ưu đãi trong ngày</h2><p>Ưu đãi đang áp dụng tại Bloom</p></div><div class="shop-row"><span>Kết thúc sau</span><strong id="shop-countdown" class="shop-countdown">--:--:--</strong>${btn("scroll", "‹", "ghost", 'data-delta="-1" aria-label="Sách trước"')}${btn("scroll", "›", "ghost", 'data-delta="1" aria-label="Sách tiếp"')}</div></div><div class="shop-books shop-carousel" style="--columns:6">${books
        .slice(0, 8)
        .map((b) => card(b))
        .join(
          "",
        )}</div></section>${shelf("Được bạn đọc yêu thích", "Những cuốn sách được bạn đọc lựa chọn.", [...books].sort((a,b)=>metrics(b).sold-metrics(a).sold).slice(0, 5))}${shelf("Mới trên kệ sách", "Một câu chuyện mới đang chờ bạn mở trang.", [...books].sort((a,b)=>b.year-a.year||Number(b.id)-Number(a.id)).slice(0, 5), 5, false, "Mới")}<section class="shop-section"><div class="shop-section-title"><div><h2>Gom một tủ sách nhỏ</h2><p>Khám phá tuyển chọn theo chủ đề.</p></div></div><div class="shop-combos">${[
        ["Văn học", "Những câu chuyện ở lại"],
        ["Kỹ năng", "Mỗi ngày, tốt hơn một chút"],
        ["Thiếu nhi", "Cùng con lớn lên"],
      ]
        .map(
          ([c, t], i) =>
            `<a href="#/sach?category=${encodeURIComponent(c)}"><div><small>TỦ SÁCH ${i + 1}</small><h3>${t}</h3><span>Khám phá tuyển chọn →</span></div>${img(books.find((b) => b.category === c) || books[i])}</a>`,
        )
        .join(
          "",
        )}</div></section><section class="shop-story shop-section"><figure class="shop-library"><img src="/images/store/library.jpg" alt="Không gian thư viện với những kệ sách lớn" loading="lazy" width="1000" height="667"/><figcaption>Không gian của những trang sách · Ảnh: Unsplash</figcaption></figure><div><span class="shop-eyebrow">MỘT CHÚT VỀ BLOOM</span><h2>Một góc nhỏ.<br/>Cho những thế giới lớn.</h2><p>Chúng tôi tin rằng luôn có một cuốn sách dành cho bạn. Một cuốn sách khiến bạn dừng lại, mỉm cười, hay nhìn cuộc sống bằng một góc nhìn mới.</p><p>Hãy dành cho mình một khoảng lặng. Chọn một trang sách. Và để câu chuyện bắt đầu.</p>${link("/sach", "Tìm cuốn sách của bạn " + I("arrow"), "secondary")}</div></section><section class="shop-section"><div class="shop-section-title"><div><h2>Đồng hành cùng bạn đọc</h2><p>Dành một khoảng lặng cho những trang sách.</p></div><div class="shop-row">${btn("scroll", "‹", "ghost", 'data-delta="-1" aria-label="Phản hồi trước"')}${btn("scroll", "›", "ghost", 'data-delta="1" aria-label="Phản hồi tiếp"')}</div></div><div class="shop-testimonials shop-carousel">${[
        ['Chọn một trang hay','Khám phá tủ sách theo tác giả, chủ đề và sở thích.'],
        ['Giữ một thói quen đọc','Thêm sách vào giỏ và trở lại khi bạn sẵn sàng.'],
        ['Theo dõi từng hành trình','Xem trạng thái và lịch sử đơn hàng trong tài khoản.'],
      ]
        .map(
          ([n, t]) =>
            `<article class="shop-card"><span class="shop-stars">${I("book")}</span><p>${t}</p><strong>${n}</strong><small>Bloom Book Shop</small></article>`,
        )
        .join(
          "",
        )}</div></section><section class="shop-section"><div class="shop-section-title"><div><h2>Chuyện bên trang sách</h2><p>Điểm tin và những gợi ý đọc từ Nhã Nam.</p></div></div><div class="shop-blog">${[
        [
          "sach-ban-chay",
          "Những tựa sách đang được yêu thích",
          "Khám phá danh sách sách bán chạy tại Nhã Nam.",
        ],
        [
          "sach-moi-xuat-ban",
          "Một lời hẹn với những trang mới",
          "Ghé thăm các tựa sách vừa xuất bản.",
        ],
        [
          "ra-mat-boxset-bia-cung-cay-cam-ngot-cua-toi-va-suoi-am-mat-troi",
          "Trở lại thế giới của Zezé",
          "Khám phá bộ sách Cây cam ngọt của tôi và Sưởi ấm mặt trời.",
        ],
      ]
        .map(
          ([s, t, d], i) =>
            `<a class="shop-card" href="https://nhanam.vn/${s}" target="_blank" rel="noopener"><div class="shop-blog-art">${img(books[i + 1])}</div><small>GÓC ĐỌC · NHÃ NAM</small><h3>${t}</h3><p>${d}</p><span>Đọc tiếp ↗</span></a>`,
        )
        .join("")}</div></section>`;
    }
    function menus() {
      const menu = $("#shop-user-menu");
      if (menu)
        menu.innerHTML = ["Admin","SuperAdmin"].includes(R.state.role) ? `<strong>${E(profile.name)}</strong><a href="#/admin/tong-quan">Trang quản trị</a>${btn("logout","Đăng xuất","ghost")}` : signed
          ? `<strong>${E(profile.name)}</strong><small>${E(profile.email)}</small><a href="#/tai-khoan">Thông tin người dùng</a><a href="#/tai-khoan?tab=orders">Đơn hàng của tôi</a>${btn("logout", "Đăng xuất", "ghost")}`
          : `<strong>Chào bạn đến với Bloom</strong><p>Tủ sách của bạn đang chờ.</p>${link("/tai-khoan?tab=login", "Đăng nhập", "primary")}${link("/tai-khoan?tab=register", "Đăng ký", "ghost")}`;
      const cats = $("#shop-category-menu");
      if (cats)
        cats.innerHTML = categories
          .map(
            (c) =>
              `<a href="#/sach?category=${encodeURIComponent(c)}">${E(c)}</a>`,
          )
          .join("");
      const count = $("#cart-count");
      if (count) count.textContent = cart.reduce((s, x) => s + x.qty, 0);
    }
    function render(r = route, p = params) {
      const filterScroll = document.querySelector('.shop-filters')?.scrollTop || 0;
      if (r !== route) {
        page = 1;
        productQty = 1;
        productTab = "description";
      }
      route = r;
      params = p;
      document.body.classList.add("shop-desktop");
      vouchers.splice(0,vouchers.length,...(R.state.public?.offers||[]).filter(x=>x.bill||x.voucher).map(x=>{const offer=R.mapOffer(x);return {...offer,expiry:R.day(x.promotion.finishDate),endsAt:x.promotion.finishDate};}));
      const html =
        route === "/"
          ? home()
          : route === "/sach"
            ? catalog()
            : route.startsWith("/sach/")
              ? product(route.split("/")[2])
              : route === "/gio-hang"
                ? cartPage()
                : route === "/thanh-toan"
                  ? checkout()
                  : route === "/xac-nhan-don-hang" ||
                      route.startsWith("/don-hang/")
                    ? confirmation()
                    : route === "/tai-khoan"
                      ? account()
                      : route === "/ho-tro"
                        ? support()
                        : empty(
                            "Trang này chưa có trên kệ",
                            "Mời bạn trở lại tủ sách.",
                          );
      $("#main-content").innerHTML =
        `<div class="shop-container shop-main">${html}</div>`;
      document
        .querySelectorAll(".shop-user,.shop-categories")
        .forEach((x) => x.removeAttribute("open"));
      if (document.querySelector('.shop-filters')) document.querySelector('.shop-filters').scrollTop = filterScroll;
      menus();
      vouchers.splice(0,vouchers.length,...(R.state.public?.offers||[]).filter(x=>x.bill||x.voucher).map(x=>{const offer=R.mapOffer(x);return {...offer,expiry:R.day(x.promotion.finishDate),endsAt:x.promotion.finishDate};}));
      if (['/gio-hang','/thanh-toan'].includes(route)) refreshSummary().catch(error=>toast(error.message));
      persist();
      document.title =
        route === "/"
          ? "Bloom — Mở trang sách, mở thế giới"
          : route === "/sach"
            ? "Khám phá tủ sách"
            : "Bloom Book Shop";
      updateCountdown();
    }
    function redraw() {
      render();
    }
    function confirm(title, description, fn) {
      confirmAction = fn;
      modal(
        title,
        `<div class="shop-confirm-dialog"><p>${E(description)}</p><div class="shop-row">${btn("dismiss", "Hủy", "ghost")}${btn("confirm", "Xác nhận", "primary")}</div></div>`,
      );
    }
    function addressForm(index) {
      const a=addresses[index]||{}, raw=a.raw||{};
      modal(index===undefined?'Thêm địa chỉ':'Sửa địa chỉ',`<form id="shop-address" data-index="${index??''}" class="shop-form-grid">${field('Tên gợi nhớ',input('name',a.name||'Địa chỉ nhận hàng','disabled'))}${field('Người nhận',input('recipient',a.recipient||profile.name,'required'))}${field('Số điện thoại',input('phone',a.phone,'required pattern="0[0-9]{9,10}"'))}${field('Tỉnh / Thành phố',input('province',raw.province||'','required'))}${field('Quận / Huyện (nếu có)',input('district',raw.district||''))}${field('Địa chỉ chi tiết',`<textarea name="address" required>${E(raw.detailAddress||'')}</textarea>`,true)}<div class="shop-row shop-full">${btn('dismiss','Hủy','ghost')}<button class="shop-btn primary">Lưu địa chỉ</button></div></form>`);
    }
    async function applyVoucher(code) {
      const v=vouchers.find(x=>x.code===code);if(!v){toast('Không tìm thấy ưu đãi đang hiệu lực.');return;}
      const previous=voucher;voucher=code;try{await refreshSummary();toast('Đã áp dụng ưu đãi '+code+'.');}catch(error){voucher=previous;await refreshSummary();throw error;}
    }
    async function refreshSummary() {
      const version=++quoteVersion, button=$('.shop-order-button');if(button)button.disabled=true;
      quote=null;const target=$('#shop-live-totals');if(target)target.innerHTML=totalsHTML(null);
      let result={subtotal:0,discount:0,shipping:0,total:0};
      if(selected().length){const offer=vouchers.find(x=>x.code===voucher);result=await R.request(directPurchase()?'/orders/direct/quote':'/cart/quote','POST',{shippingMethodId:Number(shippingMethod),promotionId:offer?Number(offer.id):null,...(directPurchase()?{bookId:Number(selected()[0].id),quantity:selected()[0].qty}:{cartDetailIds:selected().map(x=>x.detailId)})});}
      if(version!==quoteVersion)return;
      quote=result;for(const item of result.items||[]){const book=get(String(item.bookId));if(book)book.price=item.unitPrice;document.querySelectorAll('[data-shop-unit-price]').forEach(el=>{if(el.dataset.shopUnitPrice===String(item.bookId))el.textContent=M(item.unitPrice);});document.querySelectorAll('[data-shop-line-total]').forEach(el=>{if(el.dataset.shopLineTotal===String(item.bookId))el.textContent=M(item.unitPrice*item.quantity);});}if(target?.isConnected)target.innerHTML=totalsHTML(quote);
      const old=$('.shop-vouchers');if(old)old.outerHTML=voucherHTML();if(button?.isConnected)button.disabled=!selected().length;
    }
    function updateCountdown() {
      const el = $("#shop-countdown");
      if (!el) return;
      const dates=(R.state.public?.offers||[]).map(x=>new Date(x.promotion.finishDate)).filter(d=>d>new Date());
      if(!dates.length){el.textContent="Theo dõi ưu đãi mới";return;}
      const end = new Date(Math.min(...dates));
      const n = Math.max(0, Math.floor((end - Date.now()) / 1000));
      el.textContent = [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
        .map((x) => String(x).padStart(2, "0"))
        .join(":");
    }
    setInterval(updateCountdown, 1000);
    function perform(fn) {
      if(pending)return;
      pending=true;const buttons=[...document.querySelectorAll('.modal button[type=submit],#shop-auth button[type=submit],.shop-order-button')];buttons.forEach(b=>b.disabled=true);
      Promise.resolve().then(fn).catch(error=>{toast(error.message||'Chưa hoàn tất thao tác.');if(error.status===401)location.hash='/tai-khoan?tab=login&next='+encodeURIComponent(route+(params.toString()?'?'+params:''));}).finally(()=>{pending=false;buttons.forEach(b=>{if(b.isConnected)b.disabled=b.classList.contains('shop-order-button')&&!quote;});});
    }
    async function reload(message) {await R.refresh();sync();redraw();if(message)toast(message);}
    function remoteClick(action,el) {
      const id=el.dataset.id,index=Number(el.dataset.index),line=cart.find(x=>x.id===id);
      const removeLines=async lines=>{let done=0;try{for(const item of lines){await R.request('/cart/'+item.detailId,'DELETE');done++;}}finally{await reload(done?'Đã xóa '+done+' sản phẩm khỏi giỏ.':undefined);}};
      switch(action){
        case 'logout':confirm('Đăng xuất?','Bạn muốn kết thúc phiên đăng nhập hiện tại?',()=>perform(async()=>{await R.logout();sync();location.hash='/';redraw();toast('Đã đăng xuất.');}));break;
        case 'buy':case 'buy-product':{
          const destination='/thanh-toan?'+new URLSearchParams({bookId:id,quantity:action==='buy-product'?productQty:1});
          location.hash=R.state.role==='Customer'?destination:'/tai-khoan?tab=login&next='+encodeURIComponent(destination);break;
        }
        case 'add':case 'add-product':
          if(R.state.role!=='Customer'){location.hash='/tai-khoan?tab=login&next='+encodeURIComponent(route);break;}
          perform(async()=>{await R.request('/cart','POST',{bookId:Number(id),quantity:action==='add-product'?productQty:1});await reload('Đã thêm sách vào giỏ hàng.');});break;
        case 'qty':{
          const q=id==='product'?productQty:line?.qty||1,max=id==='product'?get(route.split('/')[2]).stock:get(id).stock,n=Math.max(1,Math.min(max,q+Number(el.dataset.delta)));
          if(id==='product'){productQty=n;el.closest('.shop-quantity').outerHTML=quantity(id,n,max);}else perform(async()=>{await R.request('/cart/'+line.detailId,'PUT',{quantity:n});await reload();});break;
        }
        case 'remove':confirm('Xóa sách khỏi giỏ?','Cuốn sách này sẽ được bỏ khỏi giỏ hàng.',()=>perform(()=>removeLines([line])));break;
        case 'remove-selected':if(selected().length)confirm('Xóa sách đã chọn?','Bỏ các sản phẩm đang chọn khỏi giỏ hàng?',()=>perform(()=>removeLines(selected())));break;
        case 'choose-voucher':perform(()=>applyVoucher(el.dataset.code));break;
        case 'apply-voucher':perform(()=>applyVoucher($('#shop-voucher-code').value.trim().toUpperCase()));break;
        case 'clear-voucher':perform(async()=>{voucher='';await refreshSummary();});break;
        case 'cancel-order':if(!orders.some(o=>o.id===id&&o.status==='Chờ xác nhận')){toast('Chỉ có thể hủy đơn đang chờ xác nhận.');break;}confirm('Hủy đơn hàng?','Bạn muốn hủy đơn hàng '+id+'?',()=>perform(async()=>{await R.request('/orders/'+id+'/cancel','POST');await reload('Đã hủy đơn hàng.');}));break;
        case 'receive-order':confirm('Bạn đã nhận đủ sách?','Xác nhận nhận đơn hàng '+id+'?',()=>perform(async()=>{await R.request('/orders/'+id+'/receive','POST');await reload('Đã xác nhận nhận hàng.');}));break;
        case 'reorder':perform(async()=>{const errors=[];for(const item of orders.find(o=>o.id===id).items){try{await R.request('/cart','POST',{bookId:Number(item.id),quantity:item.qty});}catch(error){errors.push((get(item.id)?.name||item.id)+': '+error.message);}}await reload();location.hash='/gio-hang';if(errors.length)toast('Một số sách chưa thể thêm: '+errors.join('; '));else toast('Đã thêm các sách vào giỏ.');});break;
        case 'address-delete':confirm('Xóa địa chỉ?','Địa chỉ sẽ được xóa khỏi sổ địa chỉ của bạn.',()=>perform(async()=>{await R.request('/account/addresses/'+addresses[index].id,'DELETE');await reload('Đã xóa địa chỉ.');}));break;
        case 'address-default':perform(async()=>{await R.request('/account/addresses/'+addresses[index].id,'PUT',{...addresses[index].raw,isDefault:true});await reload('Đã đặt địa chỉ mặc định.');});break;
        default:return false;
      }
      return true;
    }
    async function remoteSubmit(form,v) {
      switch(form.id){
        case 'shop-auth':{
          if(v.confirm&&v.confirm!==v.password)throw new Error('Mật khẩu xác nhận chưa khớp.');
          if(form.dataset.register==='true')await R.request('/account/register','POST',{userName:v.userName,...R.names(v.name),numberPhone:v.phone,email:v.email||'',gender:'',password:v.password});
          const result=await R.login(v.userName,v.password,false);
          form.reset();
          if(result.role!=='Customer')throw new Error('Vui lòng sử dụng tài khoản mua sách.');
          location.hash='/';
          toast('Đăng nhập thành công.');break;
        }
        case 'shop-profile':await R.request('/account/me','PUT',{...R.state.me,...R.names(v.name),numberPhone:v.phone,email:v.email,gender:v.gender});await reload('Đã lưu hồ sơ.');break;
        case 'shop-password':if(v.password!==v.confirm)throw new Error('Mật khẩu xác nhận chưa khớp.');await R.request('/account/password','POST',{current:v.current,next:v.password});form.reset();toast('Đã đổi mật khẩu.');break;
        case 'shop-address':{
          const old=addresses[Number(form.dataset.index)],existing=form.dataset.index!=='';
          await R.request('/account/addresses'+(existing?'/'+old.id:''),existing?'PUT':'POST',{...(existing?old.raw:{}),receiverName:v.recipient,receiverPhone:v.phone,detailAddress:v.address,province:v.province,district:v.district||'',isDefault:existing?old.default:!addresses.length});
          closeModal();await reload('Đã lưu địa chỉ.');break;
        }
        case 'shop-checkout':{
          if(!selected().length)throw new Error('Chọn ít nhất một sản phẩm.');
          const address={receiverName:v.name,receiverPhone:v.phone,detailAddress:[v.address,v.ward].filter(Boolean).join(', '),province:v.city,district:v.district||'',isDefault:!addresses.length};
          const old=addresses.find(a=>['receiverName','receiverPhone','detailAddress','province','district'].every(k=>a.raw[k]===address[k]));
          const addressId=old?.id||(await R.request('/account/addresses','POST',address)).id;
          const offer=vouchers.find(x=>x.code===voucher);
          const result=await R.request(directPurchase()?'/orders/direct/checkout':'/cart/checkout','POST',{addressId,paymentId:Number(v.payment),shippingMethodId:Number(v.delivery),...(directPurchase()?{bookId:Number(selected()[0].id),quantity:selected()[0].qty,promotionId:offer?Number(offer.id):null}:{promotionIds:offer?[Number(offer.id)]:[],cartDetailIds:selected().map(x=>x.detailId)})});
          voucher='';quote=null;location.hash='/xac-nhan-don-hang?id='+result.id;break;
        }
      }
    }
    function onClick(e) {
      if (!document.body.classList.contains("shop-desktop")) return false;
      const el = e.target.closest("[data-shop]");
      if (!el) {
        if (!e.target.closest(".shop-user"))
          $(".shop-user")?.removeAttribute("open");
        if (!e.target.closest(".shop-categories"))
          $(".shop-categories")?.removeAttribute("open");
        return false;
      }
      e.preventDefault();
      const a = el.dataset.shop,
        id = el.dataset.id,
        index = Number(el.dataset.index);
      if (remoteClick(a, el)) return true;
      switch (a) {
        case "notifications":
          modal(
            "Thông báo",
            `<div class="shop-empty shop-notifications">${I("book")}<h3>Bạn đã bắt kịp mọi tin mới</h3><p>Theo dõi đơn hàng tại lịch sử đơn hàng.</p>${link("/tai-khoan?tab=orders", "Xem đơn hàng", "primary")}</div>`,
          );
          break;
        case "confirm": {
          const fn = confirmAction;
          confirmAction = null;
          closeModal();
          fn?.();
          break;
        }
        case "dismiss":
          closeModal();
          break;
        case "page":
          page = Number(el.dataset.page);
          redraw();
          break;
        case "view":
          view = el.dataset.view;
          redraw();
          break;
        case "reset-filters":
          params = new URLSearchParams();
          page = 1;
          location.hash = "/sach";
          redraw();
          break;
        case "remove-filter": {
          const key = el.dataset.key,
            values = params.getAll(key).filter((x) => x !== el.dataset.value);
          params.delete(key);
          values.forEach((x) => params.append(key, x));
          page = 1;
          redraw();
          break;
        }
        case "product-tab":
          productTab = el.dataset.tab;
          redraw();
          break;
        case "variant":
          toast(
            "Bạn đang chọn phiên bản " + get(route.split("/")[2]).binding + ".",
          );
          break;
        case "scroll":
          el.closest("section")
            ?.querySelector(".shop-carousel")
            ?.scrollBy({
              left: Number(el.dataset.delta) * 800,
              behavior: "smooth",
            });
          break;
        case "order-status":
          params.set("status", el.dataset.status);
          page = 1;
          redraw();
          break;
        case "copy":
          navigator.clipboard
            ?.writeText(id)
            .then(() => toast("Đã sao chép mã đơn."))
            .catch(() => toast("Mã đơn: " + id));
          break;
        case "address-add":
          addressForm();
          break;
        case "address-edit":
          addressForm(index);
          break;
        case "profile-cancel":
          redraw();
          break;
      }
      return true;
    }
    function applyFilters() {
      const form = $("#shop-filters");
      if (!form) return;
      const next = new URLSearchParams();
      for (const key of ["q", "sort"])
        if (params.get(key)) next.set(key, params.get(key));
      new FormData(form).forEach((v, k) => {
        if (k === "min" || k === "max") next.set(k, v);
        else next.append(k, v);
      });
      const min = Number(next.get("min")),
        max = Number(next.get("max"));
      if (min > max) {
        next.set("min", max);
        next.set("max", min);
      }
      params = next;
      page = 1;
      const results = $("#shop-results");
      if (results)
        results.innerHTML =
          '<div class="shop-books" style="--columns:4">' +
          Array.from(
            { length: 8 },
            () => '<div class="shop-skeleton"></div>',
          ).join("") +
          "</div>";
      clearTimeout(filterTimer);
      filterTimer = setTimeout(redraw, 180);
    }
    function onChange(e) {
      const el = e.target;
      if (!document.body.classList.contains("shop-desktop")) return false;
      if (el.closest("#shop-filters")) {
        if (el.name === "min" || el.name === "max")
          el.closest("#shop-filters")
            .querySelectorAll(`[name="${el.name}"]`)
            .forEach((x) => (x.value = el.value));
        applyFilters();
        return true;
      }
      if(el.dataset.shopChange==='voucher') {
        if(pending){document.querySelectorAll('[data-shop-change="voucher"]').forEach(r=>r.checked=r.value===voucher);return true;}
        perform(()=>applyVoucher(el.value));return true;
      }
      if (el.dataset.shopChange) {
        switch (el.dataset.shopChange) {
          case "size":
            size = Number(el.value);
            page = 1;
            redraw();
            break;
          case "sort":
            params.set("sort", el.value);
            page = 1;
            redraw();
            break;
          case "select":
            cart.find((x) => x.id === el.dataset.id).selected = el.checked;
            redraw();
            break;
          case "select-all":
            cart.forEach(
              (x) => (x.selected = el.checked && get(x.id).stock > 0),
            );
            redraw();
            break;
        }
        return true;
      }
      if (el.dataset.qty) {
        const n = Math.max(
          1,
          Math.min(Number(el.max), Math.floor(Number(el.value) || 1)),
        );
        if (el.dataset.qty === "product") {
          productQty = n;
          el.closest(".shop-quantity").outerHTML = quantity(
            "product",
            n,
            Number(el.max),
          );
        } else {
          perform(async()=>{await R.request("/cart/"+cart.find(x=>x.id===el.dataset.qty).detailId,"PUT",{quantity:n});await reload();});
        }
        return true;
      }
      if (el.dataset.location) {
        const form = el.form;
        if (el.name === "city") {
          form.elements.district.innerHTML = options(
            Object.keys(locations[el.value] || {}),
            "",
            "Chọn quận / huyện",
          );
          form.elements.district.disabled = !el.value;
          form.elements.ward.innerHTML = opt("", "Chọn phường / xã", "");
          form.elements.ward.disabled = true;
        } else {
          form.elements.ward.innerHTML = options(
            locations[form.elements.city.value]?.[el.value] || [],
            "",
            "Chọn phường / xã",
          );
          form.elements.ward.disabled = !el.value;
        }
        return true;
      }
      if (el.name === "delivery") {
        shippingMethod = el.value;
        refreshSummary().catch(error=>toast(error.message));
        return true;
      }
      if (el.id === "shop-avatar-file") return true;
      return false;
    }
    function onInput(e) {
      const el = e.target;
      if (!document.body.classList.contains("shop-desktop")) return false;
      if (el.dataset.filterSearch) {
        const q = fold(el.value);
        document
          .querySelectorAll(`[data-filter-option="${el.dataset.filterSearch}"]`)
          .forEach((x) => (x.hidden = !fold(x.textContent).includes(q)));
        return true;
      }
      if (el.id === "shop-cart-note") {
        // Ghi chú chưa có trường lưu trong schema; input tương ứng chỉ đọc.
        return true;
      }
      if (el.hasAttribute("data-strength")) {
        const p = el.value,
          score = [
            p.length >= 8,
            /[a-z]/.test(p) && /[A-Z]/.test(p),
            /[0-9]/.test(p),
            /[^a-zA-Z0-9]/.test(p),
          ].filter(Boolean).length;
        $("#shop-strength-bar").style.width = score * 25 + "%";
        $("#shop-strength-bar").style.background =
          score >= 3 ? "#6b8e6b" : "#c9a227";
        $("#shop-strength-text").textContent = [
          "Chưa nhập mật khẩu",
          "Yếu",
          "Trung bình",
          "Khá mạnh",
          "Mạnh",
        ][score];
        return true;
      }
      return false;
    }
    function onSubmit(e) {
      const form = e.target;
      if (!form.id?.startsWith("shop-")) return false;
      e.preventDefault();
      if (!form.reportValidity()) return true;
      const v = Object.fromEntries(new FormData(form));
      if (['shop-auth','shop-profile','shop-password','shop-address','shop-checkout'].includes(form.id)) {perform(()=>remoteSubmit(form,v));return true;}
      switch (form.id) {
        case "shop-search":
          location.hash = "/sach?q=" + encodeURIComponent(v.q.trim());
          break;
        case "shop-catalog-search":
          params.set("q", v.q.trim());
          page = 1;
          redraw();
          break;
        case "shop-filters":
          applyFilters();
          break;
        case "shop-order-search":
          if (v.from && v.to && v.from > v.to) {
            toast("Ngày bắt đầu cần trước ngày kết thúc.");
            break;
          }
          Object.entries(v).forEach(([k, val]) => params.set(k, val));
          page = 1;
          redraw();
          break;
      }
      return true;
    }
    return {
      render,
      sync,
      onClick,
      onChange,
      onInput,
      onSubmit,
      leave() {
        clearTimeout(filterTimer);
        document.body.classList.remove("shop-desktop");
      },
    };
  },
};

