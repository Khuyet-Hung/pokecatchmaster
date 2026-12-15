-- USER-AUTHORIZED FULL COMMUNITY CONTENT REPLACEMENT.
-- Preserves boss catalogue and existing authentication accounts. Creates no ratings.
begin;
do $$ begin if (select count(*) from public.community_stages where active and kind='legendary')<>76 then raise exception 'Boss catalogue changed; review the seed before replacing data.';end if;end $$;
delete from community_private.posts;
delete from community_private.actions;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000001') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000002') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000003') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000004') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000005') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000006') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000007') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000008') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000009') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000010') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000011') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000012') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000013') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000014') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000015') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000016') on conflict(id) do nothing;
insert into community_private.posts(id,author_id,stage_id,title,game_version,notes,team) values
('8f152026-1215-4000-8000-000000000001','b41c2026-1215-4000-8000-000000000001','capture:144','Articuno - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: stone-edge; Relicanth: head-smash; Aggron: stone-edge; Rampardos: head-smash; Gigalith: stone-edge; Bronzong: iron-head.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":369,"name":"Relicanth","shiny":false,"build":"","slot":2},{"id":306,"name":"Aggron","shiny":false,"build":"","slot":3},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":4},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":5},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000002','b41c2026-1215-4000-8000-000000000002','capture:144','Thử Articuno với Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: stone-edge; Ho-Oh: sacred-fire; Relicanth: head-smash; Aggron: stone-edge; Rampardos: head-smash; Gigalith: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":369,"name":"Relicanth","shiny":false,"build":"","slot":3},{"id":306,"name":"Aggron","shiny":false,"build":"","slot":4},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":5},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000003','b41c2026-1215-4000-8000-000000000003','capture:145','Đội sáu con cho Zapdos','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: stone-edge; Rampardos: head-smash; Rhyperior: stone-edge; Golem: stone-edge; Magnezone: zap-cannon; Muk: gunk-shot.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":2},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":3},{"id":76,"name":"Golem","shiny":false,"build":"","slot":4},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":5},{"id":89,"name":"Muk","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000004','b41c2026-1215-4000-8000-000000000004','capture:145','Mega Ampharos dẫn đội đánh Zapdos','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Ampharos: zap-cannon; White Kyurem: blizzard; Tyranitar: stone-edge; Rampardos: head-smash; Rhyperior: stone-edge; Golem: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":71811,"name":"Mega Ampharos","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":3},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":4},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":5},{"id":76,"name":"Golem","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000005','b41c2026-1215-4000-8000-000000000005','capture:146','Không cần Mega vẫn có đội đánh Moltres','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: stone-edge; Probopass: meteor-beam; Rampardos: head-smash; Muk: gunk-shot; Archeops: stone-edge; Aerodactyl: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":476,"name":"Probopass","shiny":false,"build":"","slot":2},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":3},{"id":89,"name":"Muk","shiny":false,"build":"","slot":4},{"id":567,"name":"Archeops","shiny":false,"build":"","slot":5},{"id":142,"name":"Aerodactyl","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000006','b41c2026-1215-4000-8000-000000000006','capture:146','Moltres - dành slot cho Mega Aerodactyl','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Aerodactyl: stone-edge; Zekrom: bolt-strike; Tyranitar: stone-edge; Probopass: meteor-beam; Rampardos: head-smash; Muk: gunk-shot.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":71421,"name":"Mega Aerodactyl","shiny":false,"build":"","slot":1},{"id":644,"name":"Zekrom","shiny":false,"build":"","slot":2},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":3},{"id":476,"name":"Probopass","shiny":false,"build":"","slot":4},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":5},{"id":89,"name":"Muk","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000007','b41c2026-1215-4000-8000-000000000007','capture:150','Ghép đội thường đi Mewtwo','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Skuntank: foul-play; Spiritomb: poltergeist; Escavalier: megahorn; Drapion: throat-chop; Umbreon: foul-play; Hypno: future-sight.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psystrike.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":1},{"id":442,"name":"Spiritomb","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":452,"name":"Drapion","shiny":false,"build":"","slot":4},{"id":197,"name":"Umbreon","shiny":false,"build":"","slot":5},{"id":97,"name":"Hypno","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000008','b41c2026-1215-4000-8000-000000000008','capture:150','Đánh Mewtwo cùng Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: foul-play; Darkrai: dark-pulse; Skuntank: foul-play; Spiritomb: poltergeist; Escavalier: megahorn; Drapion: throat-chop.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psystrike.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":491,"name":"Darkrai","shiny":false,"build":"","slot":2},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":3},{"id":442,"name":"Spiritomb","shiny":false,"build":"","slot":4},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":5},{"id":452,"name":"Drapion","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000009','b41c2026-1215-4000-8000-000000000009','capture:151','Mew - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Escavalier: megahorn; Spiritomb: poltergeist; Skuntank: foul-play; Scizor: x-scissor; Dusknoir: poltergeist; Lilligant: leaf-storm.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":1},{"id":442,"name":"Spiritomb","shiny":false,"build":"","slot":2},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":3},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":4},{"id":477,"name":"Dusknoir","shiny":false,"build":"","slot":5},{"id":549,"name":"Lilligant","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000010','b41c2026-1215-4000-8000-000000000010','capture:151','Mega Scizor và một slot Legendary cho Mew','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Scizor: x-scissor; Reshiram: blue-flare; Escavalier: megahorn; Spiritomb: poltergeist; Skuntank: foul-play; Dusknoir: poltergeist.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72121,"name":"Mega Scizor","shiny":false,"build":"","slot":1},{"id":643,"name":"Reshiram","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":442,"name":"Spiritomb","shiny":false,"build":"","slot":4},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":5},{"id":477,"name":"Dusknoir","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000011','b41c2026-1215-4000-8000-000000000011','capture:243','Đội tham khảo để thử sức Raikou','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Excadrill: earthquake; Krookodile: earthquake; Rhyperior: earthquake; Skuntank: gunk-shot; Slaking: mega-kick; Garchomp: earthquake.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":530,"name":"Excadrill","shiny":false,"build":"","slot":1},{"id":553,"name":"Krookodile","shiny":false,"build":"","slot":2},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":3},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":4},{"id":289,"name":"Slaking","shiny":false,"build":"","slot":5},{"id":445,"name":"Garchomp","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000012','b41c2026-1215-4000-8000-000000000012','capture:243','Raikou - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Steelix: earthquake; Groudon: precipice-blades; Excadrill: earthquake; Krookodile: earthquake; Rhyperior: earthquake; Skuntank: gunk-shot.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72081,"name":"Mega Steelix","shiny":false,"build":"","slot":1},{"id":383,"name":"Groudon","shiny":false,"build":"","slot":2},{"id":530,"name":"Excadrill","shiny":false,"build":"","slot":3},{"id":553,"name":"Krookodile","shiny":false,"build":"","slot":4},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":5},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000013','b41c2026-1215-4000-8000-000000000013','capture:244','Entei - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Relicanth: head-smash; Omastar: hydro-pump; Tyranitar: stone-edge; Weezing: gunk-shot; Gigalith: stone-edge; Rampardos: head-smash.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":369,"name":"Relicanth","shiny":false,"build":"","slot":1},{"id":139,"name":"Omastar","shiny":false,"build":"","slot":2},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":3},{"id":110,"name":"Weezing","shiny":false,"build":"","slot":4},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":5},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000014','b41c2026-1215-4000-8000-000000000014','capture:244','Thử Entei với Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: stone-edge; Palkia: hydro-pump; Relicanth: head-smash; Omastar: hydro-pump; Weezing: gunk-shot; Gigalith: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":484,"name":"Palkia","shiny":false,"build":"","slot":2},{"id":369,"name":"Relicanth","shiny":false,"build":"","slot":3},{"id":139,"name":"Omastar","shiny":false,"build":"","slot":4},{"id":110,"name":"Weezing","shiny":false,"build":"","slot":5},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000015','b41c2026-1215-4000-8000-000000000015','capture:245','Đội sáu con cho Suicune','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Ferrothorn: power-whip; Muk: gunk-shot; Roserade: leaf-storm; Tentacruel: gunk-shot; Lanturn: zap-cannon; Venusaur: leaf-storm.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":598,"name":"Ferrothorn","shiny":false,"build":"","slot":1},{"id":89,"name":"Muk","shiny":false,"build":"","slot":2},{"id":407,"name":"Roserade","shiny":false,"build":"","slot":3},{"id":73,"name":"Tentacruel","shiny":false,"build":"","slot":4},{"id":171,"name":"Lanturn","shiny":false,"build":"","slot":5},{"id":3,"name":"Venusaur","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000016','b41c2026-1215-4000-8000-000000000016','capture:245','Mega Abomasnow dẫn đội đánh Suicune','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Abomasnow: leaf-storm; White Kyurem: draco-meteor; Ferrothorn: power-whip; Muk: gunk-shot; Roserade: leaf-storm; Tentacruel: gunk-shot.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":74601,"name":"Mega Abomasnow","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":598,"name":"Ferrothorn","shiny":false,"build":"","slot":3},{"id":89,"name":"Muk","shiny":false,"build":"","slot":4},{"id":407,"name":"Roserade","shiny":false,"build":"","slot":5},{"id":73,"name":"Tentacruel","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000017','b41c2026-1215-4000-8000-000000000001','capture:249','Không cần Mega vẫn có đội đánh Lugia','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: stone-edge; Magnezone: zap-cannon; Rhyperior: stone-edge; Magneton: zap-cannon; Ampharos: zap-cannon; Rampardos: head-smash.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: aeroblast.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":2},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":3},{"id":82,"name":"Magneton","shiny":false,"build":"","slot":4},{"id":181,"name":"Ampharos","shiny":false,"build":"","slot":5},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000018','b41c2026-1215-4000-8000-000000000002','capture:249','Lugia - dành slot cho Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: stone-edge; White Kyurem: blizzard; Magnezone: zap-cannon; Rhyperior: stone-edge; Magneton: zap-cannon; Ampharos: zap-cannon.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: aeroblast.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":3},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":4},{"id":82,"name":"Magneton","shiny":false,"build":"","slot":5},{"id":181,"name":"Ampharos","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000019','b41c2026-1215-4000-8000-000000000003','capture:250','Ghép đội thường đi Ho-Oh','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Rhyperior: stone-edge; Relicanth: head-smash; Gigalith: stone-edge; Tyranitar: stone-edge; Rampardos: head-smash; Carracosta: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: sacred-fire.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":1},{"id":369,"name":"Relicanth","shiny":false,"build":"","slot":2},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":3},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":4},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":5},{"id":565,"name":"Carracosta","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000020','b41c2026-1215-4000-8000-000000000004','capture:250','Đánh Ho-Oh cùng Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: stone-edge; Regirock: stone-edge; Rhyperior: stone-edge; Relicanth: head-smash; Gigalith: stone-edge; Rampardos: head-smash.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: sacred-fire.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":377,"name":"Regirock","shiny":false,"build":"","slot":2},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":3},{"id":369,"name":"Relicanth","shiny":false,"build":"","slot":4},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":5},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000021','b41c2026-1215-4000-8000-000000000005','capture:251','Celebi - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Escavalier: megahorn; Skuntank: gunk-shot; Scizor: x-scissor; Bronzong: feint-attack; Drapion: x-scissor; Volcarona: bug-buzz.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":1},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":2},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":3},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":4},{"id":452,"name":"Drapion","shiny":false,"build":"","slot":5},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000022','b41c2026-1215-4000-8000-000000000006','capture:251','Mega Scizor và một slot Legendary cho Celebi','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Scizor: x-scissor; White Kyurem: blizzard; Escavalier: megahorn; Skuntank: gunk-shot; Bronzong: feint-attack; Drapion: x-scissor.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72121,"name":"Mega Scizor","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":4},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":5},{"id":452,"name":"Drapion","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000023','b41c2026-1215-4000-8000-000000000007','capture:377','Đội tham khảo để thử sức Regirock','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tangrowth: leaf-storm; Torterra: leaf-storm; Metagross: flash-cannon; Toxicroak: focus-blast; Meganium: leaf-storm; Vileplume: leaf-storm.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: rock-slide.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":465,"name":"Tangrowth","shiny":false,"build":"","slot":1},{"id":389,"name":"Torterra","shiny":false,"build":"","slot":2},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":3},{"id":454,"name":"Toxicroak","shiny":false,"build":"","slot":4},{"id":154,"name":"Meganium","shiny":false,"build":"","slot":5},{"id":45,"name":"Vileplume","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000024','b41c2026-1215-4000-8000-000000000008','capture:377','Regirock - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Metagross: flash-cannon; Jirachi: doom-desire; Tangrowth: leaf-storm; Torterra: leaf-storm; Toxicroak: focus-blast; Meganium: leaf-storm.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: rock-slide.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73761,"name":"Mega Metagross","shiny":false,"build":"","slot":1},{"id":385,"name":"Jirachi","shiny":false,"build":"","slot":2},{"id":465,"name":"Tangrowth","shiny":false,"build":"","slot":3},{"id":389,"name":"Torterra","shiny":false,"build":"","slot":4},{"id":454,"name":"Toxicroak","shiny":false,"build":"","slot":5},{"id":154,"name":"Meganium","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000025','b41c2026-1215-4000-8000-000000000009','capture:378','Regice - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Flareon: flare-blitz; Blaziken: flare-blitz; Bronzong: iron-head; Tentacruel: gunk-shot; Tyranitar: stone-edge; Darmanitan: flare-blitz.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: blizzard.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":136,"name":"Flareon","shiny":false,"build":"","slot":1},{"id":257,"name":"Blaziken","shiny":false,"build":"","slot":2},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":3},{"id":73,"name":"Tentacruel","shiny":false,"build":"","slot":4},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":5},{"id":555,"name":"Darmanitan","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000026','b41c2026-1215-4000-8000-000000000010','capture:378','Thử Regice với Mega Blaziken','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Blaziken: flare-blitz; Ho-Oh: sacred-fire; Flareon: flare-blitz; Bronzong: iron-head; Tentacruel: gunk-shot; Tyranitar: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: blizzard.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72571,"name":"Mega Blaziken","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":3},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":4},{"id":73,"name":"Tentacruel","shiny":false,"build":"","slot":5},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000027','b41c2026-1215-4000-8000-000000000011','capture:379','Đội sáu con cho Registeel','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Chandelure: overheat; Arcanine: flare-blitz; Volcarona: overheat; Blaziken: flare-blitz; Magmortar: overheat; Emboar: flare-blitz.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: iron-head.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":1},{"id":59,"name":"Arcanine","shiny":false,"build":"","slot":2},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":3},{"id":257,"name":"Blaziken","shiny":false,"build":"","slot":4},{"id":467,"name":"Magmortar","shiny":false,"build":"","slot":5},{"id":500,"name":"Emboar","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000028','b41c2026-1215-4000-8000-000000000012','capture:379','Mega Steelix dẫn đội đánh Registeel','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Steelix: earthquake; Ho-Oh: sacred-fire; Chandelure: overheat; Arcanine: flare-blitz; Volcarona: overheat; Blaziken: flare-blitz.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: iron-head.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72081,"name":"Mega Steelix","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":3},{"id":59,"name":"Arcanine","shiny":false,"build":"","slot":4},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":5},{"id":257,"name":"Blaziken","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000029','b41c2026-1215-4000-8000-000000000013','capture:380','Không cần Mega vẫn có đội đánh Latias','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Escavalier: megahorn; Gardevoir: moonblast; Dusknoir: poltergeist; Scizor: x-scissor; Bisharp: foul-play; Wigglytuff: play-rough.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":1},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":2},{"id":477,"name":"Dusknoir","shiny":false,"build":"","slot":3},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":4},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":5},{"id":40,"name":"Wigglytuff","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000030','b41c2026-1215-4000-8000-000000000014','capture:380','Latias - dành slot cho Mega Gardevoir','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Gardevoir: moonblast; Genesect: leech-life; Escavalier: megahorn; Dusknoir: poltergeist; Scizor: x-scissor; Bisharp: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72821,"name":"Mega Gardevoir","shiny":false,"build":"","slot":1},{"id":649,"name":"Genesect","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":477,"name":"Dusknoir","shiny":false,"build":"","slot":4},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":5},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000031','b41c2026-1215-4000-8000-000000000015','capture:381','Ghép đội thường đi Latios','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Gardevoir: moonblast; Escavalier: megahorn; Tyranitar: foul-play; Bronzong: feint-attack; Muk: gunk-shot; Hypno: headbutt.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":1},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":2},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":3},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":4},{"id":89,"name":"Muk","shiny":false,"build":"","slot":5},{"id":97,"name":"Hypno","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000032','b41c2026-1215-4000-8000-000000000016','capture:381','Đánh Latios cùng Mega Gardevoir','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Gardevoir: moonblast; Dialga: roar-of-time; Escavalier: megahorn; Tyranitar: foul-play; Bronzong: feint-attack; Muk: gunk-shot.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72821,"name":"Mega Gardevoir","shiny":false,"build":"","slot":1},{"id":483,"name":"Dialga","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":4},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":5},{"id":89,"name":"Muk","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000033','b41c2026-1215-4000-8000-000000000001','capture:382','Kyogre - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Venusaur: power-whip; Ferrothorn: power-whip; Tentacruel: gunk-shot; Abomasnow: wood-hammer; Vileplume: leaf-storm; Ludicolo: leaf-storm.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: origin-pulse.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":3,"name":"Venusaur","shiny":false,"build":"","slot":1},{"id":598,"name":"Ferrothorn","shiny":false,"build":"","slot":2},{"id":73,"name":"Tentacruel","shiny":false,"build":"","slot":3},{"id":460,"name":"Abomasnow","shiny":false,"build":"","slot":4},{"id":45,"name":"Vileplume","shiny":false,"build":"","slot":5},{"id":272,"name":"Ludicolo","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000034','b41c2026-1215-4000-8000-000000000002','capture:382','Mega Abomasnow và một slot Legendary cho Kyogre','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Abomasnow: wood-hammer; Zekrom: bolt-strike; Venusaur: power-whip; Ferrothorn: power-whip; Tentacruel: gunk-shot; Vileplume: leaf-storm.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: origin-pulse.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":74601,"name":"Mega Abomasnow","shiny":false,"build":"","slot":1},{"id":644,"name":"Zekrom","shiny":false,"build":"","slot":2},{"id":3,"name":"Venusaur","shiny":false,"build":"","slot":3},{"id":598,"name":"Ferrothorn","shiny":false,"build":"","slot":4},{"id":73,"name":"Tentacruel","shiny":false,"build":"","slot":5},{"id":45,"name":"Vileplume","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000035','b41c2026-1215-4000-8000-000000000003','capture:383','Đội tham khảo để thử sức Groudon','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Gyarados: aqua-tail; Glaceon: blizzard; Dragonite: hurricane; Bellossom: leaf-storm; Pelipper: hydro-pump; Gorebyss: hydro-pump.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: precipice-blades.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":130,"name":"Gyarados","shiny":false,"build":"","slot":1},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":2},{"id":149,"name":"Dragonite","shiny":false,"build":"","slot":3},{"id":182,"name":"Bellossom","shiny":false,"build":"","slot":4},{"id":279,"name":"Pelipper","shiny":false,"build":"","slot":5},{"id":368,"name":"Gorebyss","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000036','b41c2026-1215-4000-8000-000000000004','capture:383','Groudon - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Gyarados: aqua-tail; White Kyurem: blizzard; Glaceon: blizzard; Dragonite: hurricane; Bellossom: leaf-storm; Pelipper: hydro-pump.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: precipice-blades.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":71301,"name":"Mega Gyarados","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":3},{"id":149,"name":"Dragonite","shiny":false,"build":"","slot":4},{"id":182,"name":"Bellossom","shiny":false,"build":"","slot":5},{"id":279,"name":"Pelipper","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000037','b41c2026-1215-4000-8000-000000000005','capture:384','Rayquaza - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Glaceon: blizzard; Walrein: blizzard; Gigalith: stone-edge; Probopass: meteor-beam; Magnezone: zap-cannon; Weavile: triple-axel.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: dragon-ascent.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":1},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":2},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":3},{"id":476,"name":"Probopass","shiny":false,"build":"","slot":4},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":5},{"id":461,"name":"Weavile","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000038','b41c2026-1215-4000-8000-000000000006','capture:384','Thử Rayquaza với Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: stone-edge; White Kyurem: blizzard; Glaceon: blizzard; Walrein: blizzard; Gigalith: stone-edge; Probopass: meteor-beam.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: dragon-ascent.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":3},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":4},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":5},{"id":476,"name":"Probopass","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000039','b41c2026-1215-4000-8000-000000000007','capture:385','Đội sáu con cho Jirachi','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Chandelure: overheat; Volcarona: overheat; Magmortar: overheat; Flareon: flare-blitz; Excadrill: earthquake; Crawdaunt: crunch.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: doom-desire.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":1},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":2},{"id":467,"name":"Magmortar","shiny":false,"build":"","slot":3},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":4},{"id":530,"name":"Excadrill","shiny":false,"build":"","slot":5},{"id":342,"name":"Crawdaunt","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000040','b41c2026-1215-4000-8000-000000000008','capture:385','Mega Camerupt dẫn đội đánh Jirachi','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Camerupt: eruption; Ho-Oh: sacred-fire; Chandelure: overheat; Volcarona: overheat; Magmortar: overheat; Flareon: flare-blitz.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: doom-desire.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73231,"name":"Mega Camerupt","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":3},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":4},{"id":467,"name":"Magmortar","shiny":false,"build":"","slot":5},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000041','b41c2026-1215-4000-8000-000000000009','capture:386','Không cần Mega vẫn có đội đánh Deoxys','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: foul-play; Bisharp: foul-play; Hydreigon: dark-pulse; Escavalier: megahorn; Weavile: foul-play; Honchkrow: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psycho-boost.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":2},{"id":635,"name":"Hydreigon","shiny":false,"build":"","slot":3},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":4},{"id":461,"name":"Weavile","shiny":false,"build":"","slot":5},{"id":430,"name":"Honchkrow","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000042','b41c2026-1215-4000-8000-000000000010','capture:386','Deoxys - dành slot cho Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: foul-play; Darkrai: dark-pulse; Bisharp: foul-play; Hydreigon: dark-pulse; Escavalier: megahorn; Weavile: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psycho-boost.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":491,"name":"Darkrai","shiny":false,"build":"","slot":2},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":3},{"id":635,"name":"Hydreigon","shiny":false,"build":"","slot":4},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":5},{"id":461,"name":"Weavile","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000043','b41c2026-1215-4000-8000-000000000011','capture:480','Ghép đội thường đi Uxie','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: foul-play; Bisharp: foul-play; Skuntank: foul-play; Escavalier: megahorn; Honchkrow: foul-play; Bronzong: feint-attack.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: mystical-power.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":2},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":3},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":4},{"id":430,"name":"Honchkrow","shiny":false,"build":"","slot":5},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000044','b41c2026-1215-4000-8000-000000000012','capture:480','Đánh Uxie cùng Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: foul-play; Ho-Oh: sacred-fire; Bisharp: foul-play; Skuntank: foul-play; Escavalier: megahorn; Honchkrow: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: mystical-power.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":3},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":4},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":5},{"id":430,"name":"Honchkrow","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000045','b41c2026-1215-4000-8000-000000000013','capture:481','Mesprit - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: foul-play; Skuntank: foul-play; Spiritomb: poltergeist; Escavalier: megahorn; Umbreon: foul-play; Metagross: meteor-mash.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":2},{"id":442,"name":"Spiritomb","shiny":false,"build":"","slot":3},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":4},{"id":197,"name":"Umbreon","shiny":false,"build":"","slot":5},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000046','b41c2026-1215-4000-8000-000000000014','capture:481','Mega Sableye và một slot Legendary cho Mesprit','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Sableye: poltergeist; Giratina: shadow-force; Tyranitar: foul-play; Skuntank: foul-play; Spiritomb: poltergeist; Escavalier: megahorn.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73021,"name":"Mega Sableye","shiny":false,"build":"","slot":1},{"id":487,"name":"Giratina","shiny":false,"build":"","slot":2},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":3},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":4},{"id":442,"name":"Spiritomb","shiny":false,"build":"","slot":5},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000047','b41c2026-1215-4000-8000-000000000015','capture:482','Đội tham khảo để thử sức Azelf','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: foul-play; Escavalier: megahorn; Metagross: meteor-mash; Skuntank: foul-play; Bronzong: feint-attack; Crawdaunt: crunch.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: mystical-power.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":2},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":3},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":4},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":5},{"id":342,"name":"Crawdaunt","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000048','b41c2026-1215-4000-8000-000000000016','capture:482','Azelf - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: foul-play; Darkrai: dark-pulse; Escavalier: megahorn; Metagross: meteor-mash; Skuntank: foul-play; Bronzong: feint-attack.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: mystical-power.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":491,"name":"Darkrai","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":4},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":5},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000049','b41c2026-1215-4000-8000-000000000001','capture:483','Dialga - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Excadrill: earthquake; Lucario: focus-blast; Gallade: close-combat; Garchomp: earthquake; Hippowdon: earthquake; Metagross: hammer-arm.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: roar-of-time.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":530,"name":"Excadrill","shiny":false,"build":"","slot":1},{"id":448,"name":"Lucario","shiny":false,"build":"","slot":2},{"id":475,"name":"Gallade","shiny":false,"build":"","slot":3},{"id":445,"name":"Garchomp","shiny":false,"build":"","slot":4},{"id":450,"name":"Hippowdon","shiny":false,"build":"","slot":5},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000050','b41c2026-1215-4000-8000-000000000002','capture:483','Thử Dialga với Mega Gallade','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Gallade: close-combat; Groudon: precipice-blades; Excadrill: earthquake; Lucario: focus-blast; Garchomp: earthquake; Hippowdon: earthquake.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: roar-of-time.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":74751,"name":"Mega Gallade","shiny":false,"build":"","slot":1},{"id":383,"name":"Groudon","shiny":false,"build":"","slot":2},{"id":530,"name":"Excadrill","shiny":false,"build":"","slot":3},{"id":448,"name":"Lucario","shiny":false,"build":"","slot":4},{"id":445,"name":"Garchomp","shiny":false,"build":"","slot":5},{"id":450,"name":"Hippowdon","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000051','b41c2026-1215-4000-8000-000000000003','capture:484','Đội sáu con cho Palkia','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Gardevoir: moonblast; Slaking: play-rough; Whimsicott: moonblast; Roserade: leaf-storm; Muk: gunk-shot; Granbull: play-rough.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: spacial-rend.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":1},{"id":289,"name":"Slaking","shiny":false,"build":"","slot":2},{"id":547,"name":"Whimsicott","shiny":false,"build":"","slot":3},{"id":407,"name":"Roserade","shiny":false,"build":"","slot":4},{"id":89,"name":"Muk","shiny":false,"build":"","slot":5},{"id":210,"name":"Granbull","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000052','b41c2026-1215-4000-8000-000000000004','capture:484','Mega Gyarados dẫn đội đánh Palkia','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Gyarados: outrage; Dialga: roar-of-time; Gardevoir: moonblast; Slaking: play-rough; Whimsicott: moonblast; Roserade: leaf-storm.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: spacial-rend.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":71301,"name":"Mega Gyarados","shiny":false,"build":"","slot":1},{"id":483,"name":"Dialga","shiny":false,"build":"","slot":2},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":3},{"id":289,"name":"Slaking","shiny":false,"build":"","slot":4},{"id":547,"name":"Whimsicott","shiny":false,"build":"","slot":5},{"id":407,"name":"Roserade","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000053','b41c2026-1215-4000-8000-000000000005','capture:485','Không cần Mega vẫn có đội đánh Heatran','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Garchomp: earthquake; Swampert: earthquake; Gastrodon: earth-power; Tyranitar: earthquake; Flygon: earthquake; Seismitoad: earthquake.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: magma-storm.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":445,"name":"Garchomp","shiny":false,"build":"","slot":1},{"id":260,"name":"Swampert","shiny":false,"build":"","slot":2},{"id":423,"name":"Gastrodon","shiny":false,"build":"","slot":3},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":4},{"id":330,"name":"Flygon","shiny":false,"build":"","slot":5},{"id":537,"name":"Seismitoad","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000054','b41c2026-1215-4000-8000-000000000006','capture:485','Heatran - dành slot cho Mega Swampert','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Swampert: earthquake; Kyogre: origin-pulse; Garchomp: earthquake; Gastrodon: earth-power; Tyranitar: earthquake; Flygon: earthquake.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: magma-storm.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72601,"name":"Mega Swampert","shiny":false,"build":"","slot":1},{"id":382,"name":"Kyogre","shiny":false,"build":"","slot":2},{"id":445,"name":"Garchomp","shiny":false,"build":"","slot":3},{"id":423,"name":"Gastrodon","shiny":false,"build":"","slot":4},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":5},{"id":330,"name":"Flygon","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000055','b41c2026-1215-4000-8000-000000000007','capture:486','Ghép đội thường đi Regigigas','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Metagross: hammer-arm; Rhyperior: hammer-arm; Rhydon: hammer-arm; Slaking: hammer-arm; Magnezone: zap-cannon; Conkeldurr: superpower.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: giga-impact.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":376,"name":"Metagross","shiny":false,"build":"","slot":1},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":2},{"id":112,"name":"Rhydon","shiny":false,"build":"","slot":3},{"id":289,"name":"Slaking","shiny":false,"build":"","slot":4},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":5},{"id":534,"name":"Conkeldurr","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000056','b41c2026-1215-4000-8000-000000000008','capture:486','Đánh Regigigas cùng Mega Metagross','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Metagross: hammer-arm; Dialga: roar-of-time; Rhyperior: hammer-arm; Rhydon: hammer-arm; Slaking: hammer-arm; Magnezone: zap-cannon.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: giga-impact.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73761,"name":"Mega Metagross","shiny":false,"build":"","slot":1},{"id":483,"name":"Dialga","shiny":false,"build":"","slot":2},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":3},{"id":112,"name":"Rhydon","shiny":false,"build":"","slot":4},{"id":289,"name":"Slaking","shiny":false,"build":"","slot":5},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000057','b41c2026-1215-4000-8000-000000000009','capture:487','Giratina - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: foul-play; Glaceon: blizzard; Walrein: blizzard; Garchomp: outrage; Mamoswine: icicle-spear; Absol: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: shadow-force.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":2},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":3},{"id":445,"name":"Garchomp","shiny":false,"build":"","slot":4},{"id":473,"name":"Mamoswine","shiny":false,"build":"","slot":5},{"id":359,"name":"Absol","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000058','b41c2026-1215-4000-8000-000000000010','capture:487','Mega Tyranitar và một slot Legendary cho Giratina','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: foul-play; White Kyurem: draco-meteor; Glaceon: blizzard; Walrein: blizzard; Garchomp: outrage; Mamoswine: icicle-spear.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: shadow-force.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":3},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":4},{"id":445,"name":"Garchomp","shiny":false,"build":"","slot":5},{"id":473,"name":"Mamoswine","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000059','b41c2026-1215-4000-8000-000000000011','capture:488','Đội tham khảo để thử sức Cresselia','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Escavalier: megahorn; Scizor: x-scissor; Metagross: meteor-mash; Chandelure: shadow-ball; Froslass: poltergeist; Bronzong: feint-attack.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: moonblast.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":1},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":2},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":3},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":4},{"id":478,"name":"Froslass","shiny":false,"build":"","slot":5},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000060','b41c2026-1215-4000-8000-000000000012','capture:488','Cresselia - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Scizor: x-scissor; Ho-Oh: sacred-fire; Escavalier: megahorn; Metagross: meteor-mash; Chandelure: shadow-ball; Froslass: poltergeist.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: moonblast.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72121,"name":"Mega Scizor","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":4},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":5},{"id":478,"name":"Froslass","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000061','b41c2026-1215-4000-8000-000000000013','capture:491','Darkrai - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Scrafty: high-jump-kick; Machamp: superpower; Heracross: megahorn; Togekiss: dazzling-gleam; Toxicroak: close-combat; Hariyama: close-combat.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: dark-pulse.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":560,"name":"Scrafty","shiny":false,"build":"","slot":1},{"id":68,"name":"Machamp","shiny":false,"build":"","slot":2},{"id":214,"name":"Heracross","shiny":false,"build":"","slot":3},{"id":468,"name":"Togekiss","shiny":false,"build":"","slot":4},{"id":454,"name":"Toxicroak","shiny":false,"build":"","slot":5},{"id":297,"name":"Hariyama","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000062','b41c2026-1215-4000-8000-000000000014','capture:491','Thử Darkrai với Mega Heracross','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Heracross: megahorn; Ho-Oh: sacred-fire; Scrafty: high-jump-kick; Machamp: superpower; Togekiss: dazzling-gleam; Toxicroak: close-combat.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: dark-pulse.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72141,"name":"Mega Heracross","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":560,"name":"Scrafty","shiny":false,"build":"","slot":3},{"id":68,"name":"Machamp","shiny":false,"build":"","slot":4},{"id":468,"name":"Togekiss","shiny":false,"build":"","slot":5},{"id":454,"name":"Toxicroak","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000063','b41c2026-1215-4000-8000-000000000015','capture:492','Đội sáu con cho Shaymin','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Volcarona: overheat; Heracross: megahorn; Amoonguss: sludge-bomb; Chandelure: overheat; Braviary: brave-bird; Tropius: hurricane.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: seed-flare.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":1},{"id":214,"name":"Heracross","shiny":false,"build":"","slot":2},{"id":591,"name":"Amoonguss","shiny":false,"build":"","slot":3},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":4},{"id":628,"name":"Braviary","shiny":false,"build":"","slot":5},{"id":357,"name":"Tropius","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000064','b41c2026-1215-4000-8000-000000000016','capture:492','Mega Charizard Y dẫn đội đánh Shaymin','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Charizard Y: overheat; Ho-Oh: sacred-fire; Volcarona: overheat; Heracross: megahorn; Amoonguss: sludge-bomb; Chandelure: overheat.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: seed-flare.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":70062,"name":"Mega Charizard Y","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":3},{"id":214,"name":"Heracross","shiny":false,"build":"","slot":4},{"id":591,"name":"Amoonguss","shiny":false,"build":"","slot":5},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000065','b41c2026-1215-4000-8000-000000000001','capture:493','Không cần Mega vẫn có đội đánh Arceus','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Chọn theo hệ, chỉ số và chiêu học của boss trong PokeCatch.
Tham khảo ở Lv.100. Escavalier: megahorn; Gallade: close-combat; Snorlax: superpower; Pangoro: superpower; Machamp: superpower; Heracross: close-combat.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Arceus ở đây là lượt thu phục World Boss hệ Normal trong danh mục; cần hoàn thành điều kiện mở trận của game.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":1},{"id":475,"name":"Gallade","shiny":false,"build":"","slot":2},{"id":143,"name":"Snorlax","shiny":false,"build":"","slot":3},{"id":675,"name":"Pangoro","shiny":false,"build":"","slot":4},{"id":68,"name":"Machamp","shiny":false,"build":"","slot":5},{"id":214,"name":"Heracross","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000066','b41c2026-1215-4000-8000-000000000002','capture:493','Arceus - dành slot cho Mega Gallade','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Chọn theo hệ, chỉ số và chiêu học của boss trong PokeCatch.
Tham khảo ở Lv.100. Mega Gallade: close-combat; Hoopa: future-sight; Escavalier: megahorn; Snorlax: superpower; Pangoro: superpower; Machamp: superpower.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Arceus ở đây là lượt thu phục World Boss hệ Normal trong danh mục; cần hoàn thành điều kiện mở trận của game.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":74751,"name":"Mega Gallade","shiny":false,"build":"","slot":1},{"id":720,"name":"Hoopa","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":143,"name":"Snorlax","shiny":false,"build":"","slot":4},{"id":675,"name":"Pangoro","shiny":false,"build":"","slot":5},{"id":68,"name":"Machamp","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000067','b41c2026-1215-4000-8000-000000000003','capture:494','Ghép đội thường đi Victini','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: stone-edge; Rampardos: head-smash; Solrock: stone-edge; Slowbro: hydro-pump; Quagsire: earthquake; Hydreigon: dark-pulse.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":2},{"id":338,"name":"Solrock","shiny":false,"build":"","slot":3},{"id":80,"name":"Slowbro","shiny":false,"build":"","slot":4},{"id":195,"name":"Quagsire","shiny":false,"build":"","slot":5},{"id":635,"name":"Hydreigon","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000068','b41c2026-1215-4000-8000-000000000004','capture:494','Đánh Victini cùng Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: stone-edge; Kyogre: origin-pulse; Rampardos: head-smash; Solrock: stone-edge; Slowbro: hydro-pump; Quagsire: earthquake.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":382,"name":"Kyogre","shiny":false,"build":"","slot":2},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":3},{"id":338,"name":"Solrock","shiny":false,"build":"","slot":4},{"id":80,"name":"Slowbro","shiny":false,"build":"","slot":5},{"id":195,"name":"Quagsire","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000069','b41c2026-1215-4000-8000-000000000005','capture:638','Cobalion - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Chandelure: overheat; Charizard: overheat; Volcarona: overheat; Jellicent: water-spout; Gardevoir: future-sight; Gallade: close-combat.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":1},{"id":6,"name":"Charizard","shiny":false,"build":"","slot":2},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":3},{"id":593,"name":"Jellicent","shiny":false,"build":"","slot":4},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":5},{"id":475,"name":"Gallade","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000070','b41c2026-1215-4000-8000-000000000006','capture:638','Mega Charizard Y và một slot Legendary cho Cobalion','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Charizard Y: overheat; Ho-Oh: overheat; Chandelure: overheat; Volcarona: overheat; Jellicent: water-spout; Gardevoir: future-sight.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":70062,"name":"Mega Charizard Y","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":3},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":4},{"id":593,"name":"Jellicent","shiny":false,"build":"","slot":5},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000071','b41c2026-1215-4000-8000-000000000007','capture:639','Đội tham khảo để thử sức Terrakion','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Exeggutor: leaf-storm; Golurk: earthquake; Tangrowth: leaf-storm; Conkeldurr: superpower; Nidoking: earthquake; Slowbro: future-sight.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":103,"name":"Exeggutor","shiny":false,"build":"","slot":1},{"id":623,"name":"Golurk","shiny":false,"build":"","slot":2},{"id":465,"name":"Tangrowth","shiny":false,"build":"","slot":3},{"id":534,"name":"Conkeldurr","shiny":false,"build":"","slot":4},{"id":34,"name":"Nidoking","shiny":false,"build":"","slot":5},{"id":80,"name":"Slowbro","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000072','b41c2026-1215-4000-8000-000000000008','capture:639','Terrakion - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Slowbro: future-sight; Groudon: precipice-blades; Exeggutor: leaf-storm; Golurk: earthquake; Tangrowth: leaf-storm; Conkeldurr: superpower.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":70801,"name":"Mega Slowbro","shiny":false,"build":"","slot":1},{"id":383,"name":"Groudon","shiny":false,"build":"","slot":2},{"id":103,"name":"Exeggutor","shiny":false,"build":"","slot":3},{"id":623,"name":"Golurk","shiny":false,"build":"","slot":4},{"id":465,"name":"Tangrowth","shiny":false,"build":"","slot":5},{"id":534,"name":"Conkeldurr","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000073','b41c2026-1215-4000-8000-000000000009','capture:640','Virizion - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Dragonite: fly; Weezing: gunk-shot; Crobat: brave-bird; Braviary: brave-bird; Salamence: fly; Gyarados: bounce.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":149,"name":"Dragonite","shiny":false,"build":"","slot":1},{"id":110,"name":"Weezing","shiny":false,"build":"","slot":2},{"id":169,"name":"Crobat","shiny":false,"build":"","slot":3},{"id":628,"name":"Braviary","shiny":false,"build":"","slot":4},{"id":373,"name":"Salamence","shiny":false,"build":"","slot":5},{"id":130,"name":"Gyarados","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000074','b41c2026-1215-4000-8000-000000000010','capture:640','Thử Virizion với Mega Salamence','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Salamence: fly; Rayquaza: dragon-ascent; Dragonite: fly; Weezing: gunk-shot; Crobat: brave-bird; Braviary: brave-bird.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73731,"name":"Mega Salamence","shiny":false,"build":"","slot":1},{"id":384,"name":"Rayquaza","shiny":false,"build":"","slot":2},{"id":149,"name":"Dragonite","shiny":false,"build":"","slot":3},{"id":110,"name":"Weezing","shiny":false,"build":"","slot":4},{"id":169,"name":"Crobat","shiny":false,"build":"","slot":5},{"id":628,"name":"Braviary","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000075','b41c2026-1215-4000-8000-000000000011','capture:641','Đội sáu con cho Tornadus','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Gigalith: stone-edge; Rhyperior: stone-edge; Relicanth: head-smash; Archeops: stone-edge; Ampharos: zap-cannon; Muk: gunk-shot.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":1},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":2},{"id":369,"name":"Relicanth","shiny":false,"build":"","slot":3},{"id":567,"name":"Archeops","shiny":false,"build":"","slot":4},{"id":181,"name":"Ampharos","shiny":false,"build":"","slot":5},{"id":89,"name":"Muk","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000076','b41c2026-1215-4000-8000-000000000012','capture:641','Mega Ampharos dẫn đội đánh Tornadus','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Ampharos: zap-cannon; White Kyurem: blizzard; Gigalith: stone-edge; Rhyperior: stone-edge; Relicanth: head-smash; Archeops: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":71811,"name":"Mega Ampharos","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":3},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":4},{"id":369,"name":"Relicanth","shiny":false,"build":"","slot":5},{"id":567,"name":"Archeops","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000077','b41c2026-1215-4000-8000-000000000013','capture:642','Không cần Mega vẫn có đội đánh Thundurus','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Rhyperior: stone-edge; Rhydon: stone-edge; Slaking: mega-kick; Nidoqueen: poison-jab; Rampardos: head-smash; Gigalith: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":1},{"id":112,"name":"Rhydon","shiny":false,"build":"","slot":2},{"id":289,"name":"Slaking","shiny":false,"build":"","slot":3},{"id":31,"name":"Nidoqueen","shiny":false,"build":"","slot":4},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":5},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000078','b41c2026-1215-4000-8000-000000000014','capture:642','Thundurus - dành slot cho Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: stone-edge; White Kyurem: blizzard; Rhyperior: stone-edge; Rhydon: stone-edge; Slaking: mega-kick; Nidoqueen: poison-jab.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":3},{"id":112,"name":"Rhydon","shiny":false,"build":"","slot":4},{"id":289,"name":"Slaking","shiny":false,"build":"","slot":5},{"id":31,"name":"Nidoqueen","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000079','b41c2026-1215-4000-8000-000000000015','capture:643','Ghép đội thường đi Reshiram','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: stone-edge; Muk: gunk-shot; Gardevoir: future-sight; Rhyperior: earthquake; Quagsire: earthquake; Gyarados: outrage.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":89,"name":"Muk","shiny":false,"build":"","slot":2},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":3},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":4},{"id":195,"name":"Quagsire","shiny":false,"build":"","slot":5},{"id":130,"name":"Gyarados","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000080','b41c2026-1215-4000-8000-000000000016','capture:643','Đánh Reshiram cùng Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: stone-edge; Dialga: roar-of-time; Muk: gunk-shot; Gardevoir: future-sight; Rhyperior: earthquake; Quagsire: earthquake.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":483,"name":"Dialga","shiny":false,"build":"","slot":2},{"id":89,"name":"Muk","shiny":false,"build":"","slot":3},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":4},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":5},{"id":195,"name":"Quagsire","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000081','b41c2026-1215-4000-8000-000000000001','capture:644','Zekrom - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Rhyperior: earthquake; Whimsicott: moonblast; Steelix: earthquake; Gardevoir: moonblast; Excadrill: earthquake; Hippowdon: earthquake.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":1},{"id":547,"name":"Whimsicott","shiny":false,"build":"","slot":2},{"id":208,"name":"Steelix","shiny":false,"build":"","slot":3},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":4},{"id":530,"name":"Excadrill","shiny":false,"build":"","slot":5},{"id":450,"name":"Hippowdon","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000082','b41c2026-1215-4000-8000-000000000002','capture:644','Mega Steelix và một slot Legendary cho Zekrom','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Steelix: earthquake; Dialga: roar-of-time; Rhyperior: earthquake; Whimsicott: moonblast; Gardevoir: moonblast; Excadrill: earthquake.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72081,"name":"Mega Steelix","shiny":false,"build":"","slot":1},{"id":483,"name":"Dialga","shiny":false,"build":"","slot":2},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":3},{"id":547,"name":"Whimsicott","shiny":false,"build":"","slot":4},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":5},{"id":530,"name":"Excadrill","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000083','b41c2026-1215-4000-8000-000000000003','capture:645','Đội tham khảo để thử sức Landorus','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Lapras: blizzard; Walrein: blizzard; Glaceon: blizzard; Vanilluxe: blizzard; Beartic: icicle-crash; Cloyster: blizzard.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":131,"name":"Lapras","shiny":false,"build":"","slot":1},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":2},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":3},{"id":584,"name":"Vanilluxe","shiny":false,"build":"","slot":4},{"id":614,"name":"Beartic","shiny":false,"build":"","slot":5},{"id":91,"name":"Cloyster","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000084','b41c2026-1215-4000-8000-000000000004','capture:645','Landorus - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Abomasnow: blizzard; White Kyurem: blizzard; Lapras: blizzard; Walrein: blizzard; Glaceon: blizzard; Vanilluxe: blizzard.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":74601,"name":"Mega Abomasnow","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":131,"name":"Lapras","shiny":false,"build":"","slot":3},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":4},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":5},{"id":584,"name":"Vanilluxe","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000085','b41c2026-1215-4000-8000-000000000005','capture:646','Kyurem - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Escavalier: iron-head; Metagross: meteor-mash; Empoleon: flash-cannon; Magnezone: flash-cannon; Gardevoir: moonblast; Chandelure: overheat.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":1},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":2},{"id":395,"name":"Empoleon","shiny":false,"build":"","slot":3},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":4},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":5},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000086','b41c2026-1215-4000-8000-000000000006','capture:646','Thử Kyurem với Mega Metagross','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Metagross: meteor-mash; Jirachi: doom-desire; Escavalier: iron-head; Empoleon: flash-cannon; Magnezone: flash-cannon; Gardevoir: moonblast.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73761,"name":"Mega Metagross","shiny":false,"build":"","slot":1},{"id":385,"name":"Jirachi","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":395,"name":"Empoleon","shiny":false,"build":"","slot":4},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":5},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000087','b41c2026-1215-4000-8000-000000000007','capture:647','Đội sáu con cho Keldeo','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Roserade: leaf-storm; Exeggutor: leaf-storm; Vileplume: leaf-storm; Venusaur: leaf-storm; Amoonguss: leaf-storm; Slowking: future-sight.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":407,"name":"Roserade","shiny":false,"build":"","slot":1},{"id":103,"name":"Exeggutor","shiny":false,"build":"","slot":2},{"id":45,"name":"Vileplume","shiny":false,"build":"","slot":3},{"id":3,"name":"Venusaur","shiny":false,"build":"","slot":4},{"id":591,"name":"Amoonguss","shiny":false,"build":"","slot":5},{"id":199,"name":"Slowking","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000088','b41c2026-1215-4000-8000-000000000008','capture:647','Mega Venusaur dẫn đội đánh Keldeo','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Venusaur: leaf-storm; Rayquaza: dragon-ascent; Roserade: leaf-storm; Exeggutor: leaf-storm; Vileplume: leaf-storm; Amoonguss: leaf-storm.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":70031,"name":"Mega Venusaur","shiny":false,"build":"","slot":1},{"id":384,"name":"Rayquaza","shiny":false,"build":"","slot":2},{"id":407,"name":"Roserade","shiny":false,"build":"","slot":3},{"id":103,"name":"Exeggutor","shiny":false,"build":"","slot":4},{"id":45,"name":"Vileplume","shiny":false,"build":"","slot":5},{"id":591,"name":"Amoonguss","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000089','b41c2026-1215-4000-8000-000000000009','capture:648','Không cần Mega vẫn có đội đánh Meloetta','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Spiritomb: foul-play; Escavalier: megahorn; Sableye: foul-play; Tyranitar: foul-play; Scizor: x-scissor; Metagross: meteor-mash.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":442,"name":"Spiritomb","shiny":false,"build":"","slot":1},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":2},{"id":302,"name":"Sableye","shiny":false,"build":"","slot":3},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":4},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":5},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000090','b41c2026-1215-4000-8000-000000000010','capture:648','Meloetta - dành slot cho Mega Sableye','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Sableye: foul-play; Ho-Oh: sacred-fire; Spiritomb: foul-play; Escavalier: megahorn; Tyranitar: foul-play; Scizor: x-scissor.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73021,"name":"Mega Sableye","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":442,"name":"Spiritomb","shiny":false,"build":"","slot":3},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":4},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":5},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000091','b41c2026-1215-4000-8000-000000000011','capture:649','Ghép đội thường đi Genesect','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Chandelure: overheat; Camerupt: eruption; Volcarona: overheat; Flareon: flare-blitz; Darmanitan: flare-blitz; Magmortar: overheat.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":1},{"id":323,"name":"Camerupt","shiny":false,"build":"","slot":2},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":3},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":4},{"id":555,"name":"Darmanitan","shiny":false,"build":"","slot":5},{"id":467,"name":"Magmortar","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000092','b41c2026-1215-4000-8000-000000000012','capture:649','Đánh Genesect cùng Mega Camerupt','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Camerupt: eruption; Reshiram: blue-flare; Chandelure: overheat; Volcarona: overheat; Flareon: flare-blitz; Darmanitan: flare-blitz.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73231,"name":"Mega Camerupt","shiny":false,"build":"","slot":1},{"id":643,"name":"Reshiram","shiny":false,"build":"","slot":2},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":3},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":4},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":5},{"id":555,"name":"Darmanitan","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000093','b41c2026-1215-4000-8000-000000000013','capture:716','Xerneas - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Muk: gunk-shot; Swalot: gunk-shot; Weezing: gunk-shot; Metagross: meteor-mash; Garbodor: gunk-shot; Escavalier: iron-head.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: moonblast.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":89,"name":"Muk","shiny":false,"build":"","slot":1},{"id":317,"name":"Swalot","shiny":false,"build":"","slot":2},{"id":110,"name":"Weezing","shiny":false,"build":"","slot":3},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":4},{"id":569,"name":"Garbodor","shiny":false,"build":"","slot":5},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000094','b41c2026-1215-4000-8000-000000000014','capture:716','Mega Metagross và một slot Legendary cho Xerneas','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Metagross: meteor-mash; Ho-Oh: sacred-fire; Muk: gunk-shot; Swalot: gunk-shot; Weezing: gunk-shot; Garbodor: gunk-shot.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: moonblast.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73761,"name":"Mega Metagross","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":89,"name":"Muk","shiny":false,"build":"","slot":3},{"id":317,"name":"Swalot","shiny":false,"build":"","slot":4},{"id":110,"name":"Weezing","shiny":false,"build":"","slot":5},{"id":569,"name":"Garbodor","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000095','b41c2026-1215-4000-8000-000000000015','capture:717','Đội tham khảo để thử sức Yveltal','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Magnezone: zap-cannon; Rampardos: head-smash; Ampharos: zap-cannon; Gigalith: stone-edge; Muk: gunk-shot; Stunfisk: thunder.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: oblivion-wing.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":1},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":2},{"id":181,"name":"Ampharos","shiny":false,"build":"","slot":3},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":4},{"id":89,"name":"Muk","shiny":false,"build":"","slot":5},{"id":618,"name":"Stunfisk","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000096','b41c2026-1215-4000-8000-000000000016','capture:717','Yveltal - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Aerodactyl: stone-edge; White Kyurem: blizzard; Magnezone: zap-cannon; Rampardos: head-smash; Ampharos: zap-cannon; Gigalith: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: oblivion-wing.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":71421,"name":"Mega Aerodactyl","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":3},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":4},{"id":181,"name":"Ampharos","shiny":false,"build":"","slot":5},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000097','b41c2026-1215-4000-8000-000000000001','capture:718','Zygarde - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Abomasnow: blizzard; Glaceon: blizzard; Lapras: blizzard; Avalugg: icicle-crash; Walrein: blizzard; Whimsicott: moonblast.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: thousand-arrows.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":460,"name":"Abomasnow","shiny":false,"build":"","slot":1},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":2},{"id":131,"name":"Lapras","shiny":false,"build":"","slot":3},{"id":713,"name":"Avalugg","shiny":false,"build":"","slot":4},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":5},{"id":547,"name":"Whimsicott","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000098','b41c2026-1215-4000-8000-000000000002','capture:718','Thử Zygarde với Mega Abomasnow','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Abomasnow: blizzard; White Kyurem: blizzard; Glaceon: blizzard; Lapras: blizzard; Avalugg: icicle-crash; Walrein: blizzard.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: thousand-arrows.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":74601,"name":"Mega Abomasnow","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":3},{"id":131,"name":"Lapras","shiny":false,"build":"","slot":4},{"id":713,"name":"Avalugg","shiny":false,"build":"","slot":5},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000099','b41c2026-1215-4000-8000-000000000003','capture:719','Đội sáu con cho Diancie','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Bronzong: iron-head; Excadrill: iron-head; Metagross: meteor-mash; Nidoking: earthquake; Aggron: iron-tail; Klinklang: gear-grind.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: diamond-storm.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":1},{"id":530,"name":"Excadrill","shiny":false,"build":"","slot":2},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":3},{"id":34,"name":"Nidoking","shiny":false,"build":"","slot":4},{"id":306,"name":"Aggron","shiny":false,"build":"","slot":5},{"id":601,"name":"Klinklang","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000100','b41c2026-1215-4000-8000-000000000004','capture:719','Mega Steelix dẫn đội đánh Diancie','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Steelix: iron-tail; Jirachi: doom-desire; Bronzong: iron-head; Excadrill: iron-head; Metagross: meteor-mash; Nidoking: earthquake.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: diamond-storm.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72081,"name":"Mega Steelix","shiny":false,"build":"","slot":1},{"id":385,"name":"Jirachi","shiny":false,"build":"","slot":2},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":3},{"id":530,"name":"Excadrill","shiny":false,"build":"","slot":4},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":5},{"id":34,"name":"Nidoking","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000101','b41c2026-1215-4000-8000-000000000005','capture:720','Không cần Mega vẫn có đội đánh Hoopa','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: foul-play; Skuntank: foul-play; Drapion: throat-chop; Pangoro: foul-play; Umbreon: foul-play; Krookodile: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: hyperspace-hole.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":2},{"id":452,"name":"Drapion","shiny":false,"build":"","slot":3},{"id":675,"name":"Pangoro","shiny":false,"build":"","slot":4},{"id":197,"name":"Umbreon","shiny":false,"build":"","slot":5},{"id":553,"name":"Krookodile","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000102','b41c2026-1215-4000-8000-000000000006','capture:720','Hoopa - dành slot cho Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: foul-play; Yveltal: foul-play; Skuntank: foul-play; Drapion: throat-chop; Pangoro: foul-play; Umbreon: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: hyperspace-hole.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":717,"name":"Yveltal","shiny":false,"build":"","slot":2},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":3},{"id":452,"name":"Drapion","shiny":false,"build":"","slot":4},{"id":675,"name":"Pangoro","shiny":false,"build":"","slot":5},{"id":197,"name":"Umbreon","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000103','b41c2026-1215-4000-8000-000000000007','capture:721','Ghép đội thường đi Volcanion','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Dragalge: draco-meteor; Goodra: draco-meteor; Bellossom: leaf-storm; Kingdra: draco-meteor; Tyranitar: stone-edge; Muk: gunk-shot.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: steam-eruption.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":691,"name":"Dragalge","shiny":false,"build":"","slot":1},{"id":706,"name":"Goodra","shiny":false,"build":"","slot":2},{"id":182,"name":"Bellossom","shiny":false,"build":"","slot":3},{"id":230,"name":"Kingdra","shiny":false,"build":"","slot":4},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":5},{"id":89,"name":"Muk","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000104','b41c2026-1215-4000-8000-000000000008','capture:721','Đánh Volcanion cùng Mega Ampharos','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Ampharos: zap-cannon; Kyogre: origin-pulse; Dragalge: draco-meteor; Goodra: draco-meteor; Bellossom: leaf-storm; Kingdra: draco-meteor.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: steam-eruption.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":71811,"name":"Mega Ampharos","shiny":false,"build":"","slot":1},{"id":382,"name":"Kyogre","shiny":false,"build":"","slot":2},{"id":691,"name":"Dragalge","shiny":false,"build":"","slot":3},{"id":706,"name":"Goodra","shiny":false,"build":"","slot":4},{"id":182,"name":"Bellossom","shiny":false,"build":"","slot":5},{"id":230,"name":"Kingdra","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000105','b41c2026-1215-4000-8000-000000000009','capture:38601','Deoxys (Attack) - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: foul-play; Krookodile: foul-play; Hydreigon: dark-pulse; Escavalier: megahorn; Weavile: foul-play; Scizor: x-scissor.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psycho-boost.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":553,"name":"Krookodile","shiny":false,"build":"","slot":2},{"id":635,"name":"Hydreigon","shiny":false,"build":"","slot":3},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":4},{"id":461,"name":"Weavile","shiny":false,"build":"","slot":5},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000106','b41c2026-1215-4000-8000-000000000010','capture:38601','Mega Tyranitar và một slot Legendary cho Deoxys (Attack)','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: foul-play; Darkrai: dark-pulse; Krookodile: foul-play; Hydreigon: dark-pulse; Escavalier: megahorn; Weavile: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psycho-boost.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":491,"name":"Darkrai","shiny":false,"build":"","slot":2},{"id":553,"name":"Krookodile","shiny":false,"build":"","slot":3},{"id":635,"name":"Hydreigon","shiny":false,"build":"","slot":4},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":5},{"id":461,"name":"Weavile","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000107','b41c2026-1215-4000-8000-000000000011','capture:38602','Đội tham khảo để thử sức Deoxys (Defense)','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: foul-play; Bisharp: foul-play; Hydreigon: dark-pulse; Escavalier: megahorn; Skuntank: foul-play; Weavile: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psycho-boost.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":2},{"id":635,"name":"Hydreigon","shiny":false,"build":"","slot":3},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":4},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":5},{"id":461,"name":"Weavile","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000108','b41c2026-1215-4000-8000-000000000012','capture:38602','Deoxys (Defense) - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: foul-play; Darkrai: dark-pulse; Bisharp: foul-play; Hydreigon: dark-pulse; Escavalier: megahorn; Skuntank: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psycho-boost.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":491,"name":"Darkrai","shiny":false,"build":"","slot":2},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":3},{"id":635,"name":"Hydreigon","shiny":false,"build":"","slot":4},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":5},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000109','b41c2026-1215-4000-8000-000000000013','capture:38603','Deoxys (Speed) - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: foul-play; Escavalier: megahorn; Bisharp: foul-play; Weavile: foul-play; Skuntank: foul-play; Umbreon: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psycho-boost.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":2},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":3},{"id":461,"name":"Weavile","shiny":false,"build":"","slot":4},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":5},{"id":197,"name":"Umbreon","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000110','b41c2026-1215-4000-8000-000000000014','capture:38603','Thử Deoxys (Speed) với Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: foul-play; White Kyurem: draco-meteor; Escavalier: megahorn; Bisharp: foul-play; Weavile: foul-play; Skuntank: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psycho-boost.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":4},{"id":461,"name":"Weavile","shiny":false,"build":"","slot":5},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000111','b41c2026-1215-4000-8000-000000000015','capture:48701','Đội sáu con cho Giratina (Origin)','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: foul-play; Glaceon: blizzard; Walrein: blizzard; Garchomp: outrage; Mamoswine: icicle-spear; Dragonite: outrage.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: shadow-force.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":2},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":3},{"id":445,"name":"Garchomp","shiny":false,"build":"","slot":4},{"id":473,"name":"Mamoswine","shiny":false,"build":"","slot":5},{"id":149,"name":"Dragonite","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000112','b41c2026-1215-4000-8000-000000000016','capture:48701','Mega Tyranitar dẫn đội đánh Giratina (Origin)','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: foul-play; White Kyurem: draco-meteor; Glaceon: blizzard; Walrein: blizzard; Garchomp: outrage; Mamoswine: icicle-spear.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: shadow-force.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":3},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":4},{"id":445,"name":"Garchomp","shiny":false,"build":"","slot":5},{"id":473,"name":"Mamoswine","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000113','b41c2026-1215-4000-8000-000000000001','capture:49201','Không cần Mega vẫn có đội đánh Shaymin (Sky)','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Roserade: sludge-bomb; Chandelure: overheat; Volcarona: overheat; Charizard: overheat; Crobat: brave-bird; Venusaur: sludge-bomb.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: seed-flare.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":407,"name":"Roserade","shiny":false,"build":"","slot":1},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":2},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":3},{"id":6,"name":"Charizard","shiny":false,"build":"","slot":4},{"id":169,"name":"Crobat","shiny":false,"build":"","slot":5},{"id":3,"name":"Venusaur","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000114','b41c2026-1215-4000-8000-000000000002','capture:49201','Shaymin (Sky) - dành slot cho Mega Charizard Y','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Charizard Y: overheat; White Kyurem: blizzard; Roserade: sludge-bomb; Chandelure: overheat; Volcarona: overheat; Crobat: brave-bird.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: seed-flare.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":70062,"name":"Mega Charizard Y","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":407,"name":"Roserade","shiny":false,"build":"","slot":3},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":4},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":5},{"id":169,"name":"Crobat","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000115','b41c2026-1215-4000-8000-000000000003','capture:64101','Ghép đội thường đi Tornadus (Therian)','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Rhyperior: stone-edge; Relicanth: head-smash; Gigalith: stone-edge; Ampharos: zap-cannon; Muk: gunk-shot; Archeops: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":1},{"id":369,"name":"Relicanth","shiny":false,"build":"","slot":2},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":3},{"id":181,"name":"Ampharos","shiny":false,"build":"","slot":4},{"id":89,"name":"Muk","shiny":false,"build":"","slot":5},{"id":567,"name":"Archeops","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000116','b41c2026-1215-4000-8000-000000000004','capture:64101','Đánh Tornadus (Therian) cùng Mega Ampharos','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Ampharos: zap-cannon; Ho-Oh: sacred-fire; Rhyperior: stone-edge; Relicanth: head-smash; Gigalith: stone-edge; Muk: gunk-shot.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":71811,"name":"Mega Ampharos","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":3},{"id":369,"name":"Relicanth","shiny":false,"build":"","slot":4},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":5},{"id":89,"name":"Muk","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000117','b41c2026-1215-4000-8000-000000000005','capture:64201','Thundurus (Therian) - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Rhyperior: stone-edge; Golem: stone-edge; Muk: gunk-shot; Rampardos: head-smash; Slaking: mega-kick; Gyarados: ice-fang.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":1},{"id":76,"name":"Golem","shiny":false,"build":"","slot":2},{"id":89,"name":"Muk","shiny":false,"build":"","slot":3},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":4},{"id":289,"name":"Slaking","shiny":false,"build":"","slot":5},{"id":130,"name":"Gyarados","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000118','b41c2026-1215-4000-8000-000000000006','capture:64201','Mega Garchomp và một slot Legendary cho Thundurus (Therian)','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Garchomp: outrage; White Kyurem: blizzard; Rhyperior: stone-edge; Golem: stone-edge; Muk: gunk-shot; Rampardos: head-smash.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":74451,"name":"Mega Garchomp","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":3},{"id":76,"name":"Golem","shiny":false,"build":"","slot":4},{"id":89,"name":"Muk","shiny":false,"build":"","slot":5},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000119','b41c2026-1215-4000-8000-000000000007','capture:64501','Đội tham khảo để thử sức Landorus (Therian)','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Glaceon: blizzard; Froslass: blizzard; Walrein: blizzard; Lapras: blizzard; Weavile: triple-axel; Mamoswine: icicle-spear.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":1},{"id":478,"name":"Froslass","shiny":false,"build":"","slot":2},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":3},{"id":131,"name":"Lapras","shiny":false,"build":"","slot":4},{"id":461,"name":"Weavile","shiny":false,"build":"","slot":5},{"id":473,"name":"Mamoswine","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000120','b41c2026-1215-4000-8000-000000000008','capture:64501','Landorus (Therian) - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Abomasnow: blizzard; White Kyurem: blizzard; Glaceon: blizzard; Froslass: blizzard; Walrein: blizzard; Lapras: blizzard.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":74601,"name":"Mega Abomasnow","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":3},{"id":478,"name":"Froslass","shiny":false,"build":"","slot":4},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":5},{"id":131,"name":"Lapras","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000121','b41c2026-1215-4000-8000-000000000009','capture:64601','Black Kyurem - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Metagross: meteor-mash; Magnezone: flash-cannon; Probopass: meteor-beam; Escavalier: iron-head; Lucario: focus-blast; Aggron: iron-tail.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":376,"name":"Metagross","shiny":false,"build":"","slot":1},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":2},{"id":476,"name":"Probopass","shiny":false,"build":"","slot":3},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":4},{"id":448,"name":"Lucario","shiny":false,"build":"","slot":5},{"id":306,"name":"Aggron","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000122','b41c2026-1215-4000-8000-000000000010','capture:64601','Thử Black Kyurem với Mega Metagross','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Metagross: meteor-mash; Dialga: roar-of-time; Magnezone: flash-cannon; Probopass: meteor-beam; Escavalier: iron-head; Lucario: focus-blast.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73761,"name":"Mega Metagross","shiny":false,"build":"","slot":1},{"id":483,"name":"Dialga","shiny":false,"build":"","slot":2},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":3},{"id":476,"name":"Probopass","shiny":false,"build":"","slot":4},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":5},{"id":448,"name":"Lucario","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000123','b41c2026-1215-4000-8000-000000000011','capture:64602','Đội sáu con cho White Kyurem','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tentacruel: gunk-shot; Muk: gunk-shot; Gardevoir: moonblast; Metagross: meteor-mash; Tyranitar: stone-edge; Empoleon: flash-cannon.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73,"name":"Tentacruel","shiny":false,"build":"","slot":1},{"id":89,"name":"Muk","shiny":false,"build":"","slot":2},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":3},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":4},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":5},{"id":395,"name":"Empoleon","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000124','b41c2026-1215-4000-8000-000000000012','capture:64602','Mega Metagross dẫn đội đánh White Kyurem','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Metagross: meteor-mash; Heatran: flash-cannon; Tentacruel: gunk-shot; Muk: gunk-shot; Gardevoir: moonblast; Tyranitar: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73761,"name":"Mega Metagross","shiny":false,"build":"","slot":1},{"id":485,"name":"Heatran","shiny":false,"build":"","slot":2},{"id":73,"name":"Tentacruel","shiny":false,"build":"","slot":3},{"id":89,"name":"Muk","shiny":false,"build":"","slot":4},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":5},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000125','b41c2026-1215-4000-8000-000000000013','capture:64801','Không cần Mega vẫn có đội đánh Meloetta (Pirouette)','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Chandelure: overheat; Metagross: meteor-mash; Dusknoir: payback; Gardevoir: moonblast; Blaziken: flare-blitz; Cofagrigus: dark-pulse.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":1},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":2},{"id":477,"name":"Dusknoir","shiny":false,"build":"","slot":3},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":4},{"id":257,"name":"Blaziken","shiny":false,"build":"","slot":5},{"id":563,"name":"Cofagrigus","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000126','b41c2026-1215-4000-8000-000000000014','capture:64801','Meloetta (Pirouette) - dành slot cho Mega Gyarados','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Gyarados: crunch; Lugia: sky-attack; Chandelure: overheat; Metagross: meteor-mash; Dusknoir: payback; Gardevoir: moonblast.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":71301,"name":"Mega Gyarados","shiny":false,"build":"","slot":1},{"id":249,"name":"Lugia","shiny":false,"build":"","slot":2},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":3},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":4},{"id":477,"name":"Dusknoir","shiny":false,"build":"","slot":5},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000127','b41c2026-1215-4000-8000-000000000015','capture:64901','Ghép đội thường đi Genesect (Douse)','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Chandelure: overheat; Camerupt: eruption; Volcarona: overheat; Flareon: flare-blitz; Darmanitan: flare-blitz; Magmortar: overheat.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":1},{"id":323,"name":"Camerupt","shiny":false,"build":"","slot":2},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":3},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":4},{"id":555,"name":"Darmanitan","shiny":false,"build":"","slot":5},{"id":467,"name":"Magmortar","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000128','b41c2026-1215-4000-8000-000000000016','capture:64901','Đánh Genesect (Douse) cùng Mega Camerupt','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Camerupt: eruption; Reshiram: blue-flare; Chandelure: overheat; Volcarona: overheat; Flareon: flare-blitz; Darmanitan: flare-blitz.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73231,"name":"Mega Camerupt","shiny":false,"build":"","slot":1},{"id":643,"name":"Reshiram","shiny":false,"build":"","slot":2},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":3},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":4},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":5},{"id":555,"name":"Darmanitan","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000129','b41c2026-1215-4000-8000-000000000001','capture:64902','Genesect (Shock) - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Chandelure: overheat; Camerupt: eruption; Volcarona: overheat; Flareon: flare-blitz; Darmanitan: flare-blitz; Magmortar: overheat.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":1},{"id":323,"name":"Camerupt","shiny":false,"build":"","slot":2},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":3},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":4},{"id":555,"name":"Darmanitan","shiny":false,"build":"","slot":5},{"id":467,"name":"Magmortar","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000130','b41c2026-1215-4000-8000-000000000002','capture:64902','Mega Camerupt và một slot Legendary cho Genesect (Shock)','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Camerupt: eruption; Reshiram: blue-flare; Chandelure: overheat; Volcarona: overheat; Flareon: flare-blitz; Darmanitan: flare-blitz.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73231,"name":"Mega Camerupt","shiny":false,"build":"","slot":1},{"id":643,"name":"Reshiram","shiny":false,"build":"","slot":2},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":3},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":4},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":5},{"id":555,"name":"Darmanitan","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000131','b41c2026-1215-4000-8000-000000000003','capture:64903','Đội tham khảo để thử sức Genesect (Burn)','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Chandelure: overheat; Camerupt: eruption; Volcarona: overheat; Flareon: flare-blitz; Darmanitan: flare-blitz; Magmortar: overheat.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":1},{"id":323,"name":"Camerupt","shiny":false,"build":"","slot":2},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":3},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":4},{"id":555,"name":"Darmanitan","shiny":false,"build":"","slot":5},{"id":467,"name":"Magmortar","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000132','b41c2026-1215-4000-8000-000000000004','capture:64903','Genesect (Burn) - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Camerupt: eruption; Reshiram: blue-flare; Chandelure: overheat; Volcarona: overheat; Flareon: flare-blitz; Darmanitan: flare-blitz.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73231,"name":"Mega Camerupt","shiny":false,"build":"","slot":1},{"id":643,"name":"Reshiram","shiny":false,"build":"","slot":2},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":3},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":4},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":5},{"id":555,"name":"Darmanitan","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000133','b41c2026-1215-4000-8000-000000000005','capture:64904','Genesect (Chill) - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Chandelure: overheat; Camerupt: eruption; Volcarona: overheat; Flareon: flare-blitz; Darmanitan: flare-blitz; Magmortar: overheat.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":1},{"id":323,"name":"Camerupt","shiny":false,"build":"","slot":2},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":3},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":4},{"id":555,"name":"Darmanitan","shiny":false,"build":"","slot":5},{"id":467,"name":"Magmortar","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000134','b41c2026-1215-4000-8000-000000000006','capture:64904','Thử Genesect (Chill) với Mega Camerupt','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Camerupt: eruption; Reshiram: blue-flare; Chandelure: overheat; Volcarona: overheat; Flareon: flare-blitz; Darmanitan: flare-blitz.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73231,"name":"Mega Camerupt","shiny":false,"build":"","slot":1},{"id":643,"name":"Reshiram","shiny":false,"build":"","slot":2},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":3},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":4},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":5},{"id":555,"name":"Darmanitan","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000135','b41c2026-1215-4000-8000-000000000007','legendary:71501','Đội sáu con cho Mega Mewtwo X','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Delphox: overheat; Musharna: moonblast; Florges: moonblast; Sylveon: moonblast; Gardevoir: moonblast; Spiritomb: poltergeist.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psystrike.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":655,"name":"Delphox","shiny":false,"build":"","slot":1},{"id":518,"name":"Musharna","shiny":false,"build":"","slot":2},{"id":671,"name":"Florges","shiny":false,"build":"","slot":3},{"id":700,"name":"Sylveon","shiny":false,"build":"","slot":4},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":5},{"id":442,"name":"Spiritomb","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000136','b41c2026-1215-4000-8000-000000000008','legendary:71501','Mega Gardevoir dẫn đội đánh Mega Mewtwo X','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Gardevoir: moonblast; Lugia: aeroblast; Delphox: overheat; Musharna: moonblast; Florges: moonblast; Sylveon: moonblast.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psystrike.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72821,"name":"Mega Gardevoir","shiny":false,"build":"","slot":1},{"id":249,"name":"Lugia","shiny":false,"build":"","slot":2},{"id":655,"name":"Delphox","shiny":false,"build":"","slot":3},{"id":518,"name":"Musharna","shiny":false,"build":"","slot":4},{"id":671,"name":"Florges","shiny":false,"build":"","slot":5},{"id":700,"name":"Sylveon","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000137','b41c2026-1215-4000-8000-000000000009','legendary:71502','Không cần Mega vẫn có đội đánh Mega Mewtwo Y','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Escavalier: megahorn; Scizor: x-scissor; Delphox: overheat; Malamar: foul-play; Metagross: meteor-mash; Spiritomb: poltergeist.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psystrike.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":1},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":2},{"id":655,"name":"Delphox","shiny":false,"build":"","slot":3},{"id":687,"name":"Malamar","shiny":false,"build":"","slot":4},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":5},{"id":442,"name":"Spiritomb","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000138','b41c2026-1215-4000-8000-000000000010','legendary:71502','Mega Mewtwo Y - dành slot cho Mega Metagross','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Metagross: meteor-mash; Ho-Oh: sacred-fire; Escavalier: megahorn; Scizor: x-scissor; Delphox: overheat; Malamar: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psystrike.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73761,"name":"Mega Metagross","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":4},{"id":655,"name":"Delphox","shiny":false,"build":"","slot":5},{"id":687,"name":"Malamar","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000139','b41c2026-1215-4000-8000-000000000011','capture:72001','Ghép đội thường đi Hoopa (Unbound)','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: foul-play; Skuntank: foul-play; Drapion: throat-chop; Pangoro: foul-play; Umbreon: foul-play; Krookodile: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: hyperspace-hole.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":2},{"id":452,"name":"Drapion","shiny":false,"build":"","slot":3},{"id":675,"name":"Pangoro","shiny":false,"build":"","slot":4},{"id":197,"name":"Umbreon","shiny":false,"build":"","slot":5},{"id":553,"name":"Krookodile","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000140','b41c2026-1215-4000-8000-000000000012','capture:72001','Đánh Hoopa (Unbound) cùng Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: foul-play; Yveltal: foul-play; Skuntank: foul-play; Drapion: throat-chop; Pangoro: foul-play; Umbreon: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: hyperspace-hole.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":717,"name":"Yveltal","shiny":false,"build":"","slot":2},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":3},{"id":452,"name":"Drapion","shiny":false,"build":"","slot":4},{"id":675,"name":"Pangoro","shiny":false,"build":"","slot":5},{"id":197,"name":"Umbreon","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000141','b41c2026-1215-4000-8000-000000000013','legendary:73801','Mega Latias - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Escavalier: megahorn; Delphox: overheat; Metagross: meteor-mash; Scizor: x-scissor; Gardevoir: moonblast; Bisharp: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: mist-ball.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":1},{"id":655,"name":"Delphox","shiny":false,"build":"","slot":2},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":3},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":4},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":5},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000142','b41c2026-1215-4000-8000-000000000014','legendary:73801','Mega Gardevoir và một slot Legendary cho Mega Latias','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Gardevoir: moonblast; Dialga: roar-of-time; Escavalier: megahorn; Delphox: overheat; Metagross: meteor-mash; Scizor: x-scissor.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: mist-ball.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72821,"name":"Mega Gardevoir","shiny":false,"build":"","slot":1},{"id":483,"name":"Dialga","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":655,"name":"Delphox","shiny":false,"build":"","slot":4},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":5},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000143','b41c2026-1215-4000-8000-000000000015','legendary:73811','Đội tham khảo để thử sức Mega Latios','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Escavalier: megahorn; Delphox: overheat; Metagross: meteor-mash; Scizor: x-scissor; Gardevoir: moonblast; Bisharp: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: luster-purge.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":1},{"id":655,"name":"Delphox","shiny":false,"build":"","slot":2},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":3},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":4},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":5},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000144','b41c2026-1215-4000-8000-000000000016','legendary:73811','Mega Latios - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Gardevoir: moonblast; Dialga: roar-of-time; Escavalier: megahorn; Delphox: overheat; Metagross: meteor-mash; Scizor: x-scissor.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: luster-purge.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72821,"name":"Mega Gardevoir","shiny":false,"build":"","slot":1},{"id":483,"name":"Dialga","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":655,"name":"Delphox","shiny":false,"build":"","slot":4},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":5},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000145','b41c2026-1215-4000-8000-000000000001','legendary:73821','Primal Kyogre - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Meganium: solar-blade; Trevenant: wood-hammer; Ferrothorn: power-whip; Goodra: power-whip; Gogoat: leaf-blade; Abomasnow: wood-hammer.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: origin-pulse.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":154,"name":"Meganium","shiny":false,"build":"","slot":1},{"id":709,"name":"Trevenant","shiny":false,"build":"","slot":2},{"id":598,"name":"Ferrothorn","shiny":false,"build":"","slot":3},{"id":706,"name":"Goodra","shiny":false,"build":"","slot":4},{"id":673,"name":"Gogoat","shiny":false,"build":"","slot":5},{"id":460,"name":"Abomasnow","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000146','b41c2026-1215-4000-8000-000000000002','legendary:73821','Thử Primal Kyogre với Mega Abomasnow','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Abomasnow: wood-hammer; Zekrom: bolt-strike; Meganium: solar-blade; Trevenant: wood-hammer; Ferrothorn: power-whip; Goodra: power-whip.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: origin-pulse.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":74601,"name":"Mega Abomasnow","shiny":false,"build":"","slot":1},{"id":644,"name":"Zekrom","shiny":false,"build":"","slot":2},{"id":154,"name":"Meganium","shiny":false,"build":"","slot":3},{"id":709,"name":"Trevenant","shiny":false,"build":"","slot":4},{"id":598,"name":"Ferrothorn","shiny":false,"build":"","slot":5},{"id":706,"name":"Goodra","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000147','b41c2026-1215-4000-8000-000000000003','legendary:73831','Đội sáu con cho Primal Groudon','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Meganium: leaf-storm; Gyarados: hydro-pump; Samurott: hydro-pump; Clawitzer: hydro-pump; Swanna: hydro-pump; Mantine: hydro-pump.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: precipice-blades.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":154,"name":"Meganium","shiny":false,"build":"","slot":1},{"id":130,"name":"Gyarados","shiny":false,"build":"","slot":2},{"id":503,"name":"Samurott","shiny":false,"build":"","slot":3},{"id":693,"name":"Clawitzer","shiny":false,"build":"","slot":4},{"id":581,"name":"Swanna","shiny":false,"build":"","slot":5},{"id":226,"name":"Mantine","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000148','b41c2026-1215-4000-8000-000000000004','legendary:73831','Mega Slowbro dẫn đội đánh Primal Groudon','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Slowbro: hydro-pump; Kyogre: origin-pulse; Meganium: leaf-storm; Gyarados: hydro-pump; Samurott: hydro-pump; Clawitzer: hydro-pump.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: precipice-blades.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":70801,"name":"Mega Slowbro","shiny":false,"build":"","slot":1},{"id":382,"name":"Kyogre","shiny":false,"build":"","slot":2},{"id":154,"name":"Meganium","shiny":false,"build":"","slot":3},{"id":130,"name":"Gyarados","shiny":false,"build":"","slot":4},{"id":503,"name":"Samurott","shiny":false,"build":"","slot":5},{"id":693,"name":"Clawitzer","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000149','b41c2026-1215-4000-8000-000000000005','legendary:73841','Không cần Mega vẫn có đội đánh Mega Rayquaza','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Aurorus: blizzard; Avalugg: icicle-crash; Beartic: icicle-crash; Gigalith: stone-edge; Tyranitar: stone-edge; Probopass: meteor-beam.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: dragon-ascent.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":699,"name":"Aurorus","shiny":false,"build":"","slot":1},{"id":713,"name":"Avalugg","shiny":false,"build":"","slot":2},{"id":614,"name":"Beartic","shiny":false,"build":"","slot":3},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":4},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":5},{"id":476,"name":"Probopass","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000150','b41c2026-1215-4000-8000-000000000006','legendary:73841','Mega Rayquaza - dành slot cho Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: stone-edge; Dialga: roar-of-time; Aurorus: blizzard; Avalugg: icicle-crash; Beartic: icicle-crash; Gigalith: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: dragon-ascent.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":483,"name":"Dialga","shiny":false,"build":"","slot":2},{"id":699,"name":"Aurorus","shiny":false,"build":"","slot":3},{"id":713,"name":"Avalugg","shiny":false,"build":"","slot":4},{"id":614,"name":"Beartic","shiny":false,"build":"","slot":5},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000151','b41c2026-1215-4000-8000-000000000007','legendary:77191','Ghép đội thường đi Mega Diancie','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Metagross: meteor-mash; Excadrill: iron-head; Nidoking: earthquake; Ferrothorn: iron-head; Steelix: iron-tail; Magnezone: flash-cannon.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: diamond-storm.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":376,"name":"Metagross","shiny":false,"build":"","slot":1},{"id":530,"name":"Excadrill","shiny":false,"build":"","slot":2},{"id":34,"name":"Nidoking","shiny":false,"build":"","slot":3},{"id":598,"name":"Ferrothorn","shiny":false,"build":"","slot":4},{"id":208,"name":"Steelix","shiny":false,"build":"","slot":5},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000152','b41c2026-1215-4000-8000-000000000008','legendary:77191','Đánh Mega Diancie cùng Mega Steelix','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Steelix: iron-tail; Jirachi: doom-desire; Metagross: meteor-mash; Excadrill: iron-head; Nidoking: earthquake; Ferrothorn: iron-head.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: diamond-storm.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72081,"name":"Mega Steelix","shiny":false,"build":"","slot":1},{"id":385,"name":"Jirachi","shiny":false,"build":"","slot":2},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":3},{"id":530,"name":"Excadrill","shiny":false,"build":"","slot":4},{"id":34,"name":"Nidoking","shiny":false,"build":"","slot":5},{"id":598,"name":"Ferrothorn","shiny":false,"build":"","slot":6}]'::jsonb);
do $$ begin if (select count(*) from community_private.posts)<>152 or exists(select 1 from community_private.ratings) or exists(select 1 from community_private.reports) then raise exception 'Replacement validation failed';end if;end $$;
commit;
