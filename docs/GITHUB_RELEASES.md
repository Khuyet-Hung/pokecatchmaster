# Phát hành trên GitHub

Push vào `main` chạy workflow **Build release packages**: cài dependencies và Playwright Firefox/Chromium, kiểm tra phiên bản, chạy test, build và lint Firefox với warnings-as-errors. Workflow chỉ kiểm tra và build, không tự đăng release hoặc dùng lại XPI đã ký của phiên bản cũ.

Để phát hành một version, tăng đồng bộ manifest, package/lock và phiên bản UI; chạy kiểm thử rồi gửi gói unsigned lên Mozilla Developer Hub theo [FIREFOX_ANDROID.md](FIREFOX_ANDROID.md). Nếu cần, tạo reviewer source bằng `npm run package:source` và chỉ gửi cho Mozilla.

Chờ XPI đúng phiên bản được Mozilla ký, tải về nguyên trạng, đối chiếu manifest/ID và nội dung runtime. Chuẩn bị GitHub Release dạng draft với tag `vX.Y.Z` trỏ đúng commit đã qua CI, đính kèm đúng hai gói: `poke-catch-master-X.Y.Z-chrome.zip` và `poke-catch-master-X.Y.Z-firefox-signed.xpi`. Nội dung release lấy từ `docs/RELEASE_NOTES.md`, chỉ là danh sách thay đổi ngắn.

Cập nhật bảng tải README bằng link tải trực tiếp đúng phiên bản, giữ hướng dẫn cài ngắn và lịch sử cũ. Khi đủ hai gói và CI đạt, publish và đặt latest. Nếu Mozilla đang chờ duyệt, giữ link Firefox cũ hoạt động và ghi trạng thái trong hồ sơ kỹ thuật; không báo full release hoàn tất.

Không commit `dist/`, `releases/`, ảnh/output kiểm thử hay profile trình duyệt. Không đưa TXT hướng dẫn, checksum, unsigned hoặc reviewer source vào release. Hai mục Source code do GitHub tự thêm, không thể ẩn trong giao diện chuẩn.

Kiểm tra cuối: CI cho đúng SHA đạt, tag/commit khớp, tải thử hai link README, hash khớp gói gốc, ZIP có manifest ở gốc, XPI giữ nguyên byte Mozilla đã ký.
