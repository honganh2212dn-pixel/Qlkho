# SII SHOP

Ứng dụng web quản lý cửa hàng đồ second hand. Đây là dự án mới độc lập, không dùng chung mã nguồn hoặc dữ liệu với Quanlykho.

## Tính năng trong bản khởi tạo
- Dashboard doanh thu, lãi gộp, tồn kho và lợi nhuận tạm tính.
- Danh mục sản phẩm, SKU, thương hiệu, size, màu, tình trạng, giá vốn, giá bán, số lượng.
- Chụp ảnh sản phẩm bằng camera điện thoại hoặc chọn ảnh từ thư viện.
- Nhập nguyên kiện: tổng giá mua + vận chuyển + xử lý được chia đều cho toàn bộ số món nhận về, bao gồm món hỏng. Hàng tốt vào tồn kho; phần vốn của hàng hỏng được ghi thành mất vốn riêng.
- Nhập lẻ với giá vốn riêng.
- Bán hàng, trừ tồn kho và tính lãi gộp.
- Ghi nhận chi phí và báo cáo theo khoảng ngày.
- Sao lưu dữ liệu ra JSON.
- Giao diện responsive, có PWA để cài lên màn hình chính.

## Chạy thử trên máy tính
Yêu cầu Node.js 20 trở lên.

```bash
npm install
npm start
```

Mở `http://localhost:3000`.

## Deploy Railway
1. Tạo repository GitHub mới, ví dụ `SII-SHOP` và tải toàn bộ nội dung thư mục này lên root.
2. Tạo Railway project từ repository.
3. Thêm persistent volume và mount tại `/data`.
4. Thêm biến môi trường `DATA_DIR=/data`.
5. Railway tự dùng lệnh `npm start`; cổng lấy từ biến `PORT`.

Cơ sở dữ liệu SQLite và ảnh upload được lưu trong `DATA_DIR`. Không deploy dữ liệu thật nếu chưa gắn persistent volume và kiểm tra backup.

## Lưu ý bản 1.0
Đây là bản MVP khởi tạo để chạy thử và kiểm tra nghiệp vụ. Chưa có đăng nhập/phân quyền nhân viên, đồng bộ đa cửa hàng, sửa/xóa giao dịch, in hóa đơn hoặc đóng gói APK. Dữ liệu được lưu ở máy chủ SQLite; cần bảo vệ URL quản trị và bổ sung xác thực trước khi dùng kinh doanh thực tế. Tệp JSON backup có thể tải từ nút mũi tên trên thanh đầu trang.
