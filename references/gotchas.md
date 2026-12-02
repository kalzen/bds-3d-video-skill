# Lỗi đã gặp và cách sửa

| Hiện tượng | Nguyên nhân | Cách sửa (đã có trong template) |
|---|---|---|
| Render ra mặt đất đen/thiếu ảnh vệ tinh | ThreeCanvas của Remotion chỉ vẽ lại khi đổi khung; texture tải xong sau lần vẽ | Sau khi texture tải: `gl.render(scene, camera)` + `invalidate()`, rồi `continueRender` ở requestAnimationFrame kế tiếp |
| Tháp bị mặt đất che | Mặt đất trong suốt tắt depthTest | Mặt đất/dải đường: `depthTest: true, depthWrite: false`, renderOrder hợp lý |
| Lỗi WebGL / render trắng | Chrome headless thiếu GPU | Luôn `--gl=angle` (render) và `GL=angle` (stills); `--timeout=180000` |
| Số kiểu "old-style" lên xuống trong Cormorant | Font mặc định số kiểu cổ | `fontVariantNumeric: "lining-nums"`, `fontFeatureSettings: '"lnum" 1'` |
| Các dòng số chồng nhau | Độ rộng số thay đổi | Cột số rộng cố định, canh phải; số dài (15.000) cỡ nhỏ hơn |
| Nhãn bản đồ đè khung tiêu đề | Chân nhãn quá dài khi điểm ở cao trên màn | Kẹp chiều cao chân: `min(stem, sy − 170)` |
| Dấu "~" hiện như dấu trừ | Font | Viết "khoảng" thay "~" trên chữ lớn |
| Khung giá trống trước khi đọc tới giá | Khung hiện cùng lúc với bảng căn | Tách khung giá, hiện từ `A("b1","gia") − 0.35` |
| Chân trang xuống 3 dòng | Quá dài | Rút gọn, ≤ 2 dòng |
| Video bị yuvj420p (màu lệch trên điện thoại) | Remotion xuất full range | Mã hoá lại `scale=in_range=full:out_range=tv,format=yuv420p` + gắn bt709 |
| edge-tts `NoAudioReceived` | Tốc độ dương (+4%, +5%) / lỗi ngẫu nhiên | Dùng `+0%` hoặc chậm hơn; thử lại tới 12 lần; câu lỗi mãi thì sửa nhẹ câu |
| Chữ/ảnh hiện sai thời điểm, không báo lỗi | `cueAt` không thấy từ → trả về đầu câu | Chạy `check_cues.py`; chọn từ khoá xuất hiện lần đầu đúng chỗ (vd "hồ" nhưng "phòng" cũng chứa "ho" — chỉ an toàn vì "hồ" đứng trước) |
| Earth Studio không xuất ảnh | Chưa chọn thư mục / Chrome chưa cho ghi file | Nhờ người dùng Choose folder + cho phép ở bong bóng thanh địa chỉ |
| Earth Studio dừng giữa chừng | Tab bị đẩy xuống nền | Giữ tab Earth Studio phía trước; nhờ người dùng bấm Continue rendering |
| Ảnh tiện ích có chữ quảng cáo in sẵn trùng tiêu đề của mình | Ảnh lấy từ trang dự án | `crop` (phóng) + `pos` (neo) của thẻ, hoặc cắt file bằng PIL; kiểm tra lại bằng ảnh tĩnh |
| Ranh lệch khi khớp từ bản đồ vị trí | Affine chỉ chuẩn gần các điểm khớp | Chọn điểm khớp bao quanh khu đất; không dùng ảnh bản đồ vị trí để định vị tiện ích ở xa — dùng toạ độ Google Maps/OSM |
| Giá khác nhau giữa các nguồn | Môi giới đăng giá riêng | Ưu tiên nguồn chủ đầu tư, ghi "giá tham khảo", báo người dùng |
| Ảnh raw lớn trong `public/` làm bundle chậm | Remotion copy cả `public/` | Ảnh gốc lớn để ngoài `public/`, chỉ giữ bản đã resize |
| File > 30 MB không xem được trên điện thoại khi gửi | Giới hạn tải lên | Gửi kèm bản 720p CRF 30 (~14 MB cho 70 s) |
| `prep_scene.py` không đủ chỗ đặt tòa | `gap`/đường ngang quá dày hoặc tòa quá to | Giảm `gap` (≥ 12), tăng `crossStreetEvery`, kiểm tra w/d |
| Template lỗi `reading 'x'` | Thiếu POI hoặc hồ bơi trong scene.json | Đủ các khoá POI template dùng; `KEYS` đã có dự phòng khi ít hồ bơi |
