# CRM Thành Đạt LED — Kiến trúc chuẩn từ đầu

## Kết luận

Giữ mô hình **giao diện web tĩnh + Apps Script làm API + Google Sheet làm dữ liệu**. Đây là phương án miễn phí, dễ sửa, chạy tốt trên điện thoại/máy tính và tận dụng hệ hiện tại.

Không chuyển toàn bộ giao diện vào Apps Script HtmlService. Apps Script nên làm phần máy chủ: đăng nhập PIN, kiểm tra dữ liệu, ghi Sheet, trigger đêm và API. Giao diện nên nằm ở web tĩnh để tải nhanh, dùng tên miền riêng, dễ chia module và dễ sao lưu bằng Git.

```text
Người dùng
   |
   v
Giao diện web tĩnh (GitHub Pages hoặc Cloudflare Pages)
   |  PIN -> phiên đăng nhập 12 giờ
   v
Apps Script Web App (API + kiểm tra + khóa ghi + nhật ký)
   |
   v
Google Sheet sao -> kiểm thử -> Sheet thật
```

## GitHub hay Apps Script?

| Tiêu chí | GitHub Pages + Apps Script + Sheet | Chỉ Apps Script HtmlService |
|---|---|---|
| Chi phí | Miễn phí ở quy mô hiện tại | Miễn phí |
| Tốc độ mở giao diện | Nhanh, file tĩnh, bộ nhớ đệm tốt | Chậm hơn, phụ thuộc Apps Script |
| Tên miền riêng | Dễ dùng `quanly.thanhdatled.com` | Khó, thường dùng địa chỉ Google dài |
| Chia module | Dễ: CRM, báo giá, chăm sóc, phiếu, tra cứu | Khó hơn, giao diện bị gói trong dự án Script |
| Sao lưu/phiên bản | Git lưu lịch sử rõ ràng | Khó theo dõi thay đổi giao diện |
| Bảo mật | Cần PIN phía Apps Script; repo công khai không được chứa bí mật | Có thể giới hạn tài khoản Google, nhưng bất tiện cho nhân viên |
| Hạn mức | Giao diện gần như không tốn hạn mức; API vẫn theo Apps Script | Cả giao diện và API cùng tốn hạn mức Apps Script |
| Kết luận | **Chọn phương án này** | Chỉ dùng nếu muốn khóa hoàn toàn theo tài khoản Google |

Lưu ý: GitHub Pages với repo công khai thì ai cũng xem được mã giao diện. Vì vậy **không đặt PIN, token, số tài khoản hoặc địa chỉ API bí mật trong repo**. PIN phải kiểm tra phía Apps Script. Nếu muốn ẩn cả giao diện, chuyển frontend sang Cloudflare Pages + Cloudflare Access hoặc dùng gói GitHub có Pages riêng tư; phần Apps Script và Sheet vẫn giữ nguyên.

## Đã đọc toàn bộ repo hiện tại

| File/module | Vai trò hiện tại | Chuẩn hoá |
|---|---|---|
| `index.html` | Trang chủ 10 công cụ, quy định và tài khoản thanh toán | Giữ làm trang điều hướng; bỏ số tài khoản khỏi trang công khai, đưa vào khu vực sau đăng nhập |
| `quan-ly-don-hang.html` | Dashboard, bán/nhập/trả/chi phí, thêm/sửa/xoá đơn | Thay bằng CRM chuẩn: 4 số chính, nhập đơn có hướng dẫn, tiền thu thực tế, công nợ và dữ liệu thiếu |
| `tdl_bao_gia_hop_dong_xuat_kho_Zalo.html` | Báo giá, hợp đồng, phiếu xuất kho, gửi Zalo | Giữ module riêng; dùng chung đăng nhập, khách hàng theo SĐT và API chuẩn |
| `cham-soc.html` | Khách hàng và việc chăm sóc, dùng bootstrap/markDone | Giữ; chuẩn hoá trạng thái việc, ưu tiên và ngày cần làm |
| `phieu-xuat-xuong.html` | Chứng nhận chất lượng xuất xưởng | Giữ; lưu bản ghi, sửa/xoá mềm, liên kết mã đơn hàng |
| `phieu-giao-hang.html` | Tạo/in phiếu giao hàng | Giữ dạng công cụ in; lấy dữ liệu từ đơn bán/báo giá thay vì nhập lại |
| `bao-hanh.html` | Tạo/in phiếu bảo hành | Giữ dạng công cụ in; liên kết khách, sản phẩm, ngày bán |
| `tem-bac.html` | Tạo/in tem bạc | Giữ dạng công cụ in độc lập |
| `tinh-toan-anh-sang.html` | Dự toán chiếu sáng | Giữ dạng công cụ tính độc lập; kết quả có thể chuyển sang báo giá |
| `tra-cuu.html` | Tra cứu kiến thức/hỏi đáp | Tách tra cứu kiến thức và tra cứu giá; giá phải có nguồn và ngày cập nhật |
| `chatbot.html` | Chatbot AI | Tách riêng; không cho chatbot ghi dữ liệu CRM khi chưa có kiểm soát |
| `tdl-config.js` | Địa chỉ API và bộ nhớ đệm dùng chung | Chuẩn hoá thành một lớp gọi API duy nhất, không chứa bí mật, có đăng nhập phiên |

## Đã đọc Apps Script hiện tại

### Điểm tốt cần giữ

- Một router hợp nhất cho đơn hàng, báo giá, CRM, chăm sóc và xuất xưởng.
- Chuẩn hoá số điện thoại làm khóa liên kết khách hàng.
- Ghi đơn/báo giá xong cập nhật CRM ngay.
- Có chuẩn hoá giá vốn, công nợ, phân luồng chăm sóc và bootstrap có bộ nhớ đệm.
- Có bản vá ghi theo lô để dựng lại CRM nhanh hơn.
- Cập nhật đơn bán giữ lại số đã thu, tránh form ghi đè công nợ.

### Điểm phải sửa khi làm chuẩn từ đầu

1. **Chưa có xác thực thật.** Token đang trống/bị chú thích và chỉ dự kiến bảo vệ một số action v2. Các lệnh đọc, thêm, sửa, xoá đơn/báo giá cần PIN phía máy chủ.
2. **Hàm trùng tên.** `sh`, `docAll`, `toRow`, `ghiDongCRM`, `taoViecChamSoc`, `B2_DungLaiCRM` được định nghĩa lại ở cuối file và dựa vào hàm sau ghi đè hàm trước. Bản chuẩn chỉ giữ một định nghĩa cho mỗi hàm.
3. **Schema chưa khớp.** Cột `KhachHang` trong Sheet thực tế khác schema trong code; `DonHang` thiếu một số cột công nợ/giá vốn trong định nghĩa gốc. Bản sao phải có một schema duy nhất và bước chuyển đổi dữ liệu rõ ràng.
4. **Thiếu kiểm tra dữ liệu phía máy chủ.** Cần chặn loại đơn sai, số tiền âm, thiếu ngày, thiếu khách/NCC, trùng mã và đã trả NCC nhưng thiếu ngày trả.
5. **Thiếu khóa ghi đồng thời** cho thêm/sửa/xoá/thu tiền. Hai người ghi cùng lúc có thể ghi đè nhau.
6. **Xoá vật lý** làm mất dấu vết. Bản chuẩn dùng xoá mềm và nhật ký.
7. **Chưa có sổ thanh toán riêng.** Chỉ lưu tổng đã thu và ngày thu cuối nên dòng tiền theo tháng chưa chính xác khi khách trả nhiều lần. Cần tab `ThanhToan` ghi từng lần thu/trả.
8. **Trigger đêm trùng.** Có lịch dựng CRM lúc 1 giờ và lịch v2 lúc 2 giờ lại gọi dựng CRM. Bản chuẩn chỉ giữ một lịch đêm.
9. **Đọc toàn bộ Sheet nhiều lần.** Cần bộ nhớ đệm ngắn, chỉ trả cột cần thiết và tránh định dạng lại cả cột trong mỗi lệnh.
10. **Bí mật nằm trong code/giao diện.** Sheet ID, địa chỉ API và thông tin thanh toán không nên nằm trong repo công khai. Cấu hình nhạy cảm đưa vào Script Properties.

## Schema chuẩn của bản sao

- `DonHang`: đơn bán, nhập, trả hàng, chi phí; có đã thu, trạng thái thu, ngày thu cuối, ngày trả NCC, nguồn giá vốn và xoá mềm.
- `ThanhToan`: từng lần thu khách/trả NCC để tính dòng tiền đúng ngày.
- `BaoGia`: báo giá, hợp đồng, xuất kho.
- `KhachHang`: hồ sơ khách theo số điện thoại chuẩn hoá.
- `ChamSoc`: việc chăm sóc, ưu tiên, ngày cần làm, trạng thái.
- `XuatXuong`: chứng nhận xuất xưởng.
- `NhatKy`: ai/lệnh nào đã ghi dữ liệu, thời gian và kết quả.

## Lộ trình chuyển đổi an toàn

1. **Bản sao giao diện:** đã có dashboard chuẩn, nhập đơn lưu thử và ghi vào Apps Script sao bằng PIN.
2. **Sheet sao + Apps Script sao:** Tuấn tạo bản sao, đặt PIN, deploy Web App riêng.
3. **Kiểm thử:** thêm/sửa/xoá mềm đơn nhập, bán, trả, chi phí; thu tiền nhiều lần; trả NCC; báo giá; chăm sóc; xuất xưởng.
4. **Đối chiếu số:** doanh thu, lợi nhuận, đã thu, dòng tiền, công nợ, hàng tồn khớp Sheet sao.
5. **Chuyển từng module:** CRM trước, sau đó báo giá/chăm sóc/xuất xưởng; công cụ in giữ nguyên giao diện quen thuộc.
6. **Đưa vào thật:** sao lưu Sheet/repo gốc, đổi địa chỉ API sang bản chuẩn, theo dõi nhật ký và số liệu trong tuần đầu.

Không thay hệ gốc khi chưa qua bước kiểm thử trên bản sao.
