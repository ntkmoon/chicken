# Hướng Dẫn Xuất & Cập Nhật File APK Android (Không Xung Đột Gói)

Dự án Android gốc đã được đóng gói sẵn bằng **Capacitor** trong thư mục `android/`:
- Tên ứng dụng: **Chicken Revolution: Warrior** (`com.chickenrevolution.warrior`)
- Khóa màn hình ngang 2 chiều (`sensorLandscape`), ẩn thanh hệ thống toàn màn hình.
- Chơi offline 128 màn & Đấu Trường Vô Tận; kết nối **Co-op 2–4 người** tới máy chủ Render (`https://chicken-revolution-coop.onrender.com`).
- **Tự động tăng `versionCode`** mỗi lần GitHub Actions build (`100 + run_number`).
- **Hỗ trợ khóa ký cố định** qua GitHub Secrets để mọi bản cập nhật sau cài đè 1 chạm, giữ nguyên dữ liệu chơi.

---

## 1. Thiết lập khóa ký cố định 1 lần (hết lỗi xung đột gói vĩnh viễn)

Trên máy tính (đã cài JDK 21), chạy lệnh sau để tạo 1 file khóa ký cố định:

```bash
keytool -genkeypair -v \
  -keystore crw-signing.jks \
  -alias crwkey \
  -keyalg RSA -keysize 2048 -validity 10000
```

*(Tự đặt mật khẩu dễ nhớ và giữ file `crw-signing.jks` an toàn — **không** tải file này lên kho GitHub công khai.)*

Sau đó mã hóa file sang Base64:
- **Windows (PowerShell):**
  ```powershell
  [Convert]::ToBase64String([IO.File]::ReadAllBytes("crw-signing.jks")) | Set-Clipboard
  ```
- **macOS / Linux:**
  ```bash
  base64 -w 0 crw-signing.jks
  ```

Vào kho **GitHub → Settings → Secrets and variables → Actions → New repository secret**, thêm 4 mục:
1. `ANDROID_KEYSTORE_BASE64`: chuỗi Base64 vừa sao chép.
2. `ANDROID_KEYSTORE_PASSWORD`: mật khẩu keystore vừa đặt.
3. `ANDROID_KEY_ALIAS`: `crwkey`
4. `ANDROID_KEY_PASSWORD`: mật khẩu key (thường giống mật khẩu keystore).

Từ bây giờ, mỗi lần chạy workflow **Build Android APK**, file APK sẽ luôn dùng **cùng 1 chữ ký số**, có **`versionCode` cao hơn**, và hiển thị đúng số **`V1.0.x`** trên góc phải màn hình chính!

> **Cách kiểm tra chắc chắn đã hết lỗi xung đột gói:** Mở kết quả run trên **GitHub → Actions → Build Android APK** và xem bảng **Kết quả build APK** ở cuối trang:
> - Nếu thấy ✅ **Khóa cố định** và **Vân tay SHA-256** giống hệt nhau giữa 2 lần build → cài đè cập nhật 100% thành công.
> - Nếu thấy ⚠️ **Khóa tạm ngẫu nhiên** → nghĩa là bạn chưa nhập đủ 4 GitHub Secrets ở trên nên bản APK vẫn bị Android báo xung đột gói.

---

## 2. Cứu vàng & màn đã mở từ bản APK GitHub Actions cũ (chỉ làm 1 lần)

Vì bản APK cũ trên điện thoại được ký bằng khóa tạm ngẫu nhiên của GitHub trước đây, bạn **bắt buộc phải gỡ bản cũ đúng 1 lần duy nhất** trước khi cài bản dùng khóa cố định mới.

Nếu muốn giữ lại toàn bộ dữ liệu cũ (nhờ bản cũ là APK debug nên `adb` có thể trích xuất được):
1. Bật **Gỡ lỗi USB** trên điện thoại rồi cắm cáp vào máy tính.
2. Sao lưu thư mục dữ liệu WebView ra máy tính:
   ```bash
   adb exec-out "run-as com.chickenrevolution.warrior tar -cf - app_webview/Default/Local\ Storage" > crw-save-backup.tar
   ```
3. Gỡ bản app cũ trên điện thoại → cài file APK mới vừa build (có khóa cố định).
4. Mở app mới 1 lần rồi đóng hẳn lại (để Android tạo sẵn thư mục ứng dụng).
5. Nạp lại dữ liệu vào app mới:
   ```bash
   cat crw-save-backup.tar | adb shell "run-as com.chickenrevolution.warrior tar -xf -"
   ```
6. Mở lại game — toàn bộ vàng, màn đã mở và trang bị sẽ còn nguyên!

*(Từ bản mới này trở đi, bạn cũng có nút **Dữ liệu** ngay góc trên trái màn hình Sảnh để sao chép mã sao lưu `CRW1:...` hoặc xuất file JSON bất cứ lúc nào.)*

---

## 3. Mở bằng Android Studio (tùy chọn)

```bash
npm install
npm run android:sync
npm run android:open
```

Để build từ Android Studio cài đè được lên APK từ GitHub Actions, đặt biến môi trường `SIGNING_STORE_FILE`, `SIGNING_STORE_PASSWORD`, `SIGNING_KEY_ALIAS`, `SIGNING_KEY_PASSWORD` trỏ tới cùng file `crw-signing.jks` (hoặc thêm vào `~/.gradle/gradle.properties`).
