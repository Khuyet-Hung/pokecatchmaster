# Cộng đồng đội hình

## Cập nhật thường/Shiny và ghi chú

Migration 008 giữ nguyên Shiny và kiểm tra mỗi cặp ID Pokémon + thường/Shiny chỉ xuất hiện một lần. Cùng ID có thể có một bản thường và một bản Shiny. Nút Shiny trong Pokédex đổi dạng đang chọn, dấu ✦ nhận diện Shiny và chữ C kiểm tra sở hữu đúng dạng. Dữ liệu đồng bộ đội hiện tại đang gộp theo loài, nên cần kiểm tra dạng sau khi điền tự động.

Ghi chú tùy chọn tối đa 4000 ký tự được lưu khi đăng. Chủ bài có thể sửa hoặc xóa nội dung ghi chú bằng RPC riêng, giới hạn 20 lần/giờ. Đội hình, tiêu đề và phiên bản đã đăng vẫn giữ nguyên. Các mô tả gộp Shiny và bỏ ghi chú của migration 007 bên dưới là hành vi lịch sử.

Migration 008 đã chạy thành công qua SQL Editor trên project Singapore ngày 15/12/2026. Đã xác minh API thực cho thường/Shiny, chặn trùng, sửa/xóa ghi chú, quyền chủ bài, đánh giá, report và xóa bài. Bài kiểm thử đã được dọn. Với database trống, file `setup-singapore.sql` gồm đủ 001–009 và danh mục boss.

Extension kết nối trực tiếp Supabase Data API và Auth API bằng `fetch`, không cần bundler hay mã JavaScript từ CDN. Cấu hình public nằm trong `extension/supabase-config.js`; quyền truy cập mạng giới hạn đúng project trong `extension/manifest.json`.

Cấu hình extension hiện trỏ tới project Singapore `cnhaarufkfrlfkhidfib`, đã triển khai đầy đủ và Anonymous Sign-ins hoạt động. Có 76 boss/dạng Legendary, gồm 8 Mega/Primal Legendary. Các bước thiết lập bên dưới dành cho database trống; không chạy lại migration tạo bảng trên project hiện tại.

## Thiết lập project

1. Mở SQL Editor của project `cnhaarufkfrlfkhidfib`.
2. Chạy `migrations/202612150001_community.sql` một lần để tạo schema, các RPC, phân quyền và giới hạn thao tác.
3. Chạy lần lượt migration 002 → 009 trong `migrations/`. Migration 008 giữ thường/Shiny riêng biệt, chặn trùng và bổ sung RPC sửa ghi chú. Khi cập nhật danh mục, dùng seed mới nhất để không ẩn nhầm Mega Legendary; không xóa bài cũ.
4. Trong Authentication → Sign In / Providers, bật **Allow anonymous sign-ins**. Giữ giới hạn tạo danh tính theo IP của Supabase.
5. Reload extension tại `chrome://extensions` hoặc `edge://extensions`, rồi mở lại dashboard → **Top đội hình**.

Chỉ publishable key hoặc legacy anon key được đặt trong extension. Không đặt `service_role`, secret key, mật khẩu database hay management token vào mã nguồn. Public key không có quyền tạo schema hoặc thay đổi cấu hình Authentication.

Có thể áp migration bằng Supabase CLI khi đã liên kết project bằng tài khoản quản trị. Không cần cấp những thông tin quản trị này cho extension.

## Luồng và giới hạn

- Đề xuất dùng điểm sao cân bằng `(tổng sao + 17,5) / (số lượt + 5)`, cộng 1 điểm cho mỗi thành viên đã sở hữu đúng ID và dạng thường/Shiny. Máy tải toàn bộ bài của boss, xếp hạng rồi chia trang 20 bài; dữ liệu kho Pokémon không được gửi lên server. Nếu bằng tổng điểm, ưu tiên điểm sao cân bằng cao hơn, ngày đăng mới hơn rồi ID. Chưa đồng bộ thì không cộng điểm sở hữu. Đồng bộ lại làm cập nhật thứ tự theo kho mới.
- Migration 009 đã triển khai ngày 15/12/2026. Unique index chặn mọi bài có cùng boss và tập ID + thường/Shiny, bất kể tác giả, tiêu đề, ghi chú hoặc thứ tự slot. Cùng đội được dùng cho boss khác; đổi dạng thường/Shiny tạo đội khác. Bài bị ẩn vẫn giữ khóa trùng; xóa bài giải phóng khóa. Kiểm tra live hai request đồng thời xác nhận chỉ một bài được lưu.

- Xem/tìm danh mục không tạo tài khoản ẩn danh. Danh tính chỉ được tạo ở lần ghi đầu tiên.
- Mỗi thẻ boss có ảnh đúng Pokémon, tên, vùng và địa điểm. Bài chia sẻ cũng có hàng nhận diện boss riêng với các thành viên đội hình. Ảnh tuân theo cài đặt bật/tắt đồ họa.
- Chỉ boss Legendary active được hiển thị và nhận bài/đánh giá/report, gồm Mega/Primal Legendary. Chapter và Mega Raid thông thường được lưu trữ, không xóa bài đã đăng.
- Phiên được lưu trong `chrome.storage.local` dưới khóa `megadesk_community_session`, chỉ trusted extension contexts được đọc. Service worker dùng chung phiên cho các tab và làm mới token khi cần. Game content script không được gọi API cộng đồng; không gửi save, kho Pokémon hay dữ liệu người chơi lên Supabase tự động.
- Form thêm đội hình cho phép tối đa một Legendary/Mythical và một Mega/Primal. Pokémon thuộc cả hai nhóm chiếm cả hai giới hạn. Khi dùng “Dùng đội hiện tại”, form kiểm tra giới hạn trước khi điền từ bản tóm tắt gộp theo loài. Cần kiểm tra vị trí trước khi bấm đăng.
- Form chỉ yêu cầu tiêu đề và 1–6 Pokémon. Chọn từ Pokédex (snapshot 787 Pokémon/dạng, gồm 50 Mega/Primal), tìm tên/#ID; bảng nút lọc màu theo hệ/vùng (nhiều lựa chọn OR trong mỗi nhóm), dạng và sở hữu. Các nhóm kết hợp AND. Có nút Xóa bộ lọc. Kéo thả hoặc Alt + ←/→ để đổi vị trí trước khi đăng. Các ô trống được giữ nguyên bằng trường `slot` từ 1 đến 6; bài cũ không có `slot` vẫn đọc theo thứ tự mảng. Form vừa màn hình 1366×768, danh sách Pokémon và bộ lọc cuộn riêng; dialog vẫn cuộn ở màn hình thấp.
- Hiển thị icon Pokémon đúng dạng thường/Shiny. Rê chuột, focus bàn phím hoặc chạm để xem thông tin. Chữ C ở góc trên phải nghĩa là có Pokémon đúng dạng trong dữ liệu đồng bộ tại thiết bị; dấu hỏi nghĩa là chưa có dữ liệu, không có dấu nghĩa là chưa sở hữu. Level/rank trong tooltip là dữ liệu của người xem, không phải cấu hình của người đăng. Phiên bản game điền tự động, chỉ đọc, nhãn “Phiên bản: …”. RPC giữ chữ ký tương thích nhưng bỏ tên hiển thị/độ khó; ghi chú vẫn được lưu khi tạo bài mới.
- Đội hình, tiêu đề và phiên bản đã đăng không thể sửa, kể cả chủ bài gọi RPC trực tiếp. Chủ bài được sửa ghi chú qua RPC riêng hoặc xóa bài. Không bình luận. Mỗi danh tính có một đánh giá 1–5 sao/bài, được đổi/gỡ; không được tự đánh giá.
- Nhấn bất kỳ vị trí nào trên card đội hình để xem (Enter/Space khi dùng bàn phím). Card chỉ có tiêu đề, phiên bản, sáu ô Pokémon, điểm sao và metadata của bài; thông tin boss nằm ở đầu danh sách. Thanh sắp xếp dùng ba nút Đề xuất/Mới nhất/Nhiều đánh giá.
- Chọn sao chỉ thay đổi bản nháp trong dialog. Bấm **Xác nhận đánh giá** mới gọi RPC; đóng dialog bỏ bản nháp. Gỡ đánh giá cũng cần xác nhận. Khi lưu lỗi, giữ lựa chọn và cho thử lại; khi lưu thành công, cập nhật card và điểm tổng hợp, hiển thị trạng thái ngay trong dialog.
- Hiển thị điểm trung bình và số lượt. Phần điểm sao của Đề xuất dùng `(tổng sao + 5 × 3,5) / (số lượt + 5)`, sau đó cộng điểm sở hữu như quy tắc ở trên. Năm lượt giả định ở mức 3,5 sao giúp giảm ảnh hưởng bài chỉ có một lượt. Có thêm Mới nhất và Nhiều đánh giá; mỗi trang 20 bài.
- Report có lý do chọn sẵn, không có ô bình luận, mỗi danh tính một report/bài. Report không tự động ẩn bài.
- Giới hạn server theo danh tính mỗi giờ: 5 bài mới, 20 xóa, 60 thao tác đánh giá và 10 report. Khóa giao dịch ngăn nhiều request đồng thời vượt giới hạn.
- Xóa dữ liệu extension, gỡ cài đặt hoặc đổi thiết bị có thể mất quyền xóa bài. Lỗi refresh token không tự tạo danh tính mới. Danh tính ẩn danh không bảo đảm mỗi người thực chỉ có một lượt; người có chủ ý có thể tạo danh tính mới. Giới hạn theo IP của Auth bổ sung cho giới hạn ghi theo danh tính.
- Bản này chưa tích hợp giao diện CAPTCHA. Nếu bật CAPTCHA toàn project, cần bổ sung bước lấy token phù hợp trước khi tạo phiên; không bật rồi kỳ vọng việc tạo danh tính hiện tại tiếp tục hoạt động.

## Dữ liệu đội hình khởi tạo

Đã dọn 152 đội khởi tạo bằng `fixtures/remove-generated-teams.sql` trên project Singapore. Truy vấn chỉ khớp các cặp UUID bài và tác giả của fixture. Đã đối chiếu API công khai trước và sau để xác nhận cả 5 bài ngoài bộ mẫu vẫn còn. Các fixture bên dưới lưu lịch sử và dữ liệu kiểm thử.

Đã chạy `fixtures/replace-community-starter.sql` trên project Singapore qua Chrome. Script xóa toàn bộ bài cũ, đánh giá và báo cáo liên quan, giữ danh mục boss và tài khoản Auth. Sau đó thêm 152 bài, đúng hai đội cho mỗi boss, mỗi đội đủ sáu Pokémon, tối đa một Legendary/Mythical và một Mega/Primal. Không tạo đánh giá. Tên bài dùng cách viết tự nhiên, ghi chú công khai nguồn khởi tạo và giới hạn tham khảo.

Nguồn chính là danh sách gợi ý theo boss và dữ liệu chiến đấu của game PokeCatch build f62bce8f30. Một đội không cần Legendary/Mega; đội còn lại có một Mega và một Legendary. Đây là gợi ý từ dữ liệu game, chưa được kiểm chứng thắng trận. Xem `fixtures/community-starter-research.md` và `fixtures/community-starter.json` để đối chiếu từng thành viên.

`node tools/build-community-starter.cjs` tạo bộ dữ liệu. `node tools/verify-community-starter.cjs` chỉ đọc để kiểm tra toàn bộ 76 boss trên server. File thay thế có tính phá hủy và chỉ chạy khi muốn thay toàn bộ dữ liệu. Các file `community-demo.sql` / `remove-community-demo.sql` và generator cũ chỉ còn là fixture lịch sử cho kiểm thử, không nằm trong thiết lập hiện hành.

## Tiếp nhận và xử lý báo cáo

- **Lỗi web hoặc tiện ích.** Nút **Báo lỗi web** mở mẫu trên GitHub Issues. Người báo đăng nhập GitHub, điền trang gặp lỗi, các bước tái hiện, kết quả và phiên bản trình duyệt/tiện ích rồi tự gửi. Issue công khai, nên che thông tin cá nhân trong ảnh đính kèm. Người quản trị kiểm tra báo cáo trùng, tái hiện lỗi, yêu cầu thêm thông tin khi cần và đóng issue sau khi xác nhận bản sửa. Nếu lỗi thuộc game gốc, ghi kết quả kiểm tra và hướng người báo tới kênh hỗ trợ của game.
- **Đội hình cộng đồng.** Người dùng mở đội hình, bấm biểu tượng cờ và chọn lý do. Báo cáo vào Supabase để quản trị viên xem riêng. Đối chiếu boss và phiên bản game trước khi xử lý báo cáo sai thông tin. Giữ công khai bài hợp lệ. Với spam, nội dung không phù hợp hoặc sai lệch đã xác minh, chuyển bài sang `hidden`. Có thể khôi phục bài bằng `published`. Ghi quyết định theo ID bài trong nhật ký quản trị riêng để phân biệt báo cáo đã duyệt. Bài bị báo cáo vẫn công khai trong lúc chờ duyệt.

### Duyệt báo cáo đội hình trong Supabase

Schema `community_private` không cấp quyền cho client và các bảng bật RLS. Chỉ RPC được cấp quyền thực thi; danh sách công khai chỉ trả tổng điểm và trạng thái của chính người gọi, không trả ID tác giả/người đánh giá hoặc danh sách report. Dùng SQL Editor với quyền chủ project để duyệt:

```sql
select p.id, p.title, p.stage_id, p.game_version, p.status,
       count(*) as report_count,
       array_agg(distinct r.reason) as reasons,
       max(r.created_at) as last_report
from community_private.reports r
join community_private.posts p on p.id = r.post_id
group by p.id
order by last_report desc;

-- Thay UUID bằng bài đã xem xét. Có thể đổi lại thành 'published'.
update community_private.posts
set status = 'hidden'
where id = '00000000-0000-0000-0000-000000000000';
```

Không xóa danh tính ẩn danh còn liên kết bài, đánh giá hay report; các foreign key chủ ý ngăn việc này. Nhật ký giới hạn của người dùng được dọn khi họ thao tác; có thể chạy `delete from community_private.actions where happened_at < now() - interval '1 day';` bằng lịch quản trị để dọn người dùng không hoạt động.

## Kiểm tra và cập nhật danh mục

Các test cơ bản không cần dependency:

```powershell
node --test tests/community.test.cjs tests/community-worker.test.cjs tests/dashboard.test.cjs tests/catch.test.cjs tests/game-model.test.cjs tests/visuals.test.cjs
```

Để chạy SQL trên PostgreSQL trong bộ nhớ và UI trên Chrome headless, cài dependency kiểm thử bên ngoài extension:

```powershell
npm install --prefix "$env:TEMP/pcm-community-verification" --no-audit --no-fund --ignore-scripts @electric-sql/pglite playwright
$env:NODE_PATH = Join-Path $env:TEMP 'pcm-community-verification/node_modules'
node --test tests/*.test.cjs
```

Test SQL dùng giả lập schema Auth tối thiểu; không thay thế việc kiểm tra migration và JWT thực tế trên project Supabase. Test UI dùng dữ liệu giả và Chrome headless với profile tạm riêng; không sử dụng profile Chrome hiện tại của người dùng.

Kiểm tra live có chủ ý (tạo hai danh tính ẩn danh tạm và một bài tạm, tự xóa bài sau khi kiểm tra):

```powershell
$env:PCM_VERIFY_COMMUNITY_LIVE = '1'
node tools/verify-community-live.cjs
```

Script ghi receipt chứa ID danh tính thử nghiệm vào `test-results/pcm-community-live-verification.json`, không ghi token. Có thể dùng các ID chính xác trong receipt để dọn nhật ký `community_private.actions` và tài khoản `auth.users` bằng quyền quản trị sau khi kiểm tra. Không dọn danh tính của thiết bị thật vì đó là quyền sửa bài của người dùng.

Tạo seed cập nhật từ bundle game công khai (chạy từ thư mục dự án, review SQL trước khi áp dụng):

```powershell
node tools/seed-community.cjs --live --reference
node tools/seed-community.cjs | Set-Content -Encoding utf8 supabase/catalog-update.sql
```

Script phân tích literal của Legend Zones, roaming và Mega Legendary công khai; không thực thi mã game. Snapshot nhỏ nằm trong `tools/community-reference.js`; có cả các dạng có encounter riêng. Script kiểm tra HTTP lỗi và từ chối danh mục thiếu Rayquaza, Mewtwo hoặc Arceus. Không có `--live` thì seed dùng snapshot đã kiểm tra. `node tools/build-pokedex.cjs` tạo lại `extension/pokedex-reference.js` từ metadata công khai, không chứa kho Pokémon của người chơi. Dự án dùng RTK cho các lệnh shell được hỗ trợ theo AGENTS.md.
