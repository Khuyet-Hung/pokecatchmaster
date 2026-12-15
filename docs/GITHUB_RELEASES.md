# Build và tải gói trên GitHub

Workflow `.github/workflows/downloads.yml` chạy khi push vào `main` (nhánh mặc định hiện tại), hoặc chạy thủ công bằng **Actions → Build and publish downloads → Run workflow** trên nhánh mặc định. Nếu đổi tên nhánh mặc định, sửa bộ lọc `branches` trong workflow.

Workflow dùng Node 22, `npm ci`, cài engine Playwright Firefox, chạy `npm test`, `npm run build` và `npm run lint:firefox` (warnings-as-errors). Chỉ khi tất cả đạt mới tạo GitHub Release cho đúng commit. Không cần commit `dist/` hay `releases/`.

Mỗi lần chạy tạo tag riêng `build-<run number>-<attempt>` để giữ dấu vết commit, kèm ZIP Chrome, XPI Firefox **chưa ký**, hướng dẫn và SHA256SUMS. Tên asset cố định cho phép README dùng `/releases/latest/download/poke-catch-master-chrome.zip`. Bản build mới được đặt là latest; nếu kiểm tra thất bại, bản tải trước đó vẫn còn. Đây là bản build tự động từ source, không phải chứng nhận phát hành hay chữ ký Mozilla.

GitHub Actions phải được bật; job phát hành cần quyền `contents: write` từ `GITHUB_TOKEN` tích hợp. Chính sách tổ chức/repository có thể chặn quyền này. Không cần thêm PAT hay khóa Mozilla cho luồng build chưa ký.

## Firefox đã ký

Build không tạo chữ ký Mozilla. Gửi gói Firefox để Mozilla ký theo quy trình hiện có trong [FIREFOX_ANDROID.md](FIREFOX_ANDROID.md). Khi có XPI đã ký, tải nó lên **Assets** của một Release và đặt tên rõ phiên bản, ví dụ `poke-catch-master-1.2.1-firefox-signed.xpi`. Sau đó thay dòng Firefox trong bảng cài đặt README bằng link `/releases/download/<tag>/<tên-tệp-signed.xpi>` cụ thể; không dùng `latest` cho XPI đã ký vì bản build tự động tiếp theo có thể chưa được ký.

Tệp `releases/firefox/*-signed.xpi` chỉ tồn tại local chưa phải asset trên GitHub. Không tải file có hậu tố `unsigned` rồi đổi tên thành `signed`. Nếu repository bật immutable releases, đính kèm XPI vào một release mới theo quy trình draft rồi publish.

## Xác minh lần triển khai đầu

Sau khi push cấu hình, xem Actions chạy thành công rồi mở Releases: kiểm tra commit, tên asset, tải ZIP và xác nhận `manifest.json` nằm ở gốc sau giải nén. Link tải trực tiếp chỉ hoạt động sau lần phát hành thành công đầu tiên. Người dùng repository public tải asset mà không phải mở Actions hay đăng nhập để lấy artifact.

Tham khảo: [GitHub: liên kết tải Release](https://docs.github.com/en/repositories/releasing-projects-on-github/linking-to-releases).
