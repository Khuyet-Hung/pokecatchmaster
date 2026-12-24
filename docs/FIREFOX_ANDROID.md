# Firefox trên Android

## Dùng chung source

Các tệp HTML/CSS/JS trong `extension/` là source duy nhất cho Chrome/Edge và Firefox.
`tools/build-extension.cjs` sinh hai thư mục độc lập trong `dist/`, chỉ đổi manifest:

- Chrome/Edge: `background.service_worker` nạp cùng các dependencies bằng `importScripts()`.
- Firefox: `background.scripts` nạp dependencies theo thứ tự trước `background.js`.
- Các entrypoint chọn `globalThis.browser || globalThis.chrome` để dùng Promise đúng nền tảng.
- Firefox giữ nguyên host permissions và content scripts trên hai tên miền PokeCatch.

Chỉ các tệp runtime được entrypoint sử dụng mới được đóng gói. Snapshot cho công cụ seed
`tools/community-reference.js` và các icon cũ không được đưa vào extension. Gói phát hành nằm riêng
ở `releases/chrome/` và `releases/firefox/`; các thư mục cài đặt `dist/chrome/` và `dist/firefox/`
không chứa gói hoặc thư mục của trình duyệt còn lại.

Firefox PC cần phiên bản 140+, Android cần 142+ để hỗ trợ khai báo dữ liệu khi cài đặt.
ID extension cố định là `poke-catch-master@pokecatchmaster`; giữ nguyên ID khi cập nhật
để tránh tạo extension mới và mất dữ liệu cục bộ của bản đã cài.

## Build và kiểm tra

```sh
npm ci
npx playwright install firefox
npm test
npm run build
npm run lint:firefox
```

Kết quả: `releases/firefox/poke-catch-master-1.2.1-firefox-unsigned.xpi` và `dist/firefox/`.
Gói Chrome/Edge được tạo riêng, không chứa metadata dành cho Firefox.
Các tệp runtime được sao chép từ cùng source, không có bản logic game riêng cho mobile.

## Cài bản 1.2.0 đã ký

Gói đã nhận từ Mozilla: `releases/firefox/poke-catch-master-1.2.0-firefox-signed.xpi`.
Nội dung runtime và manifest đã được đối chiếu với source 1.2.0. Gói được sao chép nguyên vẹn,
có metadata chữ ký Mozilla và checksum SHA-256 đi kèm; Firefox xác minh chữ ký khi cài đặt.

Gửi gói này cùng `releases/firefox/HUONG_DAN_CAI_DAT.txt` cho người dùng. Không giải nén
hay thay đổi nội dung XPI đã ký. Không gửi gói source hoặc unsigned làm bản cài dùng lâu dài.

Trên Android (Firefox 142+):

1. Lưu XPI vào điện thoại.
2. Mở Firefox → Cài đặt → Giới thiệu Firefox.
3. Chạm logo Firefox 5 lần liên tiếp để mở menu ẩn.
4. Quay lại Cài đặt → **Install Extension from File / Cài đặt tiện ích từ tập tin**.
5. Chọn XPI, bấm **Add / Thêm** và xác nhận quyền.

Trên PC (Firefox 140+): mở `about:addons` → bánh răng → **Cài đặt tiện ích từ tập tin**,
chọn XPI rồi bấm **Thêm**.

Sau khi cài, mở PokeCatch trong chính Firefox đó, vào game rồi mở tiện ích và bấm Đồng bộ.
Xem [hướng dẫn cài từ tệp của Mozilla](https://extensionworkshop.com/documentation/publish/install-self-distributed/).

## Cài tạm để phát triển

Trên Firefox PC, mở `about:debugging#/runtime/this-firefox`, chọn **Load Temporary Add-on**
và chọn `dist/firefox/manifest.json`. Bản cài tạm mất sau khi khởi động lại trình duyệt.

Trên Android:

1. Cài Firefox 142+ và Android Platform Tools (`adb`) trên PC.
2. Bật USB debugging của Android và Remote debugging via USB trong Firefox.
3. Kết nối điện thoại, chấp nhận yêu cầu USB debugging và chạy `adb devices` để lấy mã thiết bị.
4. Chạy từ thư mục dự án, thay `DEVICE_ID` bằng mã vừa nhận:

```sh
npx web-ext run --source-dir dist/firefox --target firefox-android --adb-device DEVICE_ID --firefox-apk org.mozilla.firefox
```

Đây là bản cài tạm phục vụ debug, không thay thế bản đã ký dùng lâu dài.
Không dùng profile Firefox cá nhân trên PC để tự động hóa kiểm thử.

## Cài dùng lâu dài

Firefox release/beta yêu cầu chữ ký Mozilla. Đổi đuôi ZIP thành XPI không tạo chữ ký.

1. Đăng nhập [AMO Developer Hub](https://addons.mozilla.org/developers/).
2. Gửi gói unsigned ở trên và chọn phát hành qua addons.mozilla.org hoặc tự phân phối (unlisted).
3. Khai báo tương thích Android, cung cấp mô tả và thông tin quyền riêng tư bên dưới khi gửi xét duyệt.
4. Sau khi Mozilla ký: cài qua trang AMO nếu phát hành công khai; nếu tự phân phối, dùng gói đã ký
   và cơ chế cài từ tệp của phiên bản Firefox Android đang sử dụng.

Không có tài khoản hay API key AMO được lưu trong repository. Build local không tự gửi gói
lên Mozilla và không công khai bản phát hành.

## Dữ liệu và quyền

- Extension đọc khóa `gachamon-save-v1` trong tab game để tạo bản tóm tắt Pokémon,
  tiến độ và Mega Stone. Raw save và token/tài khoản game không được gửi đến Supabase.
- Dữ liệu tiến độ, cài đặt và danh tính cộng đồng lưu riêng trong từng trình duyệt/thiết bị;
  cài Firefox không tự chuyển save từ Chrome hoặc đồng bộ dữ liệu PC sang điện thoại.
- Cộng đồng dùng phiên Supabase ẩn danh. Khi người dùng chủ động đăng đội hình, sửa ghi chú,
  đánh giá hoặc báo cáo, extension gửi nội dung tương ứng và thông tin xác thực phiên ẩn danh
  đến project Supabase đã cấu hình. Đọc cộng đồng không tự tạo danh tính.
- Manifest Firefox khai báo `authenticationInfo` cho phiên cộng đồng và `personalCommunications`
  cho nội dung cộng đồng được gửi. Đây không phải quyền đọc tài khoản game.
- Ảnh và dữ liệu game công khai được tải từ tên miền game; script tải về được phân tích như văn bản,
  không thực thi. Không có telemetry bổ sung trong bản Firefox.

## Kiểm tra trên điện thoại trước khi phát hành

1. Mở PokeCatch trong **chính Firefox đã cài extension**, vào game và mở extension từ menu Extensions.
2. Chờ khoảng 30 giây hoặc bấm Đồng bộ. Kiểm tra Pokémon, Mega Stones và map đã mở.
3. Thay đổi tiến độ trong game, mở lại dashboard và đồng bộ; xác nhận dữ liệu mới xuất hiện.
4. Đóng tab game rồi đồng bộ: app phải báo chưa đồng bộ được và giữ bản tóm tắt trước đó.
5. Thử các trang, tìm kiếm, ghim, giao diện tối và hộp thoại ở màn hình dọc/ngang.
6. Thử cộng đồng và nhắc giờ trên thiết bị thử nghiệm. Android có thể tạm dừng trình duyệt khi chạy nền;
   không đảm bảo nhắc giờ đúng phút khi ứng dụng bị hệ điều hành dừng.

Kiểm thử tự động gồm logic đồng bộ qua API Firefox, nền event page, quyền truy cập cộng đồng,
và giao diện bằng engine Firefox ở viewport 320–1366px. Viewport điện thoại trên PC không thay thế
kiểm thử Firefox Android và thông báo trên thiết bị thật.

Tài liệu Mozilla: [phát triển trên Android](https://extensionworkshop.com/documentation/develop/developing-extensions-for-firefox-for-android/),
[ký và phân phối](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/),
[khai báo dữ liệu](https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/).
