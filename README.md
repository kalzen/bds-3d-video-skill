# Skill AI làm video dự án bất động sản 3D

> **Mỗi ngày 1 Skill AI — Day 1.** Skill theo chuẩn mở [Agent Skills](https://agentskills.io), dùng được với Claude Code, OpenAI Codex, Gemini CLI, GitHub Copilot, Cursor và các AI agent khác. Bạn đưa tên dự án, AI dựng một video dọc 9:16 dài 60–70 giây. Máy quay bay từ trung tâm thành phố về dự án trên ảnh vệ tinh Google Earth thật, các tòa nhà 3D mọc lên đúng ranh khu đất. Video có danh sách tiện ích kèm ảnh, bảng loại căn và diện tích, giá, 6 điểm mạnh, giọng đọc và phụ đề tiếng Việt.

![Khung hình video mẫu MIK Vũ Yên](preview.jpg)

## Dùng để làm gì

- Video giới thiệu dự án căn hộ, khu đô thị
- Video đất nền, phân lô: vị trí, đường xá, khoảng cách tới trường, chợ, bệnh viện
- Video khu nghỉ dưỡng, biệt thự, shophouse
- Video khu công nghiệp, nhà xưởng cho thuê
- Video vị trí showroom, cửa hàng, trường học mới mở

## Video tạo ra có gì

- **Bản đồ thật:** ảnh vệ tinh Google Earth Studio ghép nhiều lớp độ nét. Luồng xe phát sáng chạy trên đường thật lấy từ OpenStreetMap. Lộ trình phát sáng tới các điểm lớn, ghi số km lái xe thật tính bằng OSRM.
- **Khối 3D phủ đúng ranh đất:**
  - Tòa tháp có kính phản chiếu, ban công, đèn căn hộ, cột góc LED, đèn hàng không và cây trên mái.
  - Nội khu có đường, hồ bơi, quảng trường, cây xanh, đèn đường và đường dạo ven sông.
- **Chữ sang trọng có chuyển động:** font Cormorant Garamond và Montserrat (có dấu tiếng Việt), khung kính viền vàng tự vẽ, chữ hiện từng từ, số đếm lên, phụ đề chạy theo từng từ.
- **8 chương bán hàng:**
  1. Vị trí
  2. Quy mô
  3. Sống xanh
  4. Cảnh quan
  5. Tiện ích: danh sách tích vàng kèm ảnh đổi theo lời đọc
  6. Kết nối
  7. Sản phẩm: loại căn, diện tích, giá
  8. Vì sao nên chọn

  Cuối video là nút "Nhắn Zalo".
- **Giọng đọc tiếng Việt** tạo ngay trên máy bằng edge-tts, khớp từng từ với chữ trên màn hình.

## Cài đặt

Skill viết theo chuẩn mở [Agent Skills](https://agentskills.io) nên không gắn với một AI nào. Cần có:
- Một AI agent đọc được skill dạng `SKILL.md` và chạy được lệnh terminal: Claude Code, OpenAI Codex, Gemini CLI, GitHub Copilot (agent mode), Cursor…
- Node.js 18 trở lên
- Python 3.10 trở lên
- Một tài khoản Google (để dùng Google Earth Studio, miễn phí)

Tải skill vào thư mục skill mà agent của bạn đọc:

| Agent | Thư mục cá nhân (dùng cho mọi dự án) |
|---|---|
| OpenAI Codex, Gemini CLI, GitHub Copilot | `~/.agents/skills/bds-3d-video` |
| Claude Code | `~/.claude/skills/bds-3d-video` |
| Agent khác hỗ trợ Agent Skills | thư mục skills theo hướng dẫn của agent đó |

```bash
# macOS / Linux, dùng chung cho Codex, Gemini CLI, Copilot
git clone https://github.com/kalzen/bds-3d-video-skill ~/.agents/skills/bds-3d-video

# Claude Code
git clone https://github.com/kalzen/bds-3d-video-skill ~/.claude/skills/bds-3d-video

# Windows (PowerShell): thay ~ bằng $env:USERPROFILE, ví dụ
git clone https://github.com/kalzen/bds-3d-video-skill "$env:USERPROFILE\.agents\skills\bds-3d-video"

pip install edge-tts shapely numpy pillow
```

Muốn skill chỉ dùng trong một dự án: clone vào `.agents/skills/bds-3d-video` (hoặc `.claude/skills/bds-3d-video` với Claude Code) ngay trong thư mục dự án.

**Agent chưa hỗ trợ skill?** Clone về bất kỳ đâu, rồi nhắn agent: `Đọc file <đường dẫn>/bds-3d-video/SKILL.md và làm theo để làm video dự án <tên dự án>`. Agent nào đọc được file và chạy được lệnh là làm theo được.

Video được dựng trong một dự án [Remotion](https://www.remotion.dev). Nếu chưa có dự án, cứ nhờ agent tạo, skill có sẵn hướng dẫn ở `references/workflow.md` bước 0.

## Cách dùng

Mở agent (Claude Code, Codex, Gemini CLI…) trong thư mục dự án Remotion rồi nhắn:

```
Làm video giới thiệu dự án <tên dự án>, link: <link trang dự án>
```

Agent sẽ:
1. Hỏi những thông tin chỉ bạn biết: mục đích, đối tượng người mua, lời kêu gọi cuối video, giá muốn hiện, ranh khu đất, độ dài video, giọng đọc.
2. Tự tra quy mô, tiện ích, loại căn, ảnh, khoảng cách, rồi đưa bảng có nguồn để bạn xác nhận một lần.
3. Viết kịch bản để bạn duyệt.
4. Chuẩn bị dự án Google Earth Studio. Bạn tự đăng nhập Google, đồng ý điều khoản và chọn thư mục lưu ảnh. Agent điều khiển được trình duyệt thì tự bấm các bước còn lại; không thì hướng dẫn bạn bấm từng bước.
5. Tải đường và lộ trình, dựng mặt bằng 3D, tạo giọng đọc, dựng video.
6. Render ảnh tĩnh ở từng chương để soát lỗi, sau đó mới render cả video kèm bản nhẹ 720p cho điện thoại.

## Cấu trúc

| Đường dẫn | Nội dung |
|---|---|
| `SKILL.md` | Hướng dẫn chính agent đọc |
| `references/intake.md` | Thông tin cần hỏi người dùng và thông tin AI tự tra |
| `references/storyboard.md` | Khung kịch bản 8 chương, câu mẫu |
| `references/workflow.md` | Lệnh chi tiết từng bước, cách dùng Earth Studio |
| `references/customize.md` | Chỗ cần sửa trong mẫu code cho dự án mới |
| `references/gotchas.md` | Các lỗi đã gặp và cách sửa |
| `scripts/` | Tạo dự án Earth Studio, tải OSM/OSRM, dựng mặt bằng, giọng đọc, soát từ khóa, render ảnh tĩnh, kiểm tra âm thanh |
| `template/` | Mẫu code video Remotion + three.js |
| `assets/` | Dự án Earth Studio gốc, thành phần hiệu ứng âm thanh |

## Lưu ý

- **Khối 3D là mô phỏng theo quy mô:** đúng ranh đất, đúng số tòa và số tầng, nhưng không phải thiết kế kiến trúc chi tiết. Video có dòng ghi chú này.
- **Ghi nguồn bắt buộc:**
  - Ảnh vệ tinh phải giữ chữ "Google Earth" trên hình ([quy định của Earth Studio](https://earth.google.com/studio/docs/attribution/)).
  - Dữ liệu đường phải ghi "© OpenStreetMap" ([ODbL](https://www.openstreetmap.org/copyright)).
- **Ảnh phối cảnh, logo, ảnh tiện ích** thuộc chủ đầu tư hoặc đơn vị chụp. Chỉ dùng khi bạn được phép, và luôn ghi nguồn.
- **Giá** ghi "giá tham khảo", ưu tiên nguồn chính thức của chủ đầu tư. Không hứa lợi nhuận.
- Video mẫu trong ảnh trên là dự án MIK Vũ Yên (Imperia Royal Island, Hải Phòng), số liệu lấy từ thông tin công bố. `scripts/project.example.json` là cấu hình thật của dự án này.

## Series "Mỗi ngày 1 Skill AI"

Mỗi ngày một skill giúp cá nhân và doanh nghiệp đưa AI vào công việc thật. Bài hướng dẫn và các tập tiếp theo đăng tại [magentic.vn](https://magentic.vn/kien-thuc). Bạn cần AI làm giúp việc gì thì mở [Issue](https://github.com/kalzen/bds-3d-video-skill/issues) để gợi ý chủ đề.

## Giấy phép

[MIT](LICENSE). Bạn được tự do dùng, sửa và dùng cho mục đích thương mại, chỉ cần giữ dòng bản quyền.
