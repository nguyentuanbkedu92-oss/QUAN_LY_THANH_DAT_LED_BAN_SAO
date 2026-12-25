/**
 * CRM Thành Đạt LED — Apps Script BẢN SAO chuẩn hoá
 *
 * Nguyên tắc:
 * - Chỉ dùng với Sheet sao. Không trỏ vào Sheet gốc trong giai đoạn thử.
 * - Sheet ID, PIN hash và khóa phiên nằm trong Script Properties, không nằm trong code.
 * - Giai đoạn thử bản sao chưa đặt PIN thì link tự mở để Tuấn kiểm tra; đặt PIN xong hệ tự bắt đăng nhập.
 * - Ghi dữ liệu có khóa chống ghi đồng thời, kiểm tra dữ liệu và nhật ký.
 * - Xóa là xóa mềm (tt = cancel), không xóa dòng vật lý.
 *
 * Cài đặt:
 * 1. Tạo Sheet sao và Apps Script sao.
 * 2. Project Settings > Script Properties, thêm:
 *    SHEET_ID_COPY = ID của Sheet sao
 *    SESSION_SECRET = chuỗi ngẫu nhiên dài do Tuấn tự tạo
 *    LEGACY_API_URL = địa chỉ API hệ cũ (chỉ Tuấn tự đặt trong Script Properties,
 *                     không ghi vào code/repo) — cần cho nút Cập nhật dữ liệu cũ
 *    LEGACY_API_TOKEN = token hệ cũ nếu hệ cũ yêu cầu (không bắt buộc, không ghi vào code)
 * 3. Chạy datPinBanSao('PIN_CUA_TUAN') một lần trong Apps Script, rồi xóa PIN khỏi dòng lệnh.
 * 4. Chạy setupBanSao() để tạo/kiểm tra các tab.
 * 5. Deploy > Web app > Execute as: Me; Who has access: Anyone.
 *    "Anyone" chỉ để giao diện gọi được; PIN phía máy chủ vẫn bắt buộc.
 */

var SCHEMA = {
  DonHang: ['id','type','ten','kh','sdt','diachi','nguoiLienHe','nhanVienTuVan','ncc','sl','gia','von','total','dt','ln','coc','conlai','kenh','ngay','tt','tt_ncc','used','used_by','note','lydo','goc','loai_tra','hang','tien','products_json','created_at','updated_at','daThu','ttThanhToan','ngayThuCuoi','vonNguon','ngay_tt_ncc','deleted_at'],
  BaoGia: ['timestamp','soHopDong','ngayKy','khachHang','mst','sdt','diaChi','nguoiLienHe','nhanVienTuVan','daiDien','chucVu','stk','nganhang','tgGiaoHang','baoHanhThang','tamUngPct','vatRate','discount','soPhieuXuat','ngayXuatKho','khoXuat','diaDiemGiao','nguoiGiao','phuongTien','nguoiNhan','thuKho','ghiChuXuat','tongTien','products','updated_at','deleted_at'],
  KhachHang: ['sdt','ten','diachi','nguoiLienHe','loaiKhach','khuVuc','nhuCauChinh','soLuong','donGia','nhanVien','soDon','tongDoanhThu','tongLoiNhuan','ngayMuaGanNhat','ngayBaoGiaGanNhat','phanLoai','updatedAt'],
  ChamSoc: ['id','sdt','ten','loaiViec','ngayCanLam','ghiChu','trangThai','createdAt','uuTien','updated_at'],
  XuatXuong: ['id','ngayCap','duAn','khachHang','sdt','maDonHang','tenSP','maSP','soLuong','p1','p2','p3','p4','p5','p6','p7','extra_json','createdAt','updatedAt','deleted_at'],
  BaoHanh: ['id','ngayCap','khachHang','sdt','diaChi','tenSP','maSP','soLuong','thoiHanThang','ngayHetHan','ghiChu','createdAt','updatedAt','deleted_at'],
  GiaoHang: ['id','ngayGiao','khachHang','sdt','diaChi','noiDung','tongTien','nguoiGiao','ghiChu','createdAt','updatedAt','deleted_at'],
  ThanhToan: ['id','donHangId','loai','soTien','ngay','ghiChu','created_at'],
  NhatKy: ['thoiGian','action','doiTuongId','ketQua','ghiChu']
};

var TEXT_COLS = {
  DonHang: ['id','sdt','ngay','ngay_tt_ncc','ngayThuCuoi'],
  BaoGia: ['sdt','mst'],
  KhachHang: ['sdt'],
  ChamSoc: ['id','sdt'],
  XuatXuong: ['id','ngayCap','sdt','maSP','soLuong']
};

function props_() { return PropertiesService.getScriptProperties(); }
function sheetId_() {
  var id = props_().getProperty('SHEET_ID_COPY');
  if (!id) throw new Error('Chưa đặt SHEET_ID_COPY trong Script Properties.');
  return id;
}
function ss_() { return SpreadsheetApp.openById(sheetId_()); }
function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
function sha256_(text) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text), Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}
function datPinBanSao(pin) {
  if (!pin || String(pin).length < 6) throw new Error('PIN cần ít nhất 6 ký tự.');
  props_().setProperty('PIN_HASH', sha256_(pin));
  return 'Đã đặt PIN cho bản sao. Hãy xóa PIN khỏi dòng lệnh vừa chạy.';
}
function taoPhien_() {
  var secret = props_().getProperty('SESSION_SECRET');
  if (!secret) throw new Error('Chưa đặt SESSION_SECRET trong Script Properties.');
  var exp = Date.now() + 12 * 60 * 60 * 1000;
  var payload = String(exp);
  var sig = Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(payload, secret, Utilities.Charset.UTF_8));
  return payload + '.' + sig;
}
function kiemTraPhien_(session) {
  var secret = props_().getProperty('SESSION_SECRET');
  if (!secret || !session) return false;
  var parts = String(session).split('.');
  if (parts.length !== 2 || Number(parts[0]) < Date.now()) return false;
  var sig = Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(parts[0], secret, Utilities.Charset.UTF_8));
  return sig === parts[1];
}
function dangNhap_(data) {
  var hash = props_().getProperty('PIN_HASH');
  if (!hash) throw new Error('Chưa đặt PIN cho bản sao.');
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('login_fails') || 0);
  if (fails >= 10) throw new Error('Đăng nhập sai quá nhiều lần. Thử lại sau ít phút.');
  if (sha256_(data.pin || '') !== hash) {
    cache.put('login_fails', String(fails + 1), 600);
    throw new Error('PIN chưa đúng.');
  }
  cache.remove('login_fails');
  return { status: 'ok', session: taoPhien_(), expiresInHours: 12 };
}

function setupBanSao() {
  Object.keys(SCHEMA).forEach(function (name) { sheet_(name); });
  ghiNhatKy_('setup', '', 'ok', 'Kiểm tra/tạo tab bản sao');
  return 'Đã kiểm tra các tab: ' + Object.keys(SCHEMA).join(', ');
}
function sheet_(name) {
  var ss = ss_(), sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, SCHEMA[name].length).setValues([SCHEMA[name]]).setFontWeight('bold');
    sh.setFrozenRows(1);
  } else {
    var head = headers_(sh);
    var missing = SCHEMA[name].filter(function (c) { return head.indexOf(c) < 0; });
    if (missing.length) {
      sh.getRange(1, head.length + 1, 1, missing.length).setValues([missing]).setFontWeight('bold');
    }
  }
  var h = headers_(sh);
  (TEXT_COLS[name] || []).forEach(function (c) {
    var i = h.indexOf(c);
    if (i >= 0 && sh.getMaxRows() > 1) sh.getRange(2, i + 1, sh.getMaxRows() - 1, 1).setNumberFormat('@');
  });
  return sh;
}
function headers_(sh) {
  if (sh.getLastColumn() < 1) return [];
  return sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (x) { return String(x).trim(); });
}
function readAll_(name) {
  var sh = sheet_(name), last = sh.getLastRow();
  if (last < 2) return [];
  var head = headers_(sh);
  return sh.getRange(2, 1, last - 1, head.length).getValues()
    .filter(function (r) { return r.join('') !== ''; })
    .map(function (r, idx) {
      var o = { _row: idx + 2 };
      head.forEach(function (h, i) { if (h) o[h] = r[i]; });
      return o;
    });
}
function rowOf_(name, obj) {
  var head = headers_(sheet_(name));
  return head.map(function (h) {
    if (h === 'products_json') return obj.products ? JSON.stringify(obj.products) : (obj.products_json || '');
    if (h === 'products' && typeof obj.products === 'object') return JSON.stringify(obj.products);
    if (h === 'extra_json') return obj.extra ? JSON.stringify(obj.extra) : (obj.extra_json || '');
    var v = obj[h];
    return v === undefined || v === null ? '' : v;
  });
}
function append_(name, obj) {
  var sh = sheet_(name);
  sh.appendRow(rowOf_(name, obj));
  return sh.getLastRow();
}
function findById_(name, id, idCol) {
  var rows = readAll_(name), col = idCol || 'id';
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][col]) === String(id)) return rows[i];
  }
  return null;
}
function updateById_(name, id, patch, idCol) {
  var old = findById_(name, id, idCol);
  if (!old) throw new Error('Không tìm thấy ' + id + ' trong ' + name + '.');
  var merged = {};
  Object.keys(old).forEach(function (k) { if (k !== '_row') merged[k] = old[k]; });
  Object.keys(patch || {}).forEach(function (k) { if (k !== 'session') merged[k] = patch[k]; });
  merged.updated_at = new Date().toISOString();
  if (name === 'XuatXuong') merged.updatedAt = merged.updated_at;
  var sh = sheet_(name), head = headers_(sh);
  sh.getRange(old._row, 1, 1, head.length).setValues([rowOf_(name, merged)]);
  return merged;
}
function ghiNhatKy_(action, id, ketQua, ghiChu) {
  try {
    append_('NhatKy', {
      thoiGian: new Date().toISOString(), action: action,
      doiTuongId: id || '', ketQua: ketQua || '', ghiChu: ghiChu || ''
    });
  } catch (e) {}
}
function num_(v) {
  var n = Number(String(v == null ? '' : v).replace(/[^\d.-]/g, ''));
  return isNaN(n) ? 0 : n;
}
function normPhone_(v) {
  var s = String(v == null ? '' : v).replace(/\.0+$/, '').replace(/\D/g, '');
  if (s.length > 10 && s.indexOf('84') === 0) s = '0' + s.substring(2);
  if (s.length === 9) s = '0' + s;
  return s.length >= 10 && s.length <= 11 ? s : '';
}
function requireText_(v, label) {
  if (!String(v || '').trim()) throw new Error('Thiếu ' + label + '.');
}
function validateOrder_(o) {
  var types = ['ban', 'nhap', 'tra', 'chiphi'];
  if (types.indexOf(String(o.type)) < 0) throw new Error('Loại đơn chưa đúng.');
  requireText_(o.ten, 'tên hàng hoá/nội dung');
  requireText_(o.ngay, 'ngày phát sinh');
  if (o.type === 'nhap') {
    requireText_(o.ncc, 'nhà cung cấp');
    if (num_(o.sl) <= 0 || num_(o.gia) < 0) throw new Error('Số lượng/đơn giá nhập chưa đúng.');
    if (o.tt_ncc === 'daThanh' && !o.ngay_tt_ncc) throw new Error('Đã trả NCC thì cần ngày thanh toán.');
    o.total = num_(o.sl) * num_(o.gia);
  }
  if (o.type === 'ban') {
    requireText_(o.kh, 'khách hàng');
    if (num_(o.sl) <= 0 || num_(o.gia) < 0) throw new Error('Số lượng/giá bán chưa đúng.');
    o.dt = num_(o.sl) * num_(o.gia);
    o.daThu = Math.min(num_(o.daThu), o.dt);
    o.coc = Math.min(num_(o.coc || o.daThu), o.dt);
    o.conlai = Math.max(0, o.dt - o.daThu);
    o.ln = o.dt - num_(o.sl) * num_(o.von);
    o.ttThanhToan = o.conlai <= 0 ? 'da_thu_du' : (o.daThu > 0 ? 'mot_phan' : 'chua_thu');
    o.sdt = normPhone_(o.sdt);
  }
  if ((o.type === 'tra' || o.type === 'chiphi') && num_(o.tien) <= 0) {
    throw new Error('Số tiền cần lớn hơn 0.');
  }
  return o;
}
function addOrder_(data) {
  var o = validateOrder_(data || {});
  o.id = o.id || ('DH' + String(Date.now()).slice(-10));
  if (findById_('DonHang', o.id)) throw new Error('Mã đơn đã tồn tại: ' + o.id);
  o.created_at = new Date().toISOString();
  o.updated_at = o.created_at;
  append_('DonHang', o);
  ghiNhatKy_('add', o.id, 'ok', o.type);
  return { status: 'ok', id: o.id };
}
function updateOrder_(data) {
  requireText_(data.id, 'mã đơn');
  var old = findById_('DonHang', data.id);
  if (!old) throw new Error('Không tìm thấy đơn ' + data.id + '.');
  var merged = {};
  Object.keys(old).forEach(function (k) { if (k !== '_row') merged[k] = old[k]; });
  Object.keys(data).forEach(function (k) { if (k !== 'session') merged[k] = data[k]; });
  validateOrder_(merged);
  updateById_('DonHang', data.id, merged);
  ghiNhatKy_('update', data.id, 'ok', merged.type);
  return { status: 'ok', id: data.id };
}
function softDeleteOrder_(data) {
  requireText_(data.id, 'mã đơn');
  updateById_('DonHang', data.id, { tt: 'cancel', deleted_at: new Date().toISOString() });
  ghiNhatKy_('delete-soft', data.id, 'ok', '');
  return { status: 'ok', id: data.id };
}
function payment_(data, loai) {
  requireText_(data.id, 'mã đơn');
  var amount = num_(data.soTien);
  if (amount <= 0) throw new Error('Số tiền cần lớn hơn 0.');
  var order = findById_('DonHang', data.id);
  if (!order) throw new Error('Không tìm thấy đơn ' + data.id + '.');
  var ngay = data.ngay || Utilities.formatDate(new Date(), 'GMT+7', 'yyyy-MM-dd');
  append_('ThanhToan', {
    id: 'TT' + String(Date.now()).slice(-10), donHangId: data.id, loai: loai,
    soTien: amount, ngay: ngay, ghiChu: data.ghiChu || '', created_at: new Date().toISOString()
  });
  if (loai === 'thu_khach') {
    var dt = num_(order.dt), daThu = Math.min(dt, num_(order.daThu) + amount);
    updateById_('DonHang', data.id, {
      daThu: daThu, conlai: Math.max(0, dt - daThu),
      ttThanhToan: daThu >= dt ? 'da_thu_du' : 'mot_phan', ngayThuCuoi: ngay
    });
  } else {
    updateById_('DonHang', data.id, { tt_ncc: 'daThanh', ngay_tt_ncc: ngay });
  }
  ghiNhatKy_(loai, data.id, 'ok', String(amount));
  return { status: 'ok', id: data.id, soTien: amount, ngay: ngay };
}


/* ===== Đồng bộ một chiều hệ cũ -> DonHang CRM 2027 (nút Cập nhật dữ liệu cũ) =====
 * Nguồn hệ cũ đọc từ Script Properties LEGACY_API_URL (+ LEGACY_API_TOKEN nếu có);
 * tuyệt đối không ghi địa chỉ/token vào code/repo và không trả chúng ra frontend/nhật ký.
 * Luật hợp nhất theo id (khóa chống trùng):
 * - Dòng chỉ có ở hệ cũ: thêm nguyên trạng đã chuẩn hoá ngày/sdt, giữ số tiền và
 *   created_at/updated_at nguồn. Không qua validateOrder_ (nó từ chối dòng thiếu ngày
 *   và tự tính lại dt/total/ln, sẽ làm lệch số hệ cũ).
 * - Dòng đã có ở CRM 2027: CHỈ vá ô trạng thái đang trống (tt, tt_ncc, ttThanhToan,
 *   daThu khi đang trống hẳn, ngay_tt_ncc khi đã trả mà thiếu ngày).
 * - KHÔNG BAO GIỜ ghi đè daThu / ngayThuCuoi / ttThanhToan đã có ở CRM 2027
 *   (bảo vệ 10 khoản thu 19/12/2026 chỉ ghi ở CRM 2027). ngayThuCuoi chỉ vá khi
 *   cả ô ngày thu lẫn daThu ở CRM 2027 đều đang trống.
 * - Dòng chỉ có ở CRM 2027: giữ nguyên, không xoá. Chỉ đụng tab DonHang + NhatKy.
 * Chạy trong LockService và kiểm PIN/session ở api() như mọi action ghi khác. */
function isEmptyCell_(v) {
  return v === '' || v === null || v === undefined ||
    (typeof v === 'string' && v.trim() === '');
}
function legacyDate_(v) {
  if (isEmptyCell_(v)) return '';
  var t = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  var m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  var d = new Date(t);
  if (!isNaN(d.getTime())) return Utilities.formatDate(d, 'GMT+7', 'yyyy-MM-dd');
  return t;
}
function legacyPhone_(v) {
  if (isEmptyCell_(v)) return '';
  var t = String(v).trim().replace(/\.0+$/, '');
  if (/^\d{9}$/.test(t)) t = '0' + t; // mất số 0 đầu khi lưu dạng số
  return t;
}
function normalizeLegacyRow_(raw) {
  var o = {};
  SCHEMA.DonHang.forEach(function (k) { o[k] = raw[k] === undefined ? '' : raw[k]; });
  // Tên trường thay thế phía hệ cũ (nếu có) -> tên chuẩn DonHang 2027.
  if (isEmptyCell_(o.ttThanhToan)) o.ttThanhToan = raw.tt_khach || raw.ttKhach || '';
  if (isEmptyCell_(o.daThu) && raw.da_thu !== undefined) o.daThu = raw.da_thu;
  if (isEmptyCell_(o.ngayThuCuoi)) o.ngayThuCuoi = raw.ngay_thu_cuoi || '';
  o.id = String(raw.id == null ? '' : raw.id).trim();
  o.sdt = legacyPhone_(o.sdt);
  o.ngay = legacyDate_(o.ngay);
  o.ngayThuCuoi = legacyDate_(o.ngayThuCuoi);
  o.ngay_tt_ncc = legacyDate_(o.ngay_tt_ncc);
  if (isEmptyCell_(o.products_json) && raw.products !== undefined && raw.products !== '') {
    o.products_json = typeof raw.products === 'string' ? raw.products : JSON.stringify(raw.products);
  }
  ['sl', 'gia', 'von', 'total', 'dt', 'ln', 'coc', 'conlai', 'tien', 'daThu'].forEach(function (k) {
    if (!isEmptyCell_(o[k])) o[k] = num_(o[k]);
  });
  if (!isEmptyCell_(o.used)) {
    o.used = o.used === true || o.used === 'true' || o.used === 1 || o.used === '1' || o.used === '✔';
  }
  return o;
}
function fetchLegacyOrders_() {
  var url = props_().getProperty('LEGACY_API_URL');
  if (!url) {
    throw new Error('chưa cấu hình nguồn hệ cũ trong Apps Script: thiếu Script Property LEGACY_API_URL. ' +
      'Tuấn đặt LEGACY_API_URL (và LEGACY_API_TOKEN nếu hệ cũ yêu cầu) trong Project Settings > Script Properties của Apps Script bản sao, deploy lại rồi bấm Cập nhật dữ liệu cũ. Chưa đồng bộ dòng nào.');
  }
  var token = props_().getProperty('LEGACY_API_TOKEN');
  var payload = { action: 'getAll', data: {} };
  var headers = {};
  if (token) { payload.data.token = token; payload.token = token; headers.Authorization = 'Bearer ' + token; }
  var resp;
  try {
    resp = UrlFetchApp.fetch(url, {
      method: 'post', contentType: 'text/plain;charset=utf-8',
      payload: JSON.stringify(payload), headers: headers,
      muteHttpExceptions: true, followRedirects: true
    });
  } catch (e) {
    throw new Error('Không gọi được API hệ cũ để đọc getAll (' + String(e && e.message || e) + '). Kiểm tra LEGACY_API_URL trong Script Properties. Chưa đồng bộ dòng nào.');
  }
  var code = resp.getResponseCode();
  if (code < 200 || code >= 300) {
    throw new Error('API hệ cũ trả HTTP ' + code + ' khi đọc getAll. Kiểm tra LEGACY_API_URL/LEGACY_API_TOKEN trong Script Properties. Chưa đồng bộ dòng nào.');
  }
  var out;
  try { out = JSON.parse(resp.getContentText() || '{}'); } catch (e2) {
    throw new Error('API hệ cũ không trả JSON đọc được khi getAll. Kiểm tra LEGACY_API_URL có đúng địa chỉ API hệ cũ không. Chưa đồng bộ dòng nào.');
  }
  if (out && out.status && out.status !== 'ok') {
    throw new Error('Hệ cũ trả lỗi khi đọc getAll: ' + String(out.msg || out.message || out.status) + '. Chưa đồng bộ dòng nào.');
  }
  var rows = Array.isArray(out) ? out : (out.orders || out.data || null);
  if (!Array.isArray(rows)) {
    throw new Error('API hệ cũ không trả danh sách đơn (orders) khi getAll. Chưa đồng bộ dòng nào.');
  }
  return rows;
}
function syncLegacy_(data) {
  try {
    var legacyRaw = fetchLegacyOrders_();
    var current = readAll_('DonHang');
    var byId = {};
    current.forEach(function (r) {
      var id = String(r.id == null ? '' : r.id).trim();
      if (id && !byId[id]) byId[id] = r;
    });
    var sh = sheet_('DonHang'), head = headers_(sh);
    var colIdx = {};
    head.forEach(function (h, i) { colIdx[h] = i + 1; });
    var nowIso = new Date().toISOString();
    var toAdd = [], patches = [], seenLegacy = {};
    var added = 0, patched = 0, skipped = 0;
    legacyRaw.forEach(function (raw) {
      if (!raw || typeof raw !== 'object') { skipped++; return; }
      var src = normalizeLegacyRow_(raw);
      if (!src.id || seenLegacy[src.id]) { skipped++; return; }
      seenLegacy[src.id] = true;
      var cur = byId[src.id];
      if (!cur) {
        if (isEmptyCell_(src.created_at)) src.created_at = nowIso;
        if (isEmptyCell_(src.updated_at)) src.updated_at = src.created_at;
        toAdd.push(src); added++;
        return;
      }
      // Dòng đã có ở CRM 2027: chỉ vá ô trạng thái đang trống.
      var patch = {};
      if (isEmptyCell_(cur.tt) && !isEmptyCell_(src.tt)) patch.tt = src.tt;
      if (isEmptyCell_(cur.tt_ncc) && !isEmptyCell_(src.tt_ncc)) patch.tt_ncc = src.tt_ncc;
      if (isEmptyCell_(cur.ttThanhToan) && !isEmptyCell_(src.ttThanhToan)) patch.ttThanhToan = src.ttThanhToan;
      if (isEmptyCell_(cur.daThu) && !isEmptyCell_(src.daThu)) {
        patch.daThu = src.daThu;
        if (isEmptyCell_(cur.conlai)) patch.conlai = Math.max(0, num_(cur.dt) - num_(src.daThu));
        if (isEmptyCell_(cur.ngayThuCuoi) && !isEmptyCell_(src.ngayThuCuoi)) patch.ngayThuCuoi = src.ngayThuCuoi;
      }
      var ttNccAfter = patch.tt_ncc !== undefined ? patch.tt_ncc : cur.tt_ncc;
      if (isEmptyCell_(cur.ngay_tt_ncc) && !isEmptyCell_(src.ngay_tt_ncc) &&
          (ttNccAfter === 'daThanh' || ttNccAfter === 'daT')) {
        patch.ngay_tt_ncc = src.ngay_tt_ncc;
      }
      // Không ghi đè daThu/ngayThuCuoi/ttThanhToan đã có ở CRM 2027 trong mọi trường hợp.
      if (Object.keys(patch).length) { patches.push({ row: cur._row, patch: patch }); patched++; }
      else skipped++;
    });
    if (toAdd.length) {
      var startRow = sh.getLastRow() + 1;
      var needRows = startRow + toAdd.length - 1;
      if (needRows > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), needRows - sh.getMaxRows());
      (TEXT_COLS.DonHang || []).forEach(function (c) {
        if (colIdx[c]) sh.getRange(startRow, colIdx[c], toAdd.length, 1).setNumberFormat('@');
      });
      var matrix = toAdd.map(function (o) {
        return head.map(function (h) {
          var v = o[h];
          return v === undefined || v === null ? '' : v;
        });
      });
      sh.getRange(startRow, 1, matrix.length, head.length).setValues(matrix);
    }
    patches.forEach(function (p) {
      Object.keys(p.patch).forEach(function (k) {
        if (!colIdx[k]) return;
        var cell = sh.getRange(p.row, colIdx[k]);
        if ((TEXT_COLS.DonHang || []).indexOf(k) >= 0) cell.setNumberFormat('@');
        cell.setValue(p.patch[k]);
      });
      if (colIdx.updated_at) sh.getRange(p.row, colIdx.updated_at).setValue(nowIso);
    });
    var total = current.length + added;
    ghiNhatKy_('syncLegacy', '', 'ok',
      'added=' + added + ' patched=' + patched + ' skipped=' + skipped +
      ' legacyTotal=' + legacyRaw.length + ' total2027=' + total);
    return {
      status: 'ok', success: true,
      added: added, patched: patched, updated: patched, skipped: skipped,
      total: total, legacyTotal: legacyRaw.length, syncedAt: nowIso
    };
  } catch (err) {
    ghiNhatKy_('syncLegacy', '', 'error', String(err && err.message || err).slice(0, 300));
    throw err;
  }
}

function listPayments_(){return{status:'ok',rows:readAll_('ThanhToan').slice(-100).reverse()}}
function undoPayment_(data){
  requireText_(data.id,'mã thanh toán');
  var pay=findById_('ThanhToan',data.id);
  if(!pay)throw new Error('Không tìm thấy khoản thanh toán.');
  if(String(pay.ghiChu||'').indexOf('DA_HOAN_TAC')>=0)throw new Error('Khoản này đã hoàn tác rồi.');
  var amount=num_(pay.soTien),order=findById_('DonHang',pay.donHangId);
  if(!order)throw new Error('Không tìm thấy đơn của khoản thanh toán.');
  if(pay.loai==='thu_khach'){
    var dt=num_(order.dt),daThu=Math.max(0,num_(order.daThu)-amount);
    updateById_('DonHang',pay.donHangId,{daThu:daThu,conlai:Math.max(0,dt-daThu),ttThanhToan:daThu<=0?'chua_thu':(daThu>=dt?'da_thu_du':'mot_phan')});
  }else if(pay.loai==='tra_ncc'){
    updateById_('DonHang',pay.donHangId,{tt_ncc:'chuathanh',ngay_tt_ncc:''});
  }else throw new Error('Loại thanh toán không hoàn tác được.');
  updateById_('ThanhToan',data.id,{ghiChu:((pay.ghiChu||'')+' DA_HOAN_TAC').trim()});
  append_('ThanhToan',{id:'HT'+String(Date.now()).slice(-10),donHangId:pay.donHangId,loai:'hoan_tac_'+pay.loai,soTien:-amount,ngay:Utilities.formatDate(new Date(),'GMT+7','yyyy-MM-dd'),ghiChu:'Hoàn tác '+data.id,created_at:new Date().toISOString()});
  ghiNhatKy_('hoan_tac',pay.donHangId,'ok',data.id+' '+amount);
  return{status:'ok',id:data.id,donHangId:pay.donHangId,soTien:amount,loai:pay.loai};
}
function publicOrder_(o) {
  var copy = {};
  Object.keys(o).forEach(function (k) { if (k !== '_row') copy[k] = o[k]; });
  if (copy.products_json) {
    try { copy.products = JSON.parse(copy.products_json); } catch (e) {}
    delete copy.products_json;
  }
  ['sl','gia','von','total','dt','ln','coc','conlai','tien','daThu'].forEach(function (k) {
    if (copy[k] !== undefined && copy[k] !== '') copy[k] = num_(copy[k]);
  });
  copy.used = copy.used === true || copy.used === 'true' || copy.used === 1 || copy.used === '1' || copy.used === '✔';
  return copy;
}
function route_(action, data) {
  switch (action) {
    case 'ping': return { status: 'ok', msg: 'CRM bản sao sẵn sàng' };
    case 'login': return dangNhap_(data);
    case 'setup': return { status: 'ok', msg: setupBanSao() };
    case 'getAll': return { status: 'ok', orders: readAll_('DonHang').map(publicOrder_) };
    case 'add': return addOrder_(data);
    case 'update': return updateOrder_(data);
    case 'delete': return softDeleteOrder_(data);
    case 'thuTien': return payment_(data, 'thu_khach');
    case 'traNCC': return payment_(data, 'tra_ncc');
    case 'listPayments': return listPayments_();
    case 'syncLegacy': return syncLegacy_(data);
    case 'undoPayment': return undoPayment_(data);
    case 'getKhachHang': return { status: 'ok', khachHang: readAll_('KhachHang') };
    case 'getChamSoc': return { status: 'ok', chamSoc: readAll_('ChamSoc') };
    case 'markDone':
      updateById_('ChamSoc', data.id, { trangThai: 'da_xu_ly' });
      return { status: 'ok', id: data.id };
    case 'listBaoGia': return { status: 'ok', success: true, rows: readAll_('BaoGia') };
    case 'saveBaoGia': {
      requireText_(data.khachHang, 'khách hàng');
      data.sdt = normPhone_(data.sdt);
      var editKey = data._editKey; delete data._editKey;
      if (editKey && editKey.timestamp) {
        var rows = readAll_('BaoGia'), found = null;
        rows.forEach(function(r){ if (String(r.timestamp) === String(editKey.timestamp)) found = r; });
        if (found) { data.timestamp = found.timestamp; updateById_('BaoGia', found.timestamp, data, 'timestamp'); }
        else { data.timestamp = new Date().toISOString(); append_('BaoGia', data); }
      } else { data.timestamp = new Date().toISOString(); append_('BaoGia', data); }
      ghiNhatKy_('saveBaoGia', data.soHopDong || '', 'ok', '');
      return { status: 'ok', success: true, soHopDong: data.soHopDong || '' };
    }
    case 'deleteBaoGia': {
      updateById_('BaoGia', data.timestamp, { deleted_at: new Date().toISOString() }, 'timestamp');
      ghiNhatKy_('deleteBaoGia', data.soHopDong || '', 'ok', '');
      return { status: 'ok', success: true };
    }
    case 'saveXuatXuong': {
      requireText_(data.tenSP, 'tên sản phẩm');
      data.id = data.id || ('XX' + String(Date.now()).slice(-10));
      data.sdt = normPhone_(data.sdt);
      if (findById_('XuatXuong', data.id)) updateById_('XuatXuong', data.id, data);
      else { data.createdAt = new Date().toISOString(); append_('XuatXuong', data); }
      ghiNhatKy_('saveXuatXuong', data.id, 'ok', '');
      return { status: 'ok', success: true, id: data.id };
    }
    case 'listXuatXuong': return { status: 'ok', success: true, rows: readAll_('XuatXuong').reverse() };
    case 'saveChamSoc': {
      requireText_(data.ten, 'tên khách hàng');
      data.id = data.id || ('CS' + String(Date.now()).slice(-10));
      data.sdt = normPhone_(data.sdt); data.trangThai = data.trangThai || 'chua_xu_ly';
      data.createdAt = new Date().toISOString(); append_('ChamSoc', data);
      ghiNhatKy_('saveChamSoc', data.id, 'ok', '');
      return { status: 'ok', success: true, id: data.id };
    }
    case 'saveBaoHanh': {
      requireText_(data.khachHang, 'khách hàng'); requireText_(data.tenSP, 'tên sản phẩm');
      data.id = data.id || ('BH' + String(Date.now()).slice(-10));
      data.sdt = normPhone_(data.sdt); data.createdAt = new Date().toISOString(); data.updatedAt = data.createdAt;
      append_('BaoHanh', data); ghiNhatKy_('saveBaoHanh', data.id, 'ok', '');
      return { status: 'ok', success: true, id: data.id };
    }
    case 'listBaoHanh': return { status: 'ok', success: true, rows: readAll_('BaoHanh').reverse() };
    case 'saveGiaoHang': {
      requireText_(data.khachHang, 'khách hàng'); requireText_(data.noiDung, 'nội dung giao hàng');
      data.id = data.id || ('GH' + String(Date.now()).slice(-10));
      data.sdt = normPhone_(data.sdt); data.createdAt = new Date().toISOString(); data.updatedAt = data.createdAt;
      append_('GiaoHang', data); ghiNhatKy_('saveGiaoHang', data.id, 'ok', '');
      return { status: 'ok', success: true, id: data.id };
    }
    case 'listGiaoHang': return { status: 'ok', success: true, rows: readAll_('GiaoHang').reverse() };
    case 'searchPriceCatalog': return searchPriceCatalog_(data);
    case 'priceCatalogHealth': return priceCatalogHealth_();
    case 'deleteXuatXuong':
      updateById_('XuatXuong', data.id, { deleted_at: new Date().toISOString() });
      return { status: 'ok', success: true, id: data.id };
    default: throw new Error('Không rõ action: ' + action);
  }
}

/* ===== Bảng giá nhân bản trong Drive Hệ thống CRM 2027 =====
 * Script Property PRICE_SHEET_ID trỏ tới Sheet bảng giá nhân bản.
 * Chỉ đọc; không ghi vào Sheet bảng giá gốc. */
var PRICE_TABS = ['ĐÈN PHA LED','ĐÈN ĐƯỜNG','ĐÈN XƯỞNG','ĐÈN CHỐNG NỔ','ĐÈN ÂM TRẦN','NGUỒN','CHIP','Đèn sân vườn'];
function priceSs_() {
  var id = props_().getProperty('PRICE_SHEET_ID');
  if (!id) throw new Error('Chưa nối bảng giá CRM 2027.');
  return SpreadsheetApp.openById(id);
}
function boDau_(str) {
  return String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}
function priceRows_() {
  var ss = priceSs_(), out = [];
  PRICE_TABS.forEach(function (tab) {
    var sh = ss.getSheetByName(tab);
    if (!sh || sh.getLastRow() < 5) return;
    var vals = sh.getRange(5, 2, sh.getLastRow() - 4, 16).getValues(); // B..Q
    var linkTheoMa = {};
    vals.forEach(function (r) {
      var ma = String(r[2] || '').trim(), link = String(r[0] || '').trim();
      if (ma && link.indexOf('http') === 0) linkTheoMa[ma] = link;
    });
    vals.forEach(function (r) {
      var ma = String(r[2] || '').trim();
      if (!ma) return;
      out.push({
        nguon: tab, anh: linkTheoMa[ma] || String(r[0] || ''), maSP: ma,
        tenSP: String(r[3] || ''), congSuat: Number(r[4]) || 0, cauHinh: String(r[5] || ''),
        giaNhap: Number(r[6]) || 0, giaSan: Number(r[7]) || 0, giaWeb: Number(r[8]) || 0,
        giaBanLe: Number(r[9]) || 0, sl59: Number(r[10]) || 0, sl1019: Number(r[11]) || 0,
        sl2049: Number(r[12]) || 0, sl50: Number(r[13]) || 0,
        linkAnhPhoto: String(r[14] || ''), nhomGia: String(r[15] || '')
      });
    });
  });
  return out;
}
function searchPriceCatalog_(data) {
  var q = String(data.q || '').trim(), rows = priceRows_();
  var m = q.match(/^(\d+)\s*w$/i), watt = m ? Number(m[1]) : null;
  var key = watt === null ? boDau_(q) : '';
  var found = rows.filter(function (r) {
    if (data.loai && r.nguon !== data.loai) return false;
    if (data.nhom && r.nhomGia !== data.nhom) return false;
    if (watt !== null) return r.congSuat === watt;
    if (!key) return true;
    return boDau_(r.maSP).indexOf(key) >= 0 || boDau_(r.tenSP).indexOf(key) >= 0;
  }).slice(0, 200);
  var groups = {};
  rows.forEach(function (r) { if (r.nhomGia) groups[r.nhomGia] = true; });
  return { status: 'ok', success: true, rows: found, total: rows.length,
    tabs: PRICE_TABS, groups: Object.keys(groups).sort() };
}
function priceCatalogHealth_() {
  var rows = priceRows_(), seen = {}, dup = 0, noImage = 0, noGroup = 0, noCost = 0, noPrice = 0;
  rows.forEach(function (r) {
    var k = r.nguon + '|' + r.maSP + '|' + r.congSuat + '|' + r.cauHinh;
    if (seen[k]) dup++; seen[k] = true;
    if (!r.anh && !r.linkAnhPhoto) noImage++;
    if (!r.nhomGia) noGroup++;
    if (!r.giaNhap) noCost++;
    if (!r.giaBanLe) noPrice++;
  });
  return { status: 'ok', success: true, total: rows.length, duplicate: dup,
    noImage: noImage, noGroup: noGroup, noCost: noCost, noPrice: noPrice };
}

function doGet() {
  try {
    return HtmlService.createHtmlOutputFromFile('Index')
      .setTitle('CRM Thành Đạt LED — Bản sao')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  } catch (err) {
    return out_({ status: 'ok', msg: 'CRM bản sao sẵn sàng. Thiếu file Index trong Apps Script sao.' });
  }
}
/** Giao diện bản sao gọi qua google.script.run; API ngoài gọi qua doPost. */
function api(action, data) {
  var lock = null;
  try {
    data = data || {};
    if (!action) throw new Error('Thiếu action.');
    var pinDaDat = !!props_().getProperty('PIN_HASH');
    if (pinDaDat && action !== 'ping' && action !== 'login' && !kiemTraPhien_(data.session)) {
      throw new Error('Phiên đăng nhập đã hết hạn. Đăng nhập lại bằng PIN.');
    }
    var writeActions = ['setup','add','update','delete','thuTien','traNCC','undoPayment','markDone','saveBaoGia','deleteBaoGia','saveXuatXuong','deleteXuatXuong','saveChamSoc','saveBaoHanh','saveGiaoHang','syncLegacy'];
    if (writeActions.indexOf(action) >= 0) {
      lock = LockService.getScriptLock();
      if (!lock.tryLock(30000)) throw new Error('Hệ đang ghi dữ liệu khác. Thử lại sau ít giây.');
    }
    return route_(action, data);
  } catch (err) {
    return { status: 'error', success: false, msg: String(err && err.message || err) };
  } finally {
    if (lock) lock.releaseLock();
  }
}
function doPost(e) {
  var body = {};
  try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) {}
  return out_(api(body.action, body.data || {}));
}

/** Chạy tay trong Apps Script sao để kiểm thử ghi/xoá mềm. Không chạy ở hệ gốc. */
function testBanSao() {
  setupBanSao();
  var id = 'TEST' + String(Date.now()).slice(-8);
  addOrder_({ id: id, type: 'chiphi', ten: 'Kiểm thử bản sao', tien: 1000,
    ngay: Utilities.formatDate(new Date(), 'GMT+7', 'yyyy-MM-dd'), tt: 'complete', hang: 'khac' });
  softDeleteOrder_({ id: id });
  var msg = 'Test bản sao OK: đã thêm và xoá mềm đơn ' + id;
  Logger.log(msg);
  return msg;
}

/** Sửa cột Ảnh C trong Sheet bảng giá CRM 2027: #REF! -> =IMAGE(link theo Mã SP). */
function suaAnhBangGia2027() {
  var ss = priceSs_(), total = 0, fixed = 0, blank = 0;
  PRICE_TABS.forEach(function (tab) {
    var sh = ss.getSheetByName(tab);
    if (!sh || sh.getLastRow() < 5) return;
    var n = sh.getLastRow() - 4;
    var vals = sh.getRange(5, 2, n, 15).getValues(); // B..P
    var linkTheoMa = {};
    vals.forEach(function (r) {
      var ma = String(r[2] || '').trim();
      var link = String(r[0] || '').trim();
      var photo = String(r[14] || '').trim();
      if (ma && link.indexOf('http') === 0) linkTheoMa[ma] = link;
      else if (ma && photo.indexOf('http') === 0 && !linkTheoMa[ma]) linkTheoMa[ma] = photo;
    });
    var formulas = vals.map(function (r) {
      var ma = String(r[2] || '').trim();
      if (!ma) { blank++; return ['']; }
      total++;
      var link = linkTheoMa[ma] || '';
      if (!link) { blank++; return ['']; }
      fixed++;
      return ['=IMAGE("' + link.replace(/"/g, '') + '";4;100;100)'];
    });
    sh.getRange(5, 3, n, 1).setFormulas(formulas);
  });
  ghiNhatKy_('suaAnhBangGia2027', '', 'ok', 'fixed=' + fixed + '/' + total);
  return 'Đã sửa ảnh bảng giá 2027: ' + fixed + '/' + total + ' dòng có ảnh, ' + blank + ' dòng trống/thiếu link.';
}
