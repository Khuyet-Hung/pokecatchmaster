# Hồ sơ phát hành v1.2.2

- Phạm vi: bao gồm các thay đổi workspace đã được người dùng xác nhận, cùng cập nhật version và quy trình phát hành.
- Local: 36/36 tests đạt (engine Firefox thật), build Chrome/Firefox đạt, lint Firefox 0 lỗi/0 cảnh báo. Đã xem render Firefox 320, 360, 390, 844, 1366px và trạng thái thiếu dữ liệu. Chưa có thử nghiệm trên thiết bị Firefox Android thật.
- Mozilla: đã nhận submission public/listed, Version Submitted: https://addons.mozilla.org/en-US/developers/addon/poke-catch-master/versions/6865138 . Validation gói unsigned v1.2.2 đạt 0 errors/0 warnings, desktop và Android được chọn. Đã upload reviewer source; chờ ký/phê duyệt, chưa có XPI signed v1.2.2.
- Tệp local: `releases/chrome/poke-catch-master-1.2.2-chrome.zip`, `releases/firefox/poke-catch-master-1.2.2-firefox-unsigned.xpi`, reviewer source cùng phiên bản.
- README giữ link tải bản đã phát hành trước trong khi chờ XPI mới được ký. Sau khi Mozilla trả gói đã ký: tải nguyên trạng qua cua-driver, đối chiếu runtime/manifest/ID, cập nhật link và hướng dẫn Firefox/Chrome, đính kèm XPI vào draft `v1.2.2`, kiểm tra CI đúng commit rồi publish/latest. Không đổi file unsigned thành signed.
