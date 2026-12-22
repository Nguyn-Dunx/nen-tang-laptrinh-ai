# Đặc tả cải thiện UX – Người 2

- **Mục đích** Mỗi mã việc trong [kế hoạch UX Người 2](../UX_PLAN_NGUOI_2.md) có một file đặc tả riêng, đủ để code, review và nghiệm thu.
- **Đối tượng đọc** Người 2, reviewer (Người 1), QA.
- **Cập nhật lần cuối** 2026-12-20
- **Owner** Người 2

Nguồn gốc: [UX_PLAN_NGUOI_2.md](../UX_PLAN_NGUOI_2.md) và [UX_IMPROVEMENT_GUIDE.md](../UX_IMPROVEMENT_GUIDE.md). Khi spec và kế hoạch lệch nhau, sửa kế hoạch hoặc spec trong cùng PR, không để hai bản mâu thuẫn.

## Danh sách đặc tả

| Mã | File | Đợt / ưu tiên | Bị chặn bởi |
| --- | --- | --- | --- |
| B0 | [B00-kiem-tra-chuc-nang-da-co.md](B00-kiem-tra-chuc-nang-da-co.md) | Song song mọi đợt | — |
| B1 | [B01-dat-lai-vi-du-try-it.md](B01-dat-lai-vi-du-try-it.md) | Đợt 1 – P0 | — |
| B2 | [B02-giai-thich-verdict.md](B02-giai-thich-verdict.md) | Đợt 1 – P0 | — |
| B3 | [B03-chay-thu-nhanh-python.md](B03-chay-thu-nhanh-python.md) | Đợt 1 – P0 | Chốt thiết kế worker (mục 4 của spec) |
| B4 | [B04-han-muc-nop-bai.md](B04-han-muc-nop-bai.md) | Đợt 2 – P1 | Q2 |
| B5 | [B05-diff-noi-dung-khi-duyet.md](B05-diff-noi-dung-khi-duyet.md) | Đợt 2 – P1 | — |
| B6 | [B06-pham-vi-luu-nhap-code.md](B06-pham-vi-luu-nhap-code.md) | Đợt 2 – P1 | Q1 |
| B7 | [B07-cta-hoc-thu-2-phut.md](B07-cta-hoc-thu-2-phut.md) | Đợt 3 – thử nhanh | — |
| B8 | [B08-meo-code-trong-ngay.md](B08-meo-code-trong-ngay.md) | Đợt 3 – thử nhanh | — |
| B9 | [B09-goc-project-mau.md](B09-goc-project-mau.md) | Đợt 3 – thử nhanh | — |
| B10 | [B10-thu-thach-tuan.md](B10-thu-thach-tuan.md) | Đợt 3 – P1 | Q5 |
| B11 | [B11-email-nhac-hoc-tong-ket-tuan.md](B11-email-nhac-hoc-tong-ket-tuan.md) | Đợt 3 – P1 | Q3, SMTP thật, A8 (một phần) |
| B12 | [B12-giao-dien-toi.md](B12-giao-dien-toi.md) | Đợt 3 – P2 | PR giao diện lớn đã merge |
| B13 | [B13-qa-nhom-hoc.md](B13-qa-nhom-hoc.md) | Đợt 3 – P2 | Q4 |
| B14 | [B14-bang-xep-hang-tuy-chon.md](B14-bang-xep-hang-tuy-chon.md) | Đợt 3 – P2 | B10, Q5 |

**Giao diện:** xem [UI_PLAN.md](UI_PLAN.md) (bố cục, component dùng chung, responsive, trạng thái, thứ tự làm) và wireframe được liên kết trong đó.

## Cấu trúc chung của mỗi spec

1. **Bối cảnh và hiện trạng** – mã nguồn liên quan, kèm đường dẫn.
2. **Mục tiêu / Ngoài phạm vi.**
3. **Yêu cầu chức năng** – đánh số `FR-n`, mỗi yêu cầu kiểm chứng được.
4. **Thiết kế** – UI, API, dữ liệu; nêu phương án được chọn và lý do.
5. **Trường hợp biên.**
6. **Tiêu chí nghiệm thu** – `AC-n`, dạng Cho/Khi/Thì hoặc kiểm tra được bằng lệnh.
7. **Kiểm thử** – test tự động và kiểm tra tay.
8. **Phụ thuộc và `[CẦN XÁC NHẬN]`.**

## Quy ước dùng chung

- Một mã việc mỗi PR, nhánh `feat/<slug>` từ `master` mới nhất (xem [mục 5 kế hoạch](../UX_PLAN_NGUOI_2.md#5-checklist-mỗi-pr)).
- **Migration:** bản mới nhất trên `master` là `V17`. Spec ghi `V<next>`; số thật lấy lúc merge, ai merge trước lấy số trước.
- **API:** mọi endpoint mới hoặc đổi hợp đồng phải cập nhật `docs/api/openapi.yaml` rồi chạy `npm run api:generate` trong cùng PR.
- **Văn bản UI** viết tiếng Việt có dấu, không dựa riêng vào màu để truyền trạng thái, thao tác được bằng bàn phím.
- **File chung** (`globals.css`, `site-header.tsx`, `openapi.yaml`, `schema.d.ts`): báo Người 1 trước khi sửa.
