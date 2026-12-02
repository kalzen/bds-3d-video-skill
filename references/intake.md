# Thông tin cần có để làm 1 video dự án hoàn chỉnh

Thứ tự làm: (1) hỏi những thứ chỉ người dùng biết, (2) tự tra web phần còn lại, (3) trình bảng tổng hợp có nguồn để người dùng xác nhận/sửa **một lần**.

## A. Bắt buộc hỏi người dùng (không tự đoán)

| # | Thông tin | Vì sao cần | Câu hỏi mẫu (AskUserQuestion) |
|---|---|---|---|
| A1 | **Tên dự án + link** (trang chủ đầu tư hoặc trang dự án) | Nguồn số liệu chính | "Dự án nào? Gửi tên + link trang chính thức (nếu có)." |
| A2 | **Vai trò người dùng & mục đích** | Quyết định nhãn DEMO, có được dùng phối cảnh/logo, có đăng công khai | Lựa chọn: "Demo chào hàng cho chủ đầu tư/đại lý (không đăng)" / "Đơn vị phân phối được phép, sẽ đăng" / "Chủ đầu tư" |
| A3 | **Đối tượng người mua** | Giọng văn, điểm mạnh nhấn mạnh | "Ở thật / Đầu tư cho thuê / Nghỉ dưỡng / Cả hai" |
| A4 | **CTA + liên hệ** | Câu kết, nút cuối | "Kêu gọi gì? Nhắn Zalo / Gọi hotline / Đăng ký nhận bảng giá — kèm số/tên hiển thị (nếu có)" |
| A5 | **Giá muốn hiện** | Giá dễ sai, nhạy cảm | "Hiện giá không? Dùng mức nào: giá chủ đầu tư công bố / giá bạn đưa / không hiện giá" |
| A6 | **Ranh khu đất** | 3D phải phủ đúng diện tích | "Có bản đồ vị trí/mặt bằng tổng thể có khoanh ranh không? (ảnh, PDF, KML, hoặc chỉ cần nói ranh nằm giữa các đường nào)" |
| A7 | **Độ dài + giọng** | Nhịp kịch bản | "Dài ~45s / ~60s / ~75s; giọng nam (NamMinh) / nữ (HoaiMy)" |
| A8 | **Logo/màu thương hiệu** (tuỳ chọn) | Màu nhấn | "Giữ tông vàng sang trọng mặc định, hay theo màu thương hiệu (gửi mã màu/logo)?" |

Ghi chú: không bao giờ hỏi mật khẩu/token. Earth Studio cần người dùng tự đăng nhập Google và tự bấm đồng ý điều khoản.

## B. Tự tra trước, rồi nhờ xác nhận

| # | Thông tin | Nguồn gợi ý | Dùng ở đâu |
|---|---|---|---|
| B1 | Toạ độ tâm dự án, điểm mốc trung tâm thành phố (nhà hát, quảng trường, chợ lớn…) | Google Maps / OSM Nominatim | Cảnh mở đầu, km tới dự án |
| B2 | Quy mô: diện tích (ha), số tòa × số tầng (cao tầng/thấp tầng), số căn | Trang chủ đầu tư, Cafeland, Batdongsan, báo | Chương 02, mô hình 3D |
| B3 | Mật độ xây dựng, diện tích cây xanh/công viên | Như trên | Chương 03 |
| B4 | Tiện ích nội khu (hồ bơi, gym, sân chơi, BBQ, clubhouse, trường, shophouse…) | Trang dự án, mặt bằng | Chương 03 |
| B5 | Tiện ích ngoại khu + khoảng cách (công viên chủ đề, TTTM, trường, bệnh viện, sân golf, bến du thuyền, sân bay, ga…) | Bản đồ vị trí chính thức + OSRM | Chương 05–06, nhãn bản đồ |
| B6 | Điểm đặc biệt về vị trí (ven sông/biển/hồ, đầu tiên trên đảo, cạnh trục đường lớn) | Bản đồ + báo | Chương 04, 08 |
| B7 | Loại căn + diện tích (studio, 1PN, 2PN, 3PN, duplex, penthouse…) | Trang dự án, mặt bằng tầng điển hình | Chương 07 |
| B8 | Giá tham khảo + nguồn | Ưu tiên chủ đầu tư; nếu nguồn lệch nhau, báo người dùng chọn | Chương 07 |
| B9 | Chủ đầu tư/nhà phát triển, pháp lý, tiến độ, bàn giao | Báo, trang chủ đầu tư | Chương 08 |
| B10 | Ảnh: phối cảnh tổng, mặt đứng tòa (màu sắc vật liệu), mặt bằng tổng thể, bản đồ vị trí, ảnh từng tiện ích | Trang dự án (tải về `ref/dl/`, ảnh tiện ích `ref/dl/am/`) | Thẻ ảnh, màu mặt đứng 3D, bố cục đường |

Bảng trình người dùng xác nhận (mẫu):

```
Dự án: Imperia Royal Island (MIK Vũ Yên) — nguồn: mikhomes.com.vn, cafeland.vn
Quy mô: 47,3 ha · 26 tòa 30 tầng + 6 tòa 8 tầng · ~15.000 căn
Cây xanh: 19,6 ha · Tiện ích nội khu: hồ bơi, gym, sân chơi trẻ em
Ngoại khu: VinWonders 3,8 km · Vincom 5 km · sân bay Cát Bi 18 km (OSRM)
Căn: Studio 30–33 m² … Penthouse 150–170 m² · Giá từ 3 tỷ (chủ đầu tư)
→ Đúng chưa? Sửa/bổ sung gì?
```

## C. Thông tin kỹ thuật Claude tự quyết (không hỏi)

- Gốc toạ độ, bbox, danh sách ô vệ tinh và độ cao (xem `workflow.md` bước 3).
- Kích thước khối tòa: tháp căn hộ điển hình 60–70 × 20–24 m (dạng tấm), 40 × 40 m (dạng điểm); thấp tầng 50 × 18 m; 3,25 m/tầng.
- Hướng tòa: theo phối cảnh chính thức (tấm vuông góc hay song song bờ/đường chính).
- Bảng màu mặt đứng: lấy theo ảnh phối cảnh (VD: MIK = đất nung #c87c5d + kem #ece4d6).
