# Hướng Dẫn Xuất & Cài Đặt File APK Android

Dự án Android gốc đã được đóng gói sẵn bằng **Capacitor** trong thư mục `android/` với đầy đủ cấu hình:
- Tên ứng dụng: **Chicken Revolution: Warrior** (`com.chickenrevolution.warrior`)
- Khóa màn hình ngang 2 chiều (`sensorLandscape`), tự ẩn thanh hệ thống toàn màn hình (hỗ trợ tai thỏ/camera đục lỗ).
- Chơi offline toàn bộ 128 màn & Đấu Trường Vô Tận (tài nguyên đóng gói sẵn trong APK).
- Tự kết nối chế độ **Co-op 2–4 người** tới máy chủ Render (`https://chicken-revolution-coop.onrender.com`).

## Cách 1: Tự động tạo APK bằng GitHub Actions (Không cần cài Android Studio)

1. Đẩy toàn bộ mã nguồn dự án này lên kho chứa **GitHub** của bạn (nhánh `main`).
2. Vào kho GitHub → mở tab **Actions**.
3. Chọn workflow **Build Android APK** (nếu chưa tự chạy thì bấm **Run workflow**).
4. Chờ khoảng 3–5 phút để hệ thống hoàn tất biên dịch.
5. Bấm vào lượt chạy màu xanh → kéo xuống mục **Artifacts** → tải **`chicken-revolution-warrior-debug-apk`**.
6. Giải nén file tải về để lấy **`app-debug.apk`**, chép vào điện thoại Android và mở để cài đặt (cho phép *"Cài đặt ứng dụng không rõ nguồn gốc"* nếu máy hỏi).

> **Lưu ý khi đổi máy chủ Co-op sau này:** Sửa giá trị `VITE_COOP_SERVER_URL` trong `.github/workflows/build-android.yml` rồi chạy lại workflow.

## Cách 2: Mở bằng Android Studio (Xuất APK / AAB phát hành lên Google Play)

1. Cài **Node.js 22+**, **JDK 21** và **Android Studio** trên máy tính.
2. Chạy lệnh trong thư mục dự án:
   ```bash
   npm install
   npm run android:sync
   npm run android:open
   ```
3. Trong Android Studio:
   - Chạy thử / xuất APK debug: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
   - Xuất bản phát hành chính thức có ký số (APK hoặc AAB cho Google Play): **Build → Generate Signed Bundle / APK...**.
