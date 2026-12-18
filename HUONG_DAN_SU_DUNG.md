# CRM Thành Đạt LED — Bản sao chuẩn hoá

## Nguyên tắc an toàn

- Đây là **bản sao để Tuấn duyệt**, không sửa repo gốc, Sheet gốc hay website `quanly.thanhdatled.com`.
- Đơn mới mặc định chỉ lưu thử trên trình duyệt. Chỉ ghi thật khi Tuấn bật ghi vào Apps Script bản sao bằng PIN và xác nhận đó không phải hệ gốc.
- Không dán địa chỉ Apps Script, mật khẩu, PIN hay token vào chat.
- Khi đưa vào sử dụng thật: tạo Sheet sao và Apps Script sao, đặt PIN/đăng nhập phía máy chủ, kiểm thử trên bản sao trước khi thay hệ gốc.

## Cách dùng nhanh

1. Mở `index.html`.
2. Xem **Tổng quan**: chọn Hôm nay, Tháng này, Tháng trước, Năm nay, Tất cả hoặc khoảng ngày tự chọn.
3. Nhìn 4 số chính: doanh thu, lợi nhuận, biên lợi nhuận, đã thu thực tế.
4. Xem **Cần xử lý trước**: khách còn nợ, nợ nhà cung cấp, dữ liệu còn thiếu.
5. Bấm dấu **?** trên thẻ số liệu để xem công thức.
6. Vào **Đơn bán** hoặc **Nhập hàng** để tìm theo mã đơn, khách, nhà cung cấp hoặc sản phẩm.
7. Vào **Công nợ** để xem khách nợ mình và mình nợ nhà cung cấp.
8. Vào **Dữ liệu cần bổ sung** để biết dòng nào thiếu ngày, thiếu đã thu hoặc thiếu trạng thái thanh toán.
9. Vào **Chuẩn CRM** để xem quy ước trạng thái, trường bắt buộc và công thức dùng chung.
10. Bấm **+ Thêm đơn** để nhập Nhập hàng, Bán hàng, Trả hàng hoặc Chi phí. Mỗi loại có hướng dẫn ngắn ngay trong biểu mẫu.
11. Bấm **Hướng dẫn** ở góc trên khi cần xem lại cách dùng.

## Nối dữ liệu thật chỉ đọc

1. Bấm **Nối dữ liệu**.
2. Dán địa chỉ Apps Script hiện tại vào ô kết nối.
3. Bấm **Tải dữ liệu chỉ đọc**.
4. Kiểm tra số dòng đã tải và đối chiếu tháng gần nhất.
5. Muốn quay lại dữ liệu mẫu, bấm **Dùng dữ liệu mẫu**.

Địa chỉ kết nối chỉ lưu trên trình duyệt đang dùng. Bản sao chỉ gọi lệnh đọc danh sách đơn.

## Chuẩn trạng thái

### Đơn bán

- **Chờ xử lý**: chưa giao/xử lý xong.
- **Hoàn thành**: đã giao/xử lý xong. Không tự hiểu là khách đã trả đủ.
- **Đã huỷ**: không tính doanh thu, lợi nhuận hay công nợ.

### Khách thanh toán

- **Chưa thu**
- **Thu một phần**
- **Đã thu đủ**

Luôn ghi số **đã thu thực tế** và ngày thu gần nhất.

### Trả nhà cung cấp

- **Chưa trả**: tính vào nợ nhà cung cấp.
- **Đã trả**: phải ghi ngày trả thực tế.
- **Chưa rõ**: ô trạng thái đang trống; hệ tách riêng, không tự cộng vào nợ.

### Hàng nhập

- **Đã gắn đơn bán**
- **Chưa bán**: tính vào hàng tồn.

## Chuẩn công thức

- **Lợi nhuận** = doanh thu − giá vốn hàng đã bán − chi phí vận hành − tiền trả khách.
- **Khách còn nợ** = doanh thu đơn bán − đã thu thực tế.
- **Dòng tiền trong kỳ** = đã thu trong kỳ − đã trả nhà cung cấp trong kỳ − chi phí trong kỳ − trả khách trong kỳ.
- **Nợ nhà cung cấp** = đơn nhập ghi rõ chưa trả.
- **Hàng tồn** = đơn nhập chưa gắn đơn bán.
- **Tổng nhập trong kỳ** khác **giá vốn hàng đã bán**. Hai số chỉ bằng nhau khi hàng nhập trong kỳ được bán hết trong kỳ.
- Biểu đồ chi phí vận hành không trộn giá vốn.

## Trường bắt buộc

### Đơn bán

Ngày bán, khách hàng, sản phẩm, số lượng, giá bán, giá vốn, tiền cọc/đã thu, trạng thái thanh toán.

### Đơn nhập

Ngày nhập, nhà cung cấp, hàng hoá, số lượng, đơn giá/tổng tiền, trạng thái trả nhà cung cấp. Nếu đã trả, bắt buộc có ngày trả.

### Chi phí

Ngày chi, hạng mục, số tiền, trạng thái đã chi/chưa chi.

## Nhịp kiểm tra

- **Hằng ngày:** đơn chờ, khách chưa thu, khoản nhà cung cấp sắp đến hạn.
- **Hằng tuần:** đối chiếu tiền thu/trả với ngân hàng; bổ sung dòng thiếu ngày và trạng thái.
- **Cuối tháng:** chốt doanh thu, lợi nhuận, dòng tiền, công nợ và hàng tồn.

## Việc cần làm trước khi thay hệ gốc

1. Tuấn duyệt giao diện, thuật ngữ và công thức trên bản sao.
2. Xác nhận ý nghĩa các dòng trạng thái nhà cung cấp đang trống.
3. Tạo Sheet sao và Apps Script sao.
4. Thêm đăng nhập/PIN phía máy chủ; không chỉ ẩn nút trên giao diện.
5. Chuyển repo/hosting sang riêng tư hoặc giới hạn quyền truy cập.
6. Kiểm thử thêm/sửa/xoá, thu tiền, trả nhà cung cấp và báo cáo tháng trên bản sao.
7. Sao lưu hệ gốc, rồi mới chuyển đổi theo lịch Tuấn duyệt.


## Kiến trúc đã chốt

Giữ giao diện web tĩnh trên GitHub Pages hoặc Cloudflare Pages, Apps Script làm API phía máy chủ và Google Sheet làm dữ liệu. Không chuyển toàn bộ giao diện vào Apps Script HtmlService. Chi tiết đọc toàn bộ repo, so sánh phương án và lộ trình chuyển đổi nằm trong `KIEN_TRUC_CHUAN_TU_DAU.md`. Backend bản sao nằm trong `apps-script-ban-sao/Code.gs`.
