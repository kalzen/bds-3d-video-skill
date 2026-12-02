# Sửa template cho dự án mới

Template = code thật của video MIK Vũ Yên. Sau khi copy và thay `__SLUG__`, sửa các chỗ sau. Dùng Grep để tìm đúng dòng.

## scene.ts — máy quay

- `KEYS()`: mỗi khoá `k(thờiĐiểm, điểmNhìn[x,z], khoảngCách m, gócNgẩng °, hướng °)`; 90° = nhìn thẳng xuống, hướng 0 = nhìn về bắc.
  Thời điểm luôn neo theo lời đọc: `A("id")` (đầu câu) hoặc `A("id","từ")`.
- POI dùng: `P.center` (điểm mốc trung tâm), `P.vinwonders`, `P.marina`, `P.horse`, `P.golf`, `P.vincom`, `P.airport`. Dự án mới: **đổi tên khoá** cho đúng tiện ích thật (vd `P.aeon`, `P.school`) ở cả `project.json` và mọi file template, hoặc giữ khoá cũ và chỉ đổi toạ độ/nhãn (nhanh nhưng khó đọc).
- `ISLE`: điểm nhìn toàn khu (đặt giữa dự án và cụm tiện ích).
- Khoảng cách gợi ý: 5 000–6 500 m (thành phố), 1 500–2 700 m (toàn dự án), 300–800 m (giữa các tòa), 11 000+ m (toàn vùng). Góc ngẩng 11–30° là cận cảnh điện ảnh; 60–84° là bản đồ.
- `RISE_AT`: lúc tháp bắt đầu mọc (mặc định 1,2 s trước từ "thành" của câu intro).

## World3D.tsx — 3D

- `<Route …>` (≈ dòng 716): mỗi lộ trình phát sáng, khoá trong `S.routes` + mốc thời gian + màu.
- Mảng điểm sáng đánh dấu `["vinwonders","marina","vincom","airport","center"]`.
- `facadeTextures(...)` / `isTerra`: bảng màu mặt đứng. MIK: đất nung `#c87c5d` khung `#94452f` + kem `#ece4d6`. Đổi theo ảnh phối cảnh của dự án (lấy mẫu màu bằng PIL). `isTerra` hiện chọn tháp ≥ 15 tầng có `seed % 3 !== 1`.
- Ánh sáng/hoàng hôn: `Lights`, `SceneFog`, nền gradient trong `ProjectVideo.tsx`.
- `FLOOR = 3.25` m/tầng trong `scene.ts`.

## SitePlan.tsx — nội khu

Tự sinh từ `scene.json` (cỏ, lối dạo, hồ bơi, quảng trường, cây, đèn). Thường không cần sửa; muốn thưa/dày cây thì chỉnh số lần thử trong `tryPlant`.

## Overlay.tsx — chữ (sửa nhiều nhất)

| Thành phần | Nội dung cần đổi |
|---|---|
| `HookTitle` | "Từ trung tâm …", "tới …", số km (tự đếm tới `S.routes.center.km` — km lái xe thật từ OSRM) |
| `ProjectTitle` | dòng vị trí, tên viết tắt chủ đầu tư ("MIK"), tên dự án ("Vũ Yên"), mô tả, "Quy mô 47,3 ha", từ khoá `A("intro","mik")` |
| `Stats` | 3 dòng: số tòa cao tầng, thấp tầng, số căn (`15000`) + từ khoá `va`, `khoang` |
| `GreenLife` | "19,6 ha" (`196` = ×10), 3 tiện ích nội khu + ảnh + từ khoá `ho`, `gym`, `san` |
| `RiverSide` | "hơn 1 km", "View thẳng sông Bạch Đằng", từ khoá `bach`. Dự án không ven nước → đổi thành chương khác (vd "Trục đường lớn", "Cảnh quan hồ") hoặc bỏ câu `river` |
| `Amenities` | mảng `items` (≤ 8): `at` = từ khoá, `title`, `sub`, `img` (trong `ref/dl/am/`), `pos`/`crop` để cắt chữ in sẵn; mục không có ảnh thì thẻ giữ ảnh trước |
| `Heading` 06 + `Distances` | tên điểm + khoá lộ trình (`vincom`, `airport`) |
| `Render` | ảnh phối cảnh (`ref/dl/…`), dòng nguồn ảnh, mảng `units` (tên căn + diện tích), giá ("3 tỷ"), từ khoá `studio`, `mot`, `duplex`, `penthouse`, `gia` |
| `Why` | 6 điểm mạnh (≤ 38 ký tự/dòng) |
| `Cta` | tên dự án, câu CTA, chữ nút ("NHẮN ZALO NGAY") |
| `Marker` trong `Overlay` | nhãn bản đồ: POI, tiêu đề, dòng phụ, màu |
| `GhostNumber`, `Flares` | mốc chương |
| Chân trang | "Ranh: bản đồ vị trí <chủ đầu tư>"; **không** ghi tên website |
| Nhãn "VIDEO DEMO" | giữ nếu là bản demo; chỉ bỏ khi người dùng có quyền dùng tài sản và yêu cầu |

## ProjectVideo.tsx

- `hits`: mốc tiếng "pop" (đổi theo từ khoá mới). Whoosh tự theo khoá máy quay.
- Cần `src/audio-timeline.tsx` (`<Sfx>`) và file SFX trong `public/sfx/` (xem skill remotion-voiceover-sfx); không có SFX thì xoá `<SfxTrack />`.

## Đổi màu chủ đạo

`GOLD`, `GOLD_SOFT`, `GOLD_GRAD` đầu `Overlay.tsx`. Font: Cormorant Garamond + Montserrat (đều có bộ dấu tiếng Việt) — muốn đổi, chọn font Google có subset `vietnamese`.

Sau mỗi lần sửa: `check_cues.py` 0 lỗi → `tsc` → ảnh tĩnh.
