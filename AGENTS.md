# Quy tắc dành cho agent

Áp dụng cho toàn bộ repository. Đọc tệp này trước khi sửa mã hoặc tài liệu.

## Viết README

- Viết bằng tiếng Việt, ngắn gọn, dành cho người cài và sử dụng Poke catch master.
- Giữ README tập trung vào **Cài đặt**, cách bắt đầu sử dụng và **Lịch sử cập nhật**. Không tự thêm các phần kiến trúc, cấu trúc source, quy trình build/test, log kiểm thử hoặc báo cáo công việc của agent; đặt nội dung kỹ thuật trong `docs/` và liên kết khi cần.
- Hướng dẫn cài đặt phải phân biệt Chrome/Edge PC, Firefox PC và Firefox Android. Giữ rõ loại gói ZIP/XPI, cách cập nhật và giới hạn nền tảng có liên quan.
- Chỉ mô tả chức năng đã có. Không tự thêm lời quảng cáo, cam kết, mức tương thích hoặc kết quả kiểm thử chưa được xác minh.
- Phân biệt phiên bản mã nguồn, gói build local và bản đã phát hành/đã ký. Build thành công không có nghĩa đã được Mozilla ký hoặc đã phát hành. Không sửa lịch sử phiên bản cũ để mô tả thay đổi mới; ghi thay đổi chưa phát hành trong mục riêng nếu cần.
- Khi thay đổi phiên bản hoặc hướng dẫn tải, đối chiếu `manifest.json`, `package.json` và gói phát hành thực tế. Kiểm tra đích liên kết có thể truy cập từ GitHub; tệp chỉ tồn tại local trong `releases/` bị gitignore không phải là tệp đã được đưa lên GitHub.
- Không thay toàn bộ README chỉ để bổ sung một tính năng. Giữ hướng dẫn còn đúng và lịch sử cập nhật hiện có, chỉ sửa phần liên quan.

## Tính năng mới phải được kiểm tra trên Firefox

- Chrome/Edge và Firefox dùng chung source tại thư mục gốc. Không tạo bản logic riêng cho Firefox/mobile hoặc sửa trực tiếp `dist/` để xử lý tính năng.
- Mỗi tính năng mới hoặc thay đổi hành vi phải được kiểm tra trên **engine Firefox thật**. Chỉ chạy Chrome/Chromium, giả lập `browser` trong unit test, thay user agent hoặc đổi viewport không đủ để kết luận tương thích Firefox.
- Dùng Playwright Firefox trong `tests/firefox-ui.test.cjs` cho luồng dashboard/popup. Bổ sung hoặc điều chỉnh kiểm thử có ý nghĩa để thực hiện luồng mới, xác nhận kết quả và kiểm tra lỗi JavaScript. Với tính năng nền, kiểm tra thêm API `browser`, background scripts, content scripts và permissions có liên quan.
- Với thay đổi giao diện, xem giao diện render và thao tác trên Firefox ở kích thước điện thoại 320, 360, 390px, một kích thước ngang và desktop. Kiểm tra vùng chạm, tràn ngang, tìm kiếm/bộ lọc, menu và hộp thoại thuộc phạm vi thay đổi; bao gồm trạng thái thiếu dữ liệu khi phù hợp.
- Trước khi kết luận tính năng đã hoàn tất, chạy:

  ```sh
  npm test
  npm run build
  npm run lint:firefox
  ```

  Bản build Firefox phải vượt qua lint với `--warnings-as-errors` như cấu hình trong `package.json`. Xử lý lỗi liên quan đến thay đổi trước khi bàn giao; không bỏ hoặc làm yếu kiểm thử chỉ để có kết quả đạt.
- Với thay đổi chỉ ở tài liệu/rule, kiểm tra nội dung và diff; không cần chạy lại toàn bộ build/test.
- Firefox desktop với viewport điện thoại không thay thế Firefox Android thật. Khi có thiết bị thử nghiệm, kiểm tra cài đặt, đồng bộ và luồng bị ảnh hưởng theo `docs/FIREFOX_ANDROID.md`, đặc biệt với thay đổi riêng Android hoặc trước phát hành.
- Nếu thiếu engine Firefox hoặc thiết bị Android, hoàn thành các kiểm tra còn chạy được và ghi rõ phần bị chặn/chưa kiểm tra cùng nguyên nhân. Không báo đã kiểm thử Firefox/Android khi chưa thực hiện, không dùng profile cá nhân để tự động hóa.
- Báo cáo bàn giao phải nêu ngắn gọn kiểm tra đã chạy, kết quả và giới hạn còn lại.

## Chạy lệnh và bảo toàn thay đổi

- Dùng RTK cho lệnh shell được hỗ trợ; trên máy hiện tại có tại `C:/Users/phiph/.local/bin/rtk.exe`. Đọc `C:/Users/phiph/.codex/RTK.md` khi tệp có sẵn và dùng `rtk --help` nếu chưa rõ lệnh được hỗ trợ.
- Nếu RTK thiếu hoặc lỗi, nêu blocker cụ thể và dùng fallback có phạm vi phù hợp. Dùng `rtk recall` để lấy lại output bị lược bỏ; chỉ bypass/raw khi lệnh không được hỗ trợ hoặc cần output nguyên vẹn. Không lọc MCP stdio qua RTK.
- Kiểm tra `git status` trước khi sửa; bảo toàn thay đổi có sẵn ngoài phạm vi yêu cầu.
- Không đưa `node_modules/`, `dist/`, `releases/`, ảnh hoặc output kiểm thử vào commit mã nguồn. Không đưa token, khóa bí mật, profile trình duyệt hay dữ liệu game cá nhân vào repository.
