# tinc2 - Cổng Ôn Tập Tin học THCS (Khối 8 & 9)

Kho khởi tạo dành cho repo `dluu545-tech/tinc2`.

## Cách upload lên GitHub (trực tiếp trên web)
1. Giải nén file `tinc2-portal-starter.zip` ra máy.
2. Vào repo `https://github.com/dluu545-tech/tinc2` -> bấm **uploading an existing file**.
3. Kéo thả toàn bộ các thư mục (`config`, `core`, `data`, `modules`, `apps-script`) và `index.html`, `README.md` vào (không kéo thư mục bọc ngoài nếu muốn nằm ngay gốc repo).
4. Bấm **Commit changes**.

## Cấu hình cần cập nhật trước khi chạy thật
- `config/firebase-config.js`: dán cấu hình Web App từ Firebase Console.
- `config/app-config.js`: điền URL Web App Google Apps Script và `API_TOKEN`.
- `apps-script/Code.gs`: kiểm tra `SPREADSHEET_ID` và `API_TOKEN` khớp với `app-config.js`.
