# Poke catch master — v1.1.0

**Cài đặt trên Chrome hoặc Edge**

1. Tải [mã nguồn hiện tại dạng ZIP](https://github.com/Khuyet-Hung/pokecatchmaster/archive/refs/heads/main.zip) (v1.1.0).
2. Giải nén vào một thư mục cố định.
3. Mở `chrome://extensions` trên Chrome hoặc `edge://extensions` trên Edge.
4. Bật **Chế độ dành cho nhà phát triển / Developer mode**.
5. Chọn **Tải tiện ích đã giải nén / Load unpacked**, rồi chọn thư mục chứa `manifest.json`.

**Top đội hình**: tìm boss Legendary hoặc Mega Legendary (Rayquaza, Mewtwo, Arceus…), xem hoặc chia sẻ đội hình 1–6 Pokémon; đánh giá 1–5 sao hoặc report. Khi chia sẻ, đặt tiêu đề, chọn Pokémon từ Pokédex có cả Mega và thêm ghi chú nếu cần. Bộ chọn có tìm kiếm và bảng nút lọc màu. Sáu ô giữ đúng vị trí đội hình; rê chuột hoặc chạm icon để xem thông tin. Chữ **C** ở góc trên phải nghĩa là đã sở hữu đúng dạng thường hoặc Shiny; dấu **?** nghĩa là chưa đồng bộ bộ sưu tập. Mỗi dạng chỉ thêm được một lần; có thể dùng một bản thường và một bản Shiny cùng loài. Phiên bản game được điền tự động, chỉ đọc. Sau khi đăng, chủ bài chỉ có thể sửa ghi chú hoặc xóa bài. Ảnh boss và địa điểm xuất hiện ở danh mục và đầu trang; không gồm Chapter hay Mega Raid thông thường. Không cần thao tác đăng nhập, không có bình luận. Project Supabase mặc định đã được cấu hình; xem [hướng dẫn Supabase](supabase/README.md) để quản trị và dọn dữ liệu mẫu. Xóa dữ liệu extension có thể mất quyền sửa ghi chú hoặc xóa bài đã đăng.

Nhấn trực tiếp card để xem đội hình; thông tin boss chỉ xuất hiện ở danh mục và đầu trang. Chọn sao rồi bấm **Xác nhận đánh giá** mới lưu; thao tác gỡ cũng cần xác nhận. Thanh sắp xếp có ba lựa chọn Đề xuất, Mới nhất và Nhiều đánh giá.

**Đề xuất** cộng điểm sao cân bằng `(tổng sao + 17,5) / (số đánh giá + 5)` với một điểm cho mỗi Pokémon đã sở hữu đúng dạng thường/Shiny trong đội hình. Việc đối chiếu bộ sưu tập chạy trên thiết bị. Cùng một boss không thể đăng lại đội hình có cùng các Pokémon và dạng thường/Shiny, kể cả khi đổi tiêu đề hoặc thứ tự vị trí.

**Khởi chạy**

1. Bấm biểu tượng **Tiện ích / Extensions** trên thanh công cụ và chọn **Poke catch master**. Có thể ghim tiện ích để mở nhanh.
2. Bấm **Mở PokeCatch** và chơi game như bình thường. Chờ khoảng 30 giây để đồng bộ dữ liệu.
3. Trong popup tiện ích, bấm nút mở dashboard để xem Mega Raid, Mega Loop, Pokédex Loop, Top đội hình và các mục khác.

Khi cập nhật, giải nén bản mới vào thư mục tiện ích đang dùng rồi bấm **Tải lại / Reload** tại trang Extensions để nạp mã mới.

Nút **Đồng bộ** đọc lại tiến độ từ tab PokeCatch đang mở. Nếu bộ đọc mất kết nối hoặc còn từ phiên bản cũ, tiện ích tự kết nối lại mà không cần tải lại tab game. Chỉ báo thành công sau khi nhận bản đọc mới; nếu không đọc được, giao diện báo lỗi và ghi rõ đang hiển thị bản lưu trước đó.

**Pokédex Loop — đề xuất map bắt Pokémon còn thiếu**

Mở dashboard → **Pokédex Loop**. Trang đề xuất tối đa 3 Chapter đã mở, xếp theo số loài còn thiếu có thể gặp theo thời tiết và ngày/đêm hiện tại, rồi theo tổng loài còn thiếu. Mở từng thẻ để xem Pokémon và điều kiện xuất hiện; bảng bên dưới so sánh các map còn mục tiêu.

Một loài được xem là đã có khi bản đồng bộ chứa ít nhất một cá thể Normal hoặc Shiny trong Team/PC, Day Care hoặc Underground. Mỗi loài chỉ đếm một lần trên mỗi Chapter. Đề xuất tự cập nhật mỗi 30 giây và khi nhận tiến độ mới. Khi vừa nâng cấp tiện ích, bấm **Đồng bộ** để đọc bảng phân bố mới.

Bộ lọc **Hiển thị** chuyển giữa Pokémon gặp được lúc này, Pokémon chưa đủ điều kiện và toàn bộ loài còn thiếu. Điều kiện được gộp thành badge có icon. Thẻ đề xuất và bảng so sánh đều có ảnh nền map và chân dung leader khi game cung cấp ảnh.

Mùa sử dụng đúng chu kỳ game: Xuân → Hè → Thu → Đông, mỗi mùa 3 ngày theo ngày trên máy chơi game, lặp lại sau 12 ngày. Icon thời tiết, ngày/đêm và mùa được đọc từ cấu hình game; “Trong nhà” không hiển thị như điều kiện bắt Pokémon.

**Gặp tối đa …%** là tỉ lệ gặp cao nhất tại một địa điểm trong map, tính từ trọng số habitat của tất cả loài (kể cả loài đã sở hữu). Với Pokémon chờ điều kiện, tỉ lệ là khi đáp ứng điều kiện được hiển thị; không phải dự báo thời điểm hay xác suất bắt thành công bằng bóng. Khi chưa đủ dữ liệu, app hiển thị “Chưa rõ tỉ lệ”.

Phạm vi tính: bảng habitat công khai và điều kiện thời tiết/ngày đêm; không tính tiến hóa ngẫu nhiên, sự kiện, spot hằng ngày, Safari theo vòng hoặc route có điều kiện đặc biệt chưa xác định. Số đếm là mục tiêu có thể gặp, không phải xác suất bắt thành công hay thời gian bắt được.
