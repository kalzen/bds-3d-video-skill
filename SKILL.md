---
name: bds-3d-video
description: Dựng VIDEO GIỚI THIỆU DỰ ÁN BẤT ĐỘNG SẢN dạng 9:16 (Reels/TikTok/Shorts) bằng Remotion + three.js — mặt đất là ảnh vệ tinh Google Earth Studio thật, máy quay bay từ trung tâm thành phố về dự án, luồng xe chạy trên đường OSM thật, khối tháp 3D mọc lên đúng ranh khu đất (đường nội khu, hồ bơi, cây xanh, đèn), lớp chữ sang trọng (Cormorant + Montserrat, khung kính viền vàng, chữ vàng óng), liệt kê tiện ích có ảnh, bảng căn hộ + diện tích, giá, 6 điểm mạnh, CTA Zalo, giọng đọc tiếng Việt edge-tts khớp từng từ và phụ đề. Dùng skill này mỗi khi người dùng muốn "làm video dự án bất động sản", "video BĐS 3D", "video giới thiệu dự án/căn hộ/khu đô thị", "video bản đồ vị trí dự án", "flyover Google Earth cho dự án", "video chào bán căn hộ", "làm video như MIK Vũ Yên", kể cả khi chỉ đưa tên dự án hoặc link dự án.
---

# Video dự án bất động sản 3D (Google Earth + Remotion)

Quy trình đã chạy thật với dự án **MIK Vũ Yên (Imperia Royal Island, Hải Phòng)**: video 69 giây, 8 chương, 32 tòa 3D, 8 tiện ích có ảnh.
Skill gồm: câu hỏi đầu vào, kịch bản mẫu, script dữ liệu (Earth Studio, OSM, mặt bằng), template code Remotion, script giọng đọc và kiểm tra.

**Dùng với agent nào:** skill viết theo chuẩn mở [Agent Skills](https://agentskills.io), chạy được với mọi AI agent đọc được `SKILL.md`, đọc/ghi file và chạy lệnh terminal (Claude Code, OpenAI Codex, Gemini CLI, GitHub Copilot, Cursor…). Trong file này, "agent" là AI đang làm theo skill. Tên công cụ cụ thể của từng agent chỉ là ví dụ:
- **Hỏi người dùng:** dùng công cụ hỏi đáp có lựa chọn nếu agent có (ví dụ AskUserQuestion của Claude Code); không có thì hỏi thẳng trong chat, đánh số câu hỏi.
- **Thao tác trình duyệt** (bước Earth Studio): dùng công cụ điều khiển trình duyệt nếu agent có; không có thì đưa người dùng từng bước trong `references/workflow.md` để họ tự bấm, rồi chờ họ báo xong.
- **Xem ảnh** (soát tờ khung hình): agent đọc được ảnh thì tự soát; không đọc được thì gửi tờ ảnh cho người dùng xem và hỏi lỗi.
- `<skill>` trong các lệnh là đường dẫn thư mục skill trên máy (ví dụ `~/.agents/skills/bds-3d-video` hoặc `~/.claude/skills/bds-3d-video`).

## Nguyên tắc bắt buộc

1. **Hỏi đủ thông tin trước khi dựng.** Dùng danh sách trong `references/intake.md`, hỏi gọn từng đợt (tối đa 4 câu/lần, mỗi câu tự đứng được, có sẵn lựa chọn gợi ý). Việc tra được trên mạng (quy mô, tiện ích, ảnh) thì **tự tra trước**, rồi chỉ hỏi người dùng để **xác nhận** hoặc bổ sung chỗ thiếu.
2. **Số liệu phải có nguồn.** Mọi con số trên video (ha, số tòa, số căn, diện tích căn, giá, km) lấy từ trang chủ đầu tư/báo chí/đo trên bản đồ. Giá ưu tiên nguồn chính thức của chủ đầu tư; nguồn môi giới lệch thì báo người dùng chọn. Khoảng cách lấy từ OSRM (lái xe thật), ghi "khoảng".
3. **Bản quyền + nhãn DEMO.** Ảnh phối cảnh, logo, tên thương hiệu của chủ đầu tư là của họ: nếu người dùng KHÔNG phải chủ đầu tư/đơn vị phân phối được phép, video chỉ là bản **demo chào hàng**, gắn nhãn "VIDEO DEMO", **không đăng công khai**. Chân trang ghi nguồn: "Ảnh vệ tinh: Google Earth · Đường: © OpenStreetMap · Khối 3D mô phỏng, không phải thiết kế chi tiết". **Không** ghi tên website/môi giới ở chân trang trừ khi người dùng yêu cầu.
4. **Tài khoản là của người dùng.** Earth Studio cần đăng nhập Google + đồng ý điều khoản: người dùng tự làm. Không nhập mật khẩu, không bấm đồng ý điều khoản, không chọn thư mục trong hộp thoại hệ điều hành thay người dùng — nhờ họ và chờ trả lời "Xong rồi".
5. **Không đăng/gửi** video lên mạng xã hội khi chưa có lệnh rõ ràng của người dùng cho đúng video đó.
6. **Xem trước khi gửi.** Luôn render ảnh tĩnh ở các mốc chương, ghép thành tờ xem nhanh, tự soát lỗi (chữ chồng, ảnh có chữ in sẵn, khung trống, tháp ra ngoài ranh) rồi mới render cả video.

## Quy trình

Đọc `references/workflow.md` cho chi tiết từng bước và lệnh; `references/gotchas.md` cho các lỗi đã gặp.

| # | Bước | Ra | Ai làm |
|---|---|---|---|
| 1 | **Thu thập** — hỏi theo `intake.md`, tự tra web, tải ảnh tiện ích + phối cảnh + bản đồ vị trí | `public/videos/<slug>/ref/`, ghi chú số liệu có nguồn | Agent + người dùng xác nhận |
| 2 | **Kịch bản** — 10–12 câu theo khung 8 chương trong `references/storyboard.md`, 55–75 giây | `script.txt` (`id \| câu`) | Agent, người dùng duyệt |
| 3 | **Cấu hình bản đồ** — `project.json`: gốc toạ độ, bbox, 5–10 ô vệ tinh, POI, ranh khu đất, nhóm tòa | `project.json` | Agent (ranh: xác nhận với người dùng) |
| 4 | **Ảnh vệ tinh** — `make_esp.py` → Earth Studio import + render ô vuông → đổi tên `T0.jpg…` | `earth/*.jpg` | Agent thao tác trình duyệt (hoặc hướng dẫn người dùng bấm); người dùng đăng nhập, đồng ý điều khoản, chọn thư mục |
| 5 | **Đường + lộ trình** — `fetch_osm.py` (Overpass + OSRM) | `osm/roads.json`, `osm/route-*.json` | Agent |
| 6 | **Mặt bằng 3D** — `prep_scene.py`, soát `out/<slug>-layout.jpg` (diện tích lệch < 5%, đủ tòa) | `scene.json` | Agent |
| 7 | **Giọng đọc** — `edge_cues.py` (edge-tts, mốc từng từ) | `voice.wav`, `cues.json` | Agent |
| 8 | **Code video** — copy `template/`, sửa theo `references/customize.md`, `check_cues.py` = 0 lỗi, tsc + eslint sạch | `src/videos/<slug>/` | Agent |
| 9 | **Soát hình** — `stills.mjs` ở mỗi chương, ghép tờ xem, sửa | `out/st-<slug>/` | Agent |
| 10 | **Render + hoàn thiện** — render `--gl=angle`, loudnorm −14 LUFS, yuv420p bt709, `verify-audio.mjs`, bản nhẹ 720p cho điện thoại | `out/<slug>-send.mp4` | Agent |

## Yêu cầu chất lượng (người dùng đã chốt)

- **Bản đồ:** ảnh vệ tinh Google Earth thật, đường xá/khu đất khớp Google Maps; mô hình 3D phủ **đúng và đủ diện tích ranh**; đường nội khu theo bản đồ vị trí chính thức nếu có.
- **3D chi tiết:** không đổ bóng; mặt đứng có kính phản chiếu, khung cửa, rèm, đèn căn hộ ngẫu nhiên, gờ tầng, ban công + lan can kính, cột góc có LED vàng, vương miện, đèn hàng không nhấp nháy, cây trên mái; nội khu có cỏ, lối dạo cong có đèn, hồ bơi, đài phun nước, đường có vạch, cây đường, cọ ven sông, đèn đường. Tháp mọc dần lần lượt.
- **Chữ:** font tiếng Việt đẹp (Cormorant Garamond serif + Montserrat in hoa giãn), số lining; MỌI khối chữ có **nền kính tối + viền vàng tự vẽ + animation** (mở khung, từng từ trồi lên, chữ in hoa co giãn, số đếm, vệt sáng quét chữ vàng). Phụ đề từng từ ở dưới.
- **Nội dung bán hàng:** phải **liệt kê tiện ích** (checklist tích vàng đúng lúc đọc + thẻ ảnh lớn đổi theo từng tiện ích), bảng **loại căn + diện tích**, **giá tham khảo**, **6 điểm mạnh** ("Vì sao nên chọn"), CTA "Nhắn Zalo". Một câu chuyện liền mạch 55–75 giây.
- **Giọng:** edge-tts `vi-VN-NamMinhNeural` (hoặc HoaiMy) chạy trên máy, tốc độ `+0%`.
- Ảnh tiện ích có chữ in sẵn → cắt/zoom bỏ chữ (thuộc tính `crop`/`pos` của thẻ ảnh hoặc cắt file bằng PIL).

## Bộ công cụ

| File | Việc |
|---|---|
| `references/intake.md` | Danh sách thông tin cần có + câu hỏi mẫu |
| `references/storyboard.md` | Khung 8 chương, câu mẫu, cách đặt mốc máy quay |
| `references/workflow.md` | Lệnh chi tiết từng bước, Earth Studio từng bước |
| `references/customize.md` | Chỗ cần sửa trong template cho dự án mới |
| `references/gotchas.md` | Lỗi đã gặp và cách sửa |
| `scripts/project.example.json` | Cấu hình mẫu (dữ liệu thật MIK Vũ Yên) |
| `scripts/make_esp.py` | Sinh dự án Earth Studio (.esp) chụp ô vệ tinh nhìn thẳng xuống |
| `scripts/fetch_osm.py` | Tải đường chính (Overpass) + lộ trình lái xe (OSRM) |
| `scripts/prep_scene.py` | Dựng `scene.json`: ô ảnh, đường, lộ trình, POI, ranh, đường nội khu, tòa, hồ bơi + ảnh kiểm tra |
| `scripts/edge_cues.py` | Giọng edge-tts + mốc từng từ → `voice.wav` + `cues.json` |
| `scripts/check_cues.py` | Soát mọi `A("câu","từ")` trong code có thật trong lời đọc |
| `scripts/stills.mjs` | Render ảnh tĩnh nhiều mốc (`GL=angle`) |
| `scripts/verify-audio.mjs` | Kiểm tra video: pix_fmt, LUFS, đỉnh, mốc giọng |
| `template/*.tsx, scene.ts, kit-lite.ts` | Code video mẫu (World3D, SitePlan, Overlay, scene, ProjectVideo) |
| `assets/earth-template.esp` | Dự án Earth Studio gốc (camera nhìn thẳng xuống) |
| `assets/audio-timeline.tsx` | `<Sfx>` cho whoosh/pop (copy vào `src/`) |

Cần: Remotion 4 + `@remotion/three @react-three/fiber three @remotion/google-fonts @remotion/media`; Python 3 + `pip install edge-tts shapely numpy pillow`; Chrome có Google đăng nhập (cho Earth Studio).

## Khi xong

Gửi người dùng file video (bản > 30 MB chỉ xem được trong app desktop → gửi kèm bản 720p nhẹ), kèm: thời lượng, danh sách chương, nguồn số liệu, những gì còn là giả định (ví dụ bố cục tòa mô phỏng), và nhắc video là DEMO nếu dùng tài sản của chủ đầu tư.
