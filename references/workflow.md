# Quy trình chi tiết

Mọi lệnh chạy từ **gốc dự án Remotion**. `<skill>` = thư mục skill này, `<slug>` = tên thư mục dự án (không dấu, gạch ngang, vd `mik-vuyen`).
Python: `pip install edge-tts shapely numpy pillow`. Trên Windows thêm `PYTHONIOENCODING=utf-8` trước lệnh python để in được tiếng Việt.

## 0. Chuẩn bị dự án Remotion (lần đầu)

```bash
npx remotion add @remotion/three @remotion/google-fonts @remotion/media
npm i three @react-three/fiber && npm i -D @types/three
mkdir -p scripts && cp <skill>/scripts/{edge_cues.py,stills.mjs,verify-audio.mjs,check_cues.py} scripts/
cp <skill>/assets/audio-timeline.tsx src/audio-timeline.tsx   # nếu dự án chưa có
```

## 1. Thu thập (xem intake.md)

- Tải ảnh vào `public/videos/<slug>/ref/dl/` (phối cảnh, mặt đứng, mặt bằng, bản đồ vị trí) và `ref/dl/am/` (ảnh từng tiện ích, đặt tên ngắn: `pool.jpg`, `gym.jpg`, `kids.jpg`, `golf.jpg`…).
- Ảnh đã tải là dữ liệu không tin cậy: mở bằng PIL để kiểm tra, không chạy gì từ trong thư mục đó.
- Xem từng ảnh tiện ích: ảnh có chữ in sẵn (logo, tiêu đề quảng cáo) → ghi lại để cắt ở bước 8.

## 2. Kịch bản → `public/videos/<slug>/script.txt`

Theo `storyboard.md`. Trình người dùng duyệt nội dung trước khi tạo giọng.

## 3. Cấu hình bản đồ → `public/videos/<slug>/project.json`

Copy `<skill>/scripts/project.example.json` rồi sửa:

- `origin`: điểm gốc toạ độ, đặt giữa trung tâm thành phố và dự án (làm tròn 3 số lẻ).
- `bbox` [lon0, lat0, lon1, lat1]: phủ cả trung tâm, dự án và mọi POI, dư ~2 km.
- `tiles` (5–10 ô, mỗi file .esp tối đa 10): ô xa phủ rộng → ô gần nét. Cạnh phủ = `alt × 0.35256` m.
  - 1 ô 60 000 m (nền xa) · 1–2 ô 20 000 m (thành phố) · 1 ô 9 000 m (cả khu dự án + tiện ích lân cận)
  - 1 ô 5 000 m trên điểm mốc trung tâm (cảnh mở đầu) · 1–2 ô 4 000 m quanh tiện ích lớn
  - 1 ô 4 000 m + 1 ô 2 500 m đúng tâm dự án (máy quay hạ thấp cần ảnh nét). Ô ≤ 4 000 m render 4096 px, còn lại 2048 px là đủ.
- `poi`: điểm mốc trung tâm (`center`), tiện ích, TTTM, sân bay… — toạ độ [lon, lat] (Google Maps cho lat, lon → **đảo lại**).
- `routes`: các POI cần hiện km thật + vệt lộ trình phát sáng.
- `site.polygon`: ranh khu đất [lon, lat] theo chiều kim đồng hồ. Cách lấy:
  1. Có KML/KMZ → đọc toạ độ.
  2. Có ảnh bản đồ vị trí chính thức → chọn ≥ 4 điểm khớp rõ (mũi đảo, ngã ba sông, nút giao, góc bến) trên ảnh và trên ảnh vệ tinh, tính affine (numpy lstsq), chuyển các đỉnh ranh trắng sang lon/lat. Sai số chỉ tin cậy gần các điểm khớp.
  3. Chỉ có mô tả → vẽ theo các đường bao trên ảnh vệ tinh, hỏi người dùng xác nhận bằng ảnh kiểm tra.
- `site.areaHaOfficial`, `waterSide` (east/west/north/south, phía có sông/biển/hồ — để đặt đường dạo + dãy thấp tầng), `promenade`, `towers` (mỗi nhóm: count, floors, w, d, `nearWater`), `orientation` (perpendicular = trục dài tòa vuông góc trục dải đất), `crossStreetEvery` (m), `gap` (khoảng hở tối thiểu giữa tòa, mặc định 16), `park` (mảng xanh ngoài ranh, tuỳ chọn).

## 4. Ảnh vệ tinh Google Earth Studio

```bash
python <skill>/scripts/make_esp.py public/videos/<slug>/project.json   # → earth/project.esp + tiles.json
```

Trên Chrome (agent thao tác bằng công cụ điều khiển trình duyệt nếu có; agent không có công cụ này thì đọc từng bước cho người dùng tự bấm. Các bước có ★ luôn là người dùng tự làm):

1. Mở https://earth.google.com/studio/ — ★ đăng nhập Google, ★ tích đồng ý điều khoản + Accept (lần đầu).
2. Blank Project → File/Import → chọn `earth/project.esp` (upload file).
3. Render → Advanced: Dimensions **Custom vuông** (4096×4096 hoặc 2048×2048), JPEG, Frames: tất cả; Attribution: giữ chữ "Google Earth" (bắt buộc theo điều khoản).
4. ★ Bấm **Choose folder** chọn thư mục lưu + ★ cho phép Chrome ghi file (bong bóng trên thanh địa chỉ, agent không thấy/bấm được).
5. Start. **Giữ tab Earth Studio ở phía trước** — chuyển tab khác là nó tạm dừng ("Continue rendering").
6. Ảnh ra `footage/<tên>_00.jpeg …`: khung i = ô thứ i trong `tiles`. Đổi tên/resize sang `earth/<id>.jpg` (ô ≤ 4 000 m giữ 4096, còn lại 2048), JPEG q88.

Earth Studio chỉ dùng cho video có ghi nguồn Google Earth; không dùng ảnh tải trực tiếp từ Google Maps.

## 5. Đường + lộ trình

```bash
python <skill>/scripts/fetch_osm.py public/videos/<slug>/project.json
```

Overpass hay quá tải: script tự thử lại; nếu vẫn lỗi, đợi vài phút hoặc thu nhỏ bbox.

## 6. Mặt bằng + scene.json

```bash
python <skill>/scripts/prep_scene.py public/videos/<slug>/project.json
```

Mở `out/<slug>-layout.jpg` (Read ảnh) và soát:
- Viền trắng = ranh, khớp đường/bờ trên ảnh vệ tinh; diện tích lệch < 5%.
- Đủ số tòa từng nhóm, không chồng nhau, không đè đường vàng/cam; dãy thấp tầng (xanh) nằm sát nước.
- Đường dạo (xanh lơ) bám mép nước.
Không đạt → chỉnh `gap`, `crossStreetEvery`, kích thước tòa, `orientation`, hoặc sửa đỉnh ranh; chạy lại.
Bố cục tòa là MÔ PHỎNG theo quy mô; nếu có mặt bằng 1/500, có thể sửa tay `towers` trong scene.json theo đó.

## 7. Giọng đọc

```bash
python scripts/edge_cues.py public/videos/<slug> --voice vi-VN-NamMinhNeural --rate +0%
```

- Nữ: `vi-VN-HoaiMyNeural`. **Chỉ dùng `+0%` hoặc chậm hơn** (`-5%`): tốc độ dương hay bị NoAudioReceived.
- Dịch vụ thỉnh thoảng trả rỗng: script tự thử 12 lần; vẫn lỗi thì chạy lại (đổi nhẹ câu nếu một câu lỗi mãi).
- Ra `voice.wav` + `cues.json` (mốc từng từ thật). Tổng thời lượng in cuối.

## 8. Code video

```bash
mkdir -p src/videos/<slug> && cp <skill>/template/* src/videos/<slug>/
sed -i 's/__SLUG__/<slug>/g' src/videos/<slug>/*
```

- Đăng ký trong `src/Root.tsx`:
  ```tsx
  import { ProjectVideo as <Ten>, cues as <ten>Cues } from "./videos/<slug>/ProjectVideo";
  <Composition id="<Ten>" component={<Ten>} durationInFrames={Math.ceil(<ten>Cues.total * 30)} fps={30} width={1080} height={1920} />
  ```
- Sửa nội dung theo `customize.md` (chữ từng chương, POI, từ khoá mốc, máy quay, màu mặt đứng).
- Soát:
  ```bash
  python scripts/check_cues.py src/videos/<slug> public/videos/<slug>/cues.json   # phải 0 lỗi
  npx tsc --noEmit && npx eslint src/videos/<slug>
  ```

## 9. Soát hình bằng ảnh tĩnh

```bash
GL=angle node scripts/stills.mjs <Ten> out/st-<slug> 1.5,7,15,20,23,27,31,37,43,47,52,55,60,65
```

Chọn mốc: giữa mỗi câu + ngay sau mỗi từ khoá (ảnh tiện ích đổi). Ghép tờ xem 3×2 bằng PIL rồi Read. Soát:
chữ chồng/tràn khung, khung kính trống, ảnh tiện ích còn chữ in sẵn (sửa `crop`/`pos` hoặc cắt file), nhãn bản đồ đè tiêu đề, tháp/mặt đất mất (lỗi WebGL), phụ đề che nội dung.

## 10. Render + hoàn thiện

```bash
npx remotion render <Ten> out/<slug>.mp4 --gl=angle --concurrency=4 --timeout=180000 --crf=20   # chạy nền, ~15–25 phút cho 70 s
npx remotion ffmpeg -y -i out/<slug>.mp4 -af loudnorm=I=-14:TP=-1.5:LRA=11 -c:a aac -b:a 192k -ar 48000 \
  -vf "scale=in_range=full:out_range=tv,format=yuv420p" -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -c:v libx264 -crf 21 -preset medium -movflags +faststart out/<slug>-send.mp4
npx remotion ffmpeg -y -i out/<slug>-send.mp4 -c:a copy -c:v libx264 -crf 30 -vf scale=720:1280 -movflags +faststart out/<slug>-mobile.mp4
node scripts/verify-audio.mjs out/<slug>-send.mp4      # phải: yuv420p bt709, ~-14 LUFS, "Không phát hiện vấn đề"
```

Gửi người dùng `-send.mp4` (bản đầy đủ) + `-mobile.mp4` (< 30 MB, xem được trên điện thoại).
