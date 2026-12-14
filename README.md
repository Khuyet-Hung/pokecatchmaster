# Poke catch master 2.1 — Game Sync

Mục tiêu: extension Chrome/Edge tự lấy dữ liệu từ PokeCatch Online, không phụ thuộc việc mở hoặc nhập dữ liệu từ website Mega VN. Mã JavaScript thuần, không cần npm/build. Giao diện và mã nguồn độc lập; không chứa sprite, mã engine hay toàn bộ database game.

## Nâng cấp giao diện v2.1

1. Đóng dashboard và sao lưu thư mục Poke catch master v2 đang dùng.
2. Giải nén bản v2.1; mở thư mục `megadesk-v2.1` và chép **nội dung bên trong** vào đúng thư mục extension cũ (ghi đè các file trùng tên).
3. Vào `chrome://extensions/` → Reload Poke catch master, sau đó tải lại tab game và mở dashboard.
4. Cài đặt giữ nguyên kho `megadesk_v2` và các khóa đồng bộ game. Không thay đổi quyền hoặc cách đọc save.
5. Trong Cài đặt → Giao diện, bật/tắt **Ảnh từ game**, chọn **Ảnh Pokémon** Normal/Shiny/Tự động. Ảnh tự căn giữa và phóng theo phần có hình; thông tin bổ sung nằm ở biểu tượng ⓘ (hover hoặc Tab). Để cài mới, chọn Load unpacked → `megadesk-v2.1`.

### Bố cục compact

- Tiêu đề và trạng thái đồng bộ nằm trên header; màn Raid không hiển thị các chỉ số Đang mở / 7 ngày / Pokédex. Hover hoặc Tab vào chấm trạng thái để xem nguồn, phiên bản và lần cập nhật.
- Raid nổi bật dùng dải gọn; bảng cuộn riêng và giữ tiêu đề cột. Ảnh Pokémon tự căn theo vùng có hình, khung bảng 56 px và khung Map Loop 64 px.
- Ba Raid sắp tới được tô nổi bật trong bảng. Khi có nhiều Boss cùng giờ, mở danh sách trên dải Raid nổi bật để chọn; danh sách tự đóng và giữ Boss đã chọn khi giao diện cập nhật, gồm ảnh, địa điểm, thời tiết và đếm ngược. Ngày giờ trong bảng có dạng `16:00-17:00`, với `14/12` ở dòng nhỏ bên dưới.
- Sidebar thu thành biểu tượng trên tablet; điện thoại dùng thanh điều hướng ngang. Thông tin giải thích nằm ở ⓘ.
- Card Map Loop ưu tiên Route và vùng, để chương ở vị trí phụ. Mỗi địa điểm có điều kiện và trạng thái riêng; thời tiết ghi rõ yêu cầu và hiện tại, thiếu dữ liệu được tách riêng. Cuối card hiển thị tỷ lệ rơi, loại gặp và trạng thái Normal/Shiny đã đồng bộ từ game.
- Khi chưa đúng điều kiện, card hiển thị lần phù hợp tiếp theo: ngày/đêm theo giờ máy (08:00–20:00 / 20:00–08:00), thời tiết tìm trong 7 ngày từ dữ liệu đã đồng bộ. Thiếu dữ liệu được ghi rõ; không tự tạo mốc giờ. Tooltip được giới hạn trong màn hình và không chiếm chiều rộng khi ẩn.
- Tooltip **Đã có đá** giải thích riêng luật farm thường/Team Spot (đủ một màu thì lần rơi tiếp theo của đá đó là màu còn thiếu) và Raid (đá theo màu Boss). Quy tắc màu không đảm bảo trận tiếp theo có đá rơi. Đối chiếu phần “How do normal and shiny stones drop?” trong [guide cộng đồng](https://eeeeeeeedison.github.io/pokecatch-online-guide/en/reference/mega?tab=stones).

### Tài nguyên ảnh

- Sprite Normal/Shiny: tham chiếu tới URL công khai `https://pokecatch-online.app/assets/pokemon/<id>.png` và `https://pokecatch-online.app/assets/pokemon/shiny/<id>.png`, theo đường dẫn quan sát được trong game. Dùng đúng ID Pokémon hoặc Mega trong dữ liệu; chưa xác minh từng ảnh của toàn bộ ID.
- Các biểu tượng Mega và cỏ cũng tham chiếu trực tiếp đến ảnh công khai của game. Extension không đóng gói, vẽ lại hay phân phối artwork của game.
- Thời tiết dùng emoji hệ thống do chưa xác định được file ảnh thời tiết riêng. Dải dự báo 12 giờ chỉ xuất hiện nếu đã đọc được dữ liệu bundle; không tạo dự báo giả khi thiếu dữ liệu.
- Ảnh tải từ chính domain game, không gửi referrer từ dashboard; tải ảnh có thể để lộ IP và ID asset cho máy chủ ảnh. Tắt Ảnh từ game để tránh tải các ảnh này. Nếu ảnh bị lỗi hoặc nguồn đổi, hiện dấu —, vẫn giữ tên, ID, lịch và số liệu.
- Tài nguyên Pokémon và artwork thuộc các chủ sở hữu tương ứng. Nguồn tham chiếu là PokeCatch Online, không phải ảnh mới do Poke catch master tạo.

## Nâng cấp từ v1

**Cách giữ cấu hình cũ**:
1. Đóng dashboard Poke catch master cũ.
2. Giải nén ZIP. Mở thư mục `megadesk-v2.1`.
3. Sao lưu thư mục v1 trên máy bạn trước. Chép các file và thư mục bên trong v2 vào **đúng thư mục v1 đã được Load unpacked**, ghi đè file trùng tên. (Có thể giữ các file v1 không còn dùng.)
4. Mở `chrome://extensions/`, tìm Poke catch master và bấm Reload. Nếu Chrome yêu cầu xác nhận quyền mới, xem phạm vi chỉ hai domain game rồi quyết định có chấp nhận.
5. Mở hoặc tải lại tab https://pokecatch-online.app/ (địa chỉ Netlify cũ tự chuyển hướng). Đợi khoảng 30 giây.
6. Bấm biểu tượng Poke catch master → **Mở dashboard**. Không cần nhập Mega VN hay file .ics.

Cùng đường dẫn extension thường giữ nguyên ID Chrome và dữ liệu cục bộ. V2 tự chuyển tùy chỉnh, mục đã ghim, ghi chú, dấu sở hữu và lịch tự thêm của v1 sang kho dữ liệu mới. Lịch nhập Mega VN cũ không được dùng cho dự báo v2.

**Cách cài riêng**: vào Chrome Extensions, bật Developer Mode, Load unpacked và chọn thư mục `megadesk-v2.1` có manifest.json. Tắt v1 để tránh hai extension nhắc trùng. Nếu cài riêng, dữ liệu v1 không tự sang vì Chrome dùng extension ID khác.

## Các mức dữ liệu

| Mục | Source và cách dùng |
|---|---|
| Raid 1h | Dự báo ngay từ đồng hồ UTC bằng công thức FNV-1a + avalanche và số giờ liên tiếp; khởi tạo ngưỡng tham chiếu 7,5%, đọc `MEGA_CHAPTER.EVENT/GEM/SHINY` từ bundle công khai nếu nhận diện được. Các tên, key và chapter là dữ kiện tham chiếu ngắn; bộ đọc cố nhận diện định nghĩa các Raid từ bundle. |
| Weather | Chỉ hiển thị dự báo theo chapter/route khi đã phân tích được literal `WEATHER` và `CHAPTERS` từ bundle game. Tính theo climate, giờ UTC, phase ngày/đêm theo giờ máy; weather cố định và roamer nếu nhận diện được. Có thể thiếu các override đặc biệt (bao gồm Mega Raid / sự kiện) hoặc dữ liệu động phía server. |
| Map Loop | Danh mục 22 mục tiêu dựa trên dữ kiện tham khảo. Tự tính thời gian ngày/đêm và dự báo weather nếu route khớp dữ liệu bundle. Nếu không khớp, trạng thái ghi rõ chưa xác minh. Không khẳng định khả năng farm, vì còn yêu cầu mở khóa, gặp đúng loài, Safari, cooldown, team. |
| Legendary | Dự đoán vòng 8 tuần từ 01/12/2026, thứ 3 theo lịch Paris, xử lý DST. Server có thể ghi đè Boss thực tế. Không gọi RPC `mega_week` hoặc tự xác thực. |
| Pokémon của bạn | Content script chỉ đọc `localStorage.getItem("gachamon-save-v1")`, xác minh schema (`adv, mons, dex, team`). Tạo tóm tắt loại, số cá thể Normal/Shiny, level/rank cao nhất, thuộc team, số Pokédex đã đăng ký. Có kiểm tra Day Care/Underground. Chỉ gửi tóm tắt nội bộ trong extension; không gửi server. |
| Bộ sưu tập đá | Tự hiển thị bằng chứng nhận diện khóa đá trong các nhóm vật phẩm phù hợp, dạng Mega hiện có, Pokédex đã đăng ký. Không thấy khóa không phải kết luận chưa có đá. Không suy luận đá còn nằm trong túi khi đã dùng để Mega Evolve. Người dùng vẫn có thể tùy chỉnh dấu sở hữu. |
| Xếp hạng | Top Mega v1 là kết quả mô phỏng riêng của cộng đồng, không phải nguồn trực tiếp game. V2 không tự tạo bảng xếp hạng chiến đấu chưa có căn cứ; kho Pokémon cho phép xem level/rank thật đã lưu. |

**Tự động hoạt động:** content script chạy ở hai domain game, gửi tóm tắt mỗi 30 giây khi mở tab. Background kiểm tra bundle theo định kỳ 30 phút hoặc khi đổi build. Việc tải `boot.js`, `bundle/app.<hash>.js`, `bundle/lang-en.<hash>.js` dùng URL tài nguyên công khai được phát hiện hoặc đã quan sát trên tab, không gửi cookie. Nếu boot không chứa tên bundle theo định dạng nhận diện, mở game một lần để lấy URL từ script đang dùng.

Nếu đóng tab game: lịch Raid dự báo vẫn tính tại máy từ công thức, Weather dùng cấu hình bundle đã lưu nếu có. Tiến độ không thay đổi cho tới khi game mở lại. Khi đóng Chrome/Edge hoàn toàn, nhắc giờ không chạy.

## Kiểm tra lần đầu

Dashboard → **Cài đặt & nguồn**:
- Game save: Đang cập nhật.
- Build bundle: chuỗi build game đã đọc (trong phiên khảo sát 14/12/2026, URL công khai quan sát được có build `b2c3cb2405`).
- Config Raid / dấu mốc hash / Weather config / số chapter / tên Pokémon.
- Nếu trạng thái chưa nhận: tải lại tab game sau khi Reload extension, đợi 30 giây; bấm Kiểm tra build nếu muốn ép đọc lại.
- Nếu chưa nhận dạng một phần, Poke catch master ghi rõ nguồn tham chiếu hoặc hạn chế, không sinh dữ liệu live giả.
- Nếu gặp lỗi, chỉ chụp màn hình mục Cài đặt & nguồn. Không gửi toàn bộ save, token hay thông tin đăng nhập.

## Custom code

| File | Vai trò |
|---|---|
| `manifest.json` | Manifest V3, quyền đúng domain game, khai báo script |
| `reference.js` | Dữ kiện ngắn dùng làm fallback cho Raid, Map Loop, Legendary; không phải toàn bộ DB game |
| `game-model.js` | Parser literal an toàn, hash và forecast, timezone, adapter tóm tắt save |
| `game-sync.js` | Content script cập nhật tóm tắt save mỗi 30 giây |
| `background.js` | Tải tài nguyên công khai, kiểm tra build, alarms, notifications |
| `dashboard.js/html` | UI, lọc dữ liệu, trạng thái nguồn và custom |
| `popup.js/html` | Popup và điều hướng |
| `styles.css` | Theme, layout, màu, responsive |
| `core.js` | Tiện ích Poke catch master v1 còn dùng cho normalize/tính xác suất |
| `tests/` | Kiểm thử logic và smoke test xây dựng DOM |

State trong `chrome.storage.local`:
- `megadesk_v2` tùy chỉnh, ghim, ghi chú, dấu sở hữu và lịch tự thêm cũ.
- `megadesk_game_player` bản tóm tắt người chơi (không raw save/UID/tài khoản).
- `megadesk_game_model` cấu hình tối thiểu phân tích từ tài nguyên công khai.
- `megadesk_game_link`, `megadesk_game_status` metadata kết nối và chẩn đoán.
- `megadesk_v2_sent` chống gửi trùng thông báo.

Khi sửa mã, Reload extension, sau đó reload tab game để content script phiên bản mới được nạp.

## An toàn và quyền

- Chỉ quyền host trên https://pokecatch-online.app/* và https://pokecatch-online.netlify.app/*.
- Quyền storage, alarms, notifications. Không có quyền all-sites.
- Không thực hiện click tự động, không điều khiển battle, không thay đổi clock game, không chỉnh save, không gọi API cloud nội bộ, không lưu token.
- Không chạy mã JavaScript tải từ website. Parser chỉ đọc literal dữ liệu có giới hạn kích thước; biểu thức/hàm không nhận diện không được thực thi.
- Khi game thay đổi định dạng, phải sửa adapter; không cố đọc bằng eval hay bỏ qua xác thực.
- Bật nhắc giờ trong Cài đặt. Thông báo là **dự báo**, Chrome kiểm tra khoảng một phút, có thể muộn khi máy ngủ hoặc hệ điều hành chặn thông báo.
- Vui lòng kiểm tra quy định của game trước khi mở rộng/chia sẻ công cụ.

## Kiểm thử

```bash
node tests/game-model.test.cjs
node tests/dashboard.test.cjs
```

- Dự báo tự tính khớp **19/19** khung Raid quan sát trong 24h ngày 14/12/2026 từ lịch tham khảo Mega VN, sử dụng 10 khóa raid, công thức hash và ngưỡng tham chiếu.
- Kiểm tra timezone Paris mùa đông và DST, parser literal (không eval), dữ liệu bundle mẫu, weather, kiểm tra URL, tóm tắt save loại bỏ UID/token.
- Smoke test dựng 8 màn hình dashboard với fixture có dữ liệu và không có dữ liệu; kiểm tra cú pháp tất cả JS, manifest và ZIP.
- **Chưa kiểm thử end-to-end bản v2 đã nạp trong Chrome thật**. Môi trường nghiên cứu thấy URL script game thật nhưng không đọc được nội dung bundle bằng công cụ tại đây. Do đó phần đọc bundle thực tế sẽ được xác minh trên Chrome của người dùng; không tuyên bố đã xác minh weather/schema đá Mega bản build hiện tại. Các fixture chỉ là dữ liệu thử, không phải save thật.

## Nguồn tham khảo kỹ thuật

- Game: https://pokecatch-online.app/
- Guide cộng đồng: https://eeeeeeeedison.github.io/pokecatch-online-guide/en/reference/mega (công thức tính, dữ kiện cơ chế, tên/key/chapter tối thiểu)
- Mô tả lịch chương: https://github.com/EEEEEEEEdison/pokecatch-online-guide/blob/main/docs/.vitepress/theme/utils/chapterRaidSchedule.ts (đối chiếu thuật toán toán học; Poke catch master viết logic riêng, không sao chép giao diện)
- Assistant MIT: https://github.com/stdAri/pokecatch-assistant (đối chiếu schema save và nguyên lý thời tiết; mã Poke catch master tự viết)
- Lịch Mega VN: https://pokecatch-mega-vn.netlify.app/ (chỉ dùng trong quá trình đối chiếu lịch; không gọi từ extension v2).

Poke catch master không liên kết chính thức với game, các project cộng đồng hay chủ sở hữu Pokémon. Các nguồn tham chiếu không cấp phép cho việc phân phối lại asset game.
