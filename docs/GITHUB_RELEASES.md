# Build và tải gói trên GitHub

Workflow `.github/workflows/downloads.yml` chạy khi push vào `main`, hoặc chạy thủ công trên nhánh mặc định bằng **Actions → Build and publish downloads → Run workflow**. Nếu đổi nhánh mặc định, sửa bộ lọc `branches`.

Workflow dùng Node 22, `npm ci`, cài Playwright Firefox/Chromium, chạy `npm test`, `npm run build` và `npm run lint:firefox` với warnings-as-errors. Chỉ khi tất cả đạt mới tạo Release cho commit đó. Không commit `dist/` hay `releases/`. Job cần quyền `contents: write` từ `GITHUB_TOKEN` tích hợp.

Mỗi lần chạy tạo tag `build-<run number>-<attempt>`, đặt làm latest và đính kèm đúng hai gói cài: ZIP Chrome/Edge từ source hiện tại, XPI Firefox v1.2.0 đã ký từ release `build-1-1`. Workflow kiểm tra SHA256 của XPI trước khi đăng; không đưa checksum hay hướng dẫn TXT vào Assets. Hai mục Source code (zip/tar.gz) do GitHub tự thêm, không thể xóa qua API quản lý asset.

README dùng link trực tiếp: ZIP qua `/releases/latest/download/poke-catch-master-chrome.zip`, Firefox qua link cố định đến XPI đã ký. Khi tăng phiên bản Chrome, cập nhật nhãn phiên bản trong README. Nội dung release lấy từ `docs/RELEASE_NOTES.md`; cập nhật danh sách thay đổi trước khi push.

## Cập nhật Firefox

Build tạo XPI **chưa ký**, không tự ký qua Mozilla. Hiện gói cài Firefox vẫn là **v1.2.0 đã ký**, tách biệt với phiên bản source/Chrome v1.2.1. Tệp đã ký được đăng nguyên trạng, không sửa manifest bên trong.

Khi có XPI đã ký mới theo [FIREFOX_ANDROID.md](FIREFOX_ANDROID.md), tải lên một Release, rồi cập nhật URL, tên tệp và SHA256 trong workflow; cập nhật hai link Firefox trong README và phiên bản trong hướng dẫn cài. Không xóa asset đã ký ở `build-1-1` trong khi workflow và README còn tham chiếu tới nó.

## Xác minh

Sau khi push, kiểm tra Actions thành công; tải thử hai link trong README. ZIP phải có `manifest.json` ở gốc. Firefox phải giữ nguyên chữ ký và manifest của phiên bản đã ký. Không gọi gói unsigned là signed.

Tham khảo: [GitHub: liên kết tải Release](https://docs.github.com/en/repositories/releasing-projects-on-github/linking-to-releases), [giới hạn ẩn Source code](https://github.com/orgs/community/discussions/6003).
