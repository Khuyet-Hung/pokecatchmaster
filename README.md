# Poke catch master

## Cài đặt

Mở [trang tải bản build mới nhất](https://github.com/Khuyet-Hung/pokecatchmaster/releases/latest), chọn tệp trong **Assets** theo trình duyệt. Không chọn **Source code (zip/tar.gz)**.

| Môi trường | Gói cài đặt |
| --- | --- |
| Chrome / Edge trên PC | [Tải ZIP Chrome/Edge mới nhất](https://github.com/Khuyet-Hung/pokecatchmaster/releases/latest/download/poke-catch-master-chrome.zip) |
| Firefox trên PC | Cần **XPI đã ký**; xem tài sản tải xuống tại [Releases](https://github.com/Khuyet-Hung/pokecatchmaster/releases) |
| Firefox trên Android | Dùng cùng tệp XPI Firefox đã ký ở trên |
| iPhone / iPad | Chưa có bản cài hỗ trợ |

**Lưu ý:** link bản build mới nhất chỉ hoạt động sau khi workflow phát hành thành công lần đầu. Gói Firefox tự động có hậu tố `unsigned.xpi` **chưa được Mozilla ký**, không cài trực tiếp được trên Firefox thông thường hoặc Android. Chỉ làm theo hướng dẫn Firefox bên dưới khi có tệp `signed.xpi` đã được tải lên Release. Xem [quy trình phát hành](docs/GITHUB_RELEASES.md).

### Chrome / Edge trên PC

1. Tải gói **ZIP Chrome/Edge** và **giải nén** vào một thư mục cố định.
2. Mở trang quản lý tiện ích:
   - Chrome: nhập **chrome://extensions** vào thanh địa chỉ.
   - Edge: nhập **edge://extensions** vào thanh địa chỉ.
3. Bật **Chế độ dành cho nhà phát triển / Developer mode**.
4. Bấm **Tải tiện ích đã giải nén / Load unpacked**.
5. Chọn thư mục vừa giải nén, nơi có tệp **manifest.json**.
6. Bấm biểu tượng **Tiện ích 🧩** trên thanh công cụ, chọn **Poke catch master**. Có thể ghim tiện ích để mở nhanh.

**Cập nhật:** đóng các cửa sổ tiện ích, giải nén bản mới đè vào **đúng thư mục đang dùng**, rồi bấm **Tải lại / Reload** trên trang quản lý tiện ích.

### Firefox trên PC

1. Tải tệp **XPI Firefox đã ký**. Giữ nguyên tệp, **không giải nén**.
2. Nhập **about:addons** vào thanh địa chỉ Firefox.
3. Bấm **bánh răng ⚙️ → Cài đặt tiện ích từ tập tin / Install Add-on From File**.
4. Chọn tệp **.xpi** vừa tải → bấm **Thêm / Add** và xác nhận quyền.
5. Bấm biểu tượng **Tiện ích 🧩 → Poke catch master** để mở.

Cần **Firefox 140 trở lên**. Khi có bản cập nhật được gửi dưới dạng tệp, cài tệp XPI đã ký mới theo các bước trên.

### Firefox trên Android

1. Cài hoặc cập nhật **Firefox 142 trở lên**.
2. Tải hoặc nhận tệp **XPI Firefox đã ký**, lưu vào điện thoại. Giữ nguyên đuôi **.xpi**, **không giải nén**.
3. Mở **Firefox → ⋮ → Cài đặt → Giới thiệu Firefox / About Firefox**.
4. Chạm nhanh vào **logo Firefox 5 lần liên tiếp** để mở menu ẩn.
5. Quay lại **Cài đặt → Cài đặt tiện ích từ tập tin / Install Extension from File**.
6. Chọn tệp **.xpi** → bấm **Thêm / Add** và xác nhận quyền.
7. Mở **⋮ → Tiện ích / Extensions → Poke catch master**.

**Cập nhật:** nhận tệp XPI đã ký mới rồi cài từ tập tin như trên.

### Bắt đầu sử dụng

1. Mở [PokeCatch](https://pokecatch-online.app/) **trong chính trình duyệt đã cài tiện ích**, rồi vào game.
2. Mở **Poke catch master** → bấm **Đồng bộ**, hoặc chờ khoảng **30 giây**.
3. Mở dashboard để xem lịch Raid, tiến độ, gợi ý farm và đội hình cộng đồng.

Nếu chưa thấy tiến độ, tải lại tab game rồi bấm **Đồng bộ**. Dữ liệu game không tự chuyển giữa Chrome, Firefox, PC và điện thoại.

## Lịch sử cập nhật

### v1.2.1

- Chuẩn bị phiên bản để phát hành công khai trên kho Firefox.
- Giữ nguyên chức năng và ID tiện ích của v1.2.0.

### v1.2.0

- Thêm hỗ trợ Firefox trên PC và Android, dùng chung source với Chrome/Edge.
- Điều chỉnh popup và vùng chạm cho màn hình điện thoại.
- Tách riêng gói cài Chrome/Edge và Firefox, loại bỏ tệp và icon thừa.

### v1.1.0

- Thêm **Pokédex Loop**: gợi ý map để bắt Pokémon còn thiếu.
- Thêm **Top đội hình**: chia sẻ đội hình, ghi chú, đánh giá và báo cáo.
- Ưu tiên đội hình có Pokémon đã sở hữu, hỗ trợ thường/Shiny và chặn đội trùng.
- Cải thiện giao diện và đồng bộ game.

### v1.0.0

- **Mega Raid**: lịch Raid, thời tiết và nhắc giờ.
- **Mega Loop**: gợi ý nơi farm Mega Stone.
- **Mega Legendary**: lịch boss theo tuần.
- **Pokédex & Mega Stones**: xem Pokémon và đá đã sở hữu.
- **Hướng dẫn**: tra cứu cách thu phục Pokémon và nhận Mega Stone.
