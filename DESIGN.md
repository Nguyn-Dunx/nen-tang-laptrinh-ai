---
name: EduSky
description: Trang chủ và khu học lập trình bằng tiếng Việt của EduSky.
colors:
  sky-action: "#1850d6"
  sky-ink: "#102451"
  sky-pale: "#eaf3ff"
  sky: "#c3ebff"
  surface: "#ffffff"
  muted: "#526279"
  line: "#dce4ed"
  navy-deep: "#0b2036"
typography:
  display:
    fontFamily: "Be Vietnam Pro, sans-serif"
    fontSize: "clamp(3.3rem, 4.83vw, 5.9rem)"
    fontWeight: 800
    lineHeight: 1.13
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Be Vietnam Pro, sans-serif"
    fontSize: "clamp(1.7rem, 2.2vw, 2.6rem)"
    fontWeight: 800
    lineHeight: 1.28
    letterSpacing: "-0.035em"
  title:
    fontFamily: "Be Vietnam Pro, sans-serif"
    fontSize: "1.2rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.03em"
  body:
    fontFamily: "Be Vietnam Pro, sans-serif"
    fontSize: "0.88rem"
    fontWeight: 400
    lineHeight: 1.65
  label:
    fontFamily: "Be Vietnam Pro, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 600
    lineHeight: 1.65
  code:
    fontFamily: "JetBrains Mono, monospace"
    fontSize: "clamp(0.75rem, 1.01vw, 0.9375rem)"
    fontWeight: 400
    lineHeight: 2.6
rounded:
  field: "8px"
  control: "9px"
  action: "10px"
  book: "14px"
  panel: "16px"
  circle: "50%"
spacing:
  icon: "10px"
  actions: "14px"
  tabs: "16px"
  inset: "1.1rem"
  section: "4.5rem"
components:
  button-primary:
    backgroundColor: "{colors.sky-action}"
    textColor: "{colors.surface}"
    typography: "{typography.label}"
    rounded: "{rounded.action}"
    padding: "0.83rem 1.32rem"
  button-secondary:
    backgroundColor: "#ffffffea"
    textColor: "{colors.sky-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.action}"
    padding: "0.83rem 1.32rem"
  button-study:
    backgroundColor: "{colors.sky-action}"
    textColor: "{colors.surface}"
    rounded: "{rounded.control}"
    padding: "11px 18px"
  pager:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.sky-ink}"
    rounded: "{rounded.circle}"
    size: "2.4rem"
  navigation:
    backgroundColor: "{colors.surface}"
    textColor: "#263653"
  topic:
    textColor: "{colors.muted}"
    padding: "7px 0"
  topic-selected:
    textColor: "{colors.sky-ink}"
  search:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.sky-ink}"
    rounded: "{rounded.field}"
    padding: "0 14px"
  book:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.sky-ink}"
    rounded: "{rounded.book}"
  lab:
    backgroundColor: "{colors.navy-deep}"
    textColor: "{colors.surface}"
    rounded: "{rounded.panel}"
---

# Design System: EduSky

## Overview

**Creative North Star: "Lớp học trên đồi"**

Một chú mèo cam ngồi trước máy tính giữa đồng cỏ. Nét vẽ pixel của khung cảnh ấy xuất hiện lại trên đám mây EduSky và bìa từng khóa học. Người học có thể nhận ra cùng một môn ở trang chủ, thư viện và lộ trình qua hình bìa.

Khi người học chuyển sang đọc bài hoặc thử mã, chữ và thao tác chiếm phần lớn diện tích. Phạm vi tài liệu chỉ gồm trang chủ và khu học viên.

**Key Characteristics:**

- Bìa minh họa theo môn, dùng lại ở nhiều kích thước.
- Chữ xanh mực trên nền sáng, xanh lam đậm cho thao tác.
- Mã và kết quả đặt gần nhau để thấy ngay tác động của mỗi lần sửa.

## Colors

### Primary

Xanh lam đậm (`sky-action`) nhấn phần “Sky” trong tên, dòng thứ hai của tiêu đề mở đầu, liên kết, nút chính và mục đang chọn.

### Secondary

Xanh trời (`sky`) nối vùng chữ với tranh. Xanh sương (`sky-pale`) làm nền cho khóa học được giới thiệu trong thư viện và Góc học tập. Xanh đêm (`navy-deep`) bao quanh vùng thử mã.

### Neutral

Xanh mực (`sky-ink`) dành cho tiêu đề và tên khóa học. Xám xanh (`muted`) dành cho mô tả. Nền trắng (`surface`) và đường phân cách nhạt (`line`) tách các hàng nội dung.

**The Active Link Rule.** Mục điều hướng và bộ lọc đang chọn có thêm gạch chân xanh để người học nhận biết ngay cả khi khó phân biệt màu chữ.

## Typography

Be Vietnam Pro hiển thị cả chữ Việt và chữ Latin. Tiêu đề trang và tiêu đề mục dùng nét rất đậm (800), tên khóa học nhẹ hơn (700), nhãn nút nổi bật trên nền màu (600), mô tả dùng nét thường (400). Đoạn mở đầu có chiều dài tối đa 27em trên màn hình lớn.

**The Code Rule.** Dùng JetBrains Mono cho mã và số thứ tự trong lộ trình. Giữ hướng dẫn và nhãn tiếng Việt bằng Be Vietnam Pro.

## Layout

Khung chung căn giữa theo `--sky-width` trong `frontend/src/app/sky.css`. Ở các ngưỡng 1200, 900 và 680px trở xuống, lề mỗi bên lần lượt là 2.5rem, 1.5rem và 1.125rem.

- Trang chủ đặt chữ trên vùng trời trống bên trái. Từ 780px trở xuống, chữ căn giữa phía trên tranh, giữ mèo và máy tính trong khung hình.
- Kệ nổi bật có tối đa bốn khóa. Kệ chuyển sang hai cột ở 1000px và một cột ở 510px. Nếu chỉ có một khóa, thẻ nằm ngang đến khi màn hình thu còn 620px.
- Thư viện có bốn cột từ 1280px, ba cột ở khoảng giữa, hai cột từ 920px trở xuống và một cột từ 650px trở xuống.
- Phần thực hành, lộ trình và câu hỏi dùng hai cột (0.85fr và 1.15fr), xếp dọc từ 1000px trở xuống. Ở 620px trở xuống, kết quả nằm dưới mã CSS.

## Elevation & Depth

Viền mảnh và nền sáng tách các thẻ khỏi trang. Tranh tạo chiều sâu bằng những dãy đồi xa dần. Khi rê chuột, viền thẻ đậm lên và tên khóa chuyển xanh.

**Chuyển động ở trang chủ** · Dùng chung hệ tọa độ của tranh đồng cỏ cho mèo, máy tính và lớp pixel 720 × 257. [SkyEffects](frontend/src/features/landing/sky-effects.tsx) vẽ khinh khí cầu, bướm, lá, trăng và đom đóm bằng Canvas. Nhấn bầu trời hoặc mặt trăng để chuyển ngày đêm. Nhấn mèo hoặc màn hình để xem minh họa phép lặp chuỗi Python. Không chạy mã của người dùng trong tranh.

**The Reduced Motion Rule.** Khi người học chọn giảm chuyển động, giữ thẻ đứng yên và cập nhật hình robot ngay khi giá trị thay đổi. Ở đầu trang, dùng một khung hình tĩnh cho từng thao tác. Với chuyển động thông thường, dừng vẽ khi tranh khuất hoặc tab bị ẩn. Giới hạn tốc độ vẽ ở khoảng 30 khung hình mỗi giây.

## Shapes

Góc bo tăng dần từ ô tìm kiếm đến nút, thẻ khóa học và khung mã. Nút chuyển trang và mẫu màu có dạng tròn. Giữ cạnh bậc thang của biểu tượng mây trong `frontend/src/components/sky-mark.tsx`.

## Components

- **Điều hướng.** Mục hiện tại có `aria-current="page"` và gạch chân 3px trên máy tính. Ở 1040px trở xuống, nút mở trình đơn thay dãy liên kết.
- **Nút.** Nút chính dùng chữ trắng trên nền xanh, đậm thêm khi rê chuột. Nút thử mã có nền trắng hơi trong và viền chuyển xanh. Cả hai có chiều cao tối thiểu 44px trên điện thoại.
- **Tìm và lọc.** Ô tìm kiếm có viền bao cả biểu tượng khi nhận focus. Bộ lọc đang chọn có `aria-pressed="true"` và gạch chân 2px.
- **Thẻ khóa học.** Cả thẻ là một liên kết. Bìa 2∶1 nằm sát mép. Tên và mô tả cùng lề. Hàng cuối hiện số bài khi có dữ liệu, trước đó dùng “Xem mục lục”.
- **Bài thử CSS.** Ô sửa giá trị nằm ngay trong dòng mã, có nét đứt bên dưới và viền xanh ngọc khi nhận focus. Robot phản hồi khi đổi màu, độ bo hoặc góc xoay. Dòng trạng thái cho biết tiến độ hoặc cách sửa mã màu.

### Nguồn minh họa

Các ảnh gốc được tạo bằng OpenAI ImageGen cho EduSky.

| Tệp | Nội dung | ID tạo ảnh |
| --- | --- | --- |
| `frontend/public/sky/meadow.png` | Toàn cảnh đồng cỏ, mèo và máy tính | `2833da75-669f-467b-8e0c-6e81650f4999` |
| `frontend/public/sky/subjects.png` | Bảng bìa 3 cột × 4 hàng, mỗi ô 512 × 256px | `73a4b265-ce46-4c13-a825-5c5118f0a20b` |
| `frontend/public/sky/trail.png` | Phong cảnh phía dưới sơ đồ lộ trình | `a801bb05-56a6-4a59-820d-169093beb204` |

## Do's and Don'ts

### Do:

- **Do** Dùng lại CourseArt trong `frontend/src/features/courses/course-art.tsx` để cùng một môn luôn có cùng bìa.
- **Do** Giữ nhãn tiếng Việt cho nút chỉ có biểu tượng và viền focus khi dùng bàn phím.

### Don't:

- **Don't** Đặt chữ lên phần tranh có máy tính và mèo.
- **Don't** Ghi cứng số bài hoặc tiến độ vào ảnh minh họa.
