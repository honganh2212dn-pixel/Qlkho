# FASHION BUSINESS PRO

Ứng dụng quản lý cửa hàng thời trang mới, độc lập với các dự án trước.

## Tính năng trong bản khởi tạo
- Danh mục sản phẩm: tên, mã, loại, size, màu, giá nhập, giá bán, tồn đầu kỳ.
- Ghi nhận nhập hàng và bán hàng; tự tính tồn kho; chặn bán vượt tồn.
- Giá bán đề xuất theo giá nhập + chi phí phụ + biên lợi nhuận mục tiêu.
- Chi phí cố định, biến đổi và khấu hao theo số tháng.
- Báo cáo doanh thu, giá vốn, chi phí, lợi nhuận và điểm hòa vốn theo tháng.
- Lưu cục bộ, PWA cache cơ bản, xuất CSV, sao lưu/khôi phục JSON.
- API đăng ký/đăng nhập và đồng bộ dữ liệu qua máy chủ SQLite.
- Có cấu hình Capacitor để đóng gói Android.

## Chạy thử trên máy tính
Yêu cầu Node.js 20+.
```bash
npm install
cp .env.example .env
# Sửa JWT_SECRET thành chuỗi bí mật dài
npm start
```
Mở http://localhost:3000

## Triển khai web
Đưa toàn bộ mã nguồn lên máy chủ Node.js hỗ trợ lưu trữ bền vững. Cấu hình:
- `PORT`: cổng do nền tảng cấp.
- `JWT_SECRET`: chuỗi ngẫu nhiên dài, bắt buộc thay giá trị mẫu.
- Bảo đảm thư mục `data/` và file `fashion.sqlite` được lưu bền vững.
- Bật HTTPS trước khi sử dụng dữ liệu thật.
- Sao lưu `data/fashion.sqlite` định kỳ.

## Đóng gói APK Android
Cần máy tính có Node.js, Android Studio và Android SDK:
```bash
npm install
npx cap add android
npx cap sync android
npx cap open android
```
Trong Android Studio chọn Build > Generate Signed Bundle / APK > APK.
Để APK đồng bộ cloud với website, cấu hình địa chỉ API production HTTPS trong `public/app.js` thay `const API="/api"` bằng URL máy chủ, đồng thời cấu hình CORS trên server cho domain của app. Khi dùng Capacitor, cần kiểm thử trên thiết bị thật và thiết lập URL API chính xác.

## Lưu ý dữ liệu / đồng bộ
Bản khởi tạo hiện lưu local trên trình duyệt và có API cloud. Cơ chế đồng bộ hiện tại là bản nền tảng ban đầu, ưu tiên giữ dữ liệu local và bổ sung bản ghi từ cloud; chưa phải hệ thống đồng bộ xung đột nhiều thiết bị hoàn chỉnh. Trước khi vận hành cửa hàng thật cần nâng cấp đồng bộ theo phiên bản từng bản ghi, xử lý xóa đồng bộ, phân quyền, kiểm thử phục hồi và sao lưu tự động.
