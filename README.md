# CRM Thành Đạt LED — Bản sao chuẩn hoá

Bản sao độc lập để kiểm thử, không sửa hệ gốc tại `quanly.thanhdatled.com`.

## Kiến trúc

- `index.html`: giao diện CRM chuẩn hoá, dashboard, nhập đơn Nhập/Bán/Trả/Chi phí, công nợ, dữ liệu cần bổ sung và hướng dẫn trong giao diện.
- `apps-script-Code.gs`: backend Apps Script bản sao, đăng nhập PIN phía máy chủ, khóa ghi, kiểm tra dữ liệu, xoá mềm, nhật ký và sổ thanh toán.
- Google Sheet sao: dữ liệu kiểm thử, tách hoàn toàn khỏi Sheet gốc.
- `HUONG_DAN_SU_DUNG.md`: hướng dẫn sử dụng và chuẩn vận hành.
- `KIEN_TRUC_CHUAN_TU_DAU.md`: bản đồ toàn bộ module, lý do chọn GitHub + Apps Script + Sheet và lộ trình chuyển đổi.

## Nguyên tắc bảo mật

- Không đưa PIN, token, Sheet ID thật hoặc số tài khoản vào repo.
- Cấu hình nhạy cảm nằm trong Apps Script Properties của bản sao.
- Chỉ bật ghi khi đã xác nhận địa chỉ Apps Script là bản sao, không phải hệ gốc.
- Repo sao để riêng tư trong giai đoạn kiểm thử.
