- **Mục đích** Tổng hợp cấu hình môi trường, Docker Compose và quy trình CI/PR cho bài tập DevOps.
- **Đối tượng đọc** Sinh viên, dev và reviewer.
- **Cập nhật lần cuối** 2026-12-27
- **Owner** DevOps

# Cấu hình DevOps

Tài liệu này gom nhanh các tệp cấu hình môi trường, Compose, workflow CI/CD và quy ước Git/PR hiện có trong repo để tiện tra cứu khi thực hành hoặc review.

## 1. Cấu hình theo môi trường

| Môi trường | Tệp mẫu biến môi trường | Tệp Docker Compose | Ghi chú |
| --- | --- | --- | --- |
| Local dev | [`.env.example`](../.env.example) | [`infra/docker-compose.dev.yml`](../infra/docker-compose.dev.yml) | Chạy PostgreSQL, Redis và profile `app` cho backend trên máy local. |
| Staging | [`infra/staging.env.example`](../infra/staging.env.example) | [`infra/docker-compose.staging.yml`](../infra/docker-compose.staging.yml) | Dùng image cố định theo digest (`BACKEND_IMAGE`) và tách secret riêng khỏi local. |
| VPS | [`infra/vps.env.example`](../infra/vps.env.example) | [`infra/docker-compose.vps.yml`](../infra/docker-compose.vps.yml) | Sao chép thành `.env` cạnh file Compose trên server (`chmod 600`), mặc định bật profile `db`. |

## 2. Biến môi trường cốt lõi và quy tắc bảo mật

Các nhóm biến chính (chỉ dùng giá trị mẫu hoặc placeholder trong tài liệu, không ghi secret thật):

- **Database (`DB_*`):** `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_PORT` (local dev dùng cổng `5432`).
- **Redis (`REDIS_*`):** `REDIS_HOST`, `REDIS_PORT` (mặc định `6379`), `REDIS_PASSWORD`.
- **Backend & CORS:** `SERVER_PORT` (local `8080`), `API_PORT` (staging `18080`), `FRONTEND_ORIGINS` (khai báo đúng origin frontend được phép gọi API), `API_PROFILES` (`staging,pilot` để kèm dữ liệu mẫu hoặc `staging` cho dữ liệu tự quản lý).
- **Docker Compose & tên miền (VPS):** `COMPOSE_FILE` (`docker-compose.vps.yml`), `COMPOSE_PROFILES` (`db`; thêm `,grading` khi đã có host Judge0 cô lập), `DOMAIN` (ví dụ `edusky.example.test`), `IMAGE_PREFIX`, `TAG`.
- **Chấm mã cô lập (`JUDGE0_*`):** `SANDBOX_SUBMISSIONS_ENABLED` (mặc định `false`), `JUDGE0_BASE_URL`, `JUDGE0_PYTHON_LANGUAGE_ID`, `JUDGE0_AUTH_TOKEN`.

Quy tắc bảo mật bắt buộc:

- **Không bao giờ commit** tệp `.env`, `infra/staging.env`, `infra/vps.env` hay bất kỳ token/mật khẩu thật nào lên Git.
- Sinh secret mới riêng cho từng môi trường bằng lệnh:

```bash
openssl rand -hex 24
```

- Với môi trường VPS, đặt quyền đọc/ghi tối thiểu cho tệp `.env` (`chmod 600`).

## 3. Workflow CI/CD và quy ước Git/PR

Các tệp quy trình và tài liệu tham chiếu:

- CI backend (có job kiểm tra tiêu đề PR theo Conventional Commits): [`backend-ci.yml`](../.github/workflows/backend-ci.yml)
- CI frontend: [`frontend-ci.yml`](../.github/workflows/frontend-ci.yml)
- Triển khai VPS: [`deploy-vps.yml`](../.github/workflows/deploy-vps.yml)
- Hook kiểm tra commit message: [`.githooks/commit-msg`](../.githooks/commit-msg)
- Tài liệu liên quan: [Git workflow](GIT_WORKFLOW.md) · [Cài đặt local](ENVIRONMENT_SETUP.md) · [Triển khai và rollback](DEPLOYMENT.md) · [Triển khai VPS](VPS_DEPLOYMENT.md)

Bật hook kiểm tra Conventional Commits ở local:

```bash
git config --local core.hooksPath .githooks
```

Kiểm tra cú pháp Docker Compose mà không khởi chạy container:

```powershell
docker compose -f infra/docker-compose.dev.yml config
```

Quy ước nhánh và tiêu đề PR:

- Tạo nhánh từ `origin/master` theo mẫu `feat/<slug>`, `fix/<slug>` hoặc `docs/<slug>`.
- Commit message và tiêu đề PR phải khớp định dạng Conventional Commits (ví dụ: `docs(devops): add DevOps configuration guide`), vì job `pr-title` trong `backend-ci.yml` dùng cùng regex với `.githooks/commit-msg`.

## 4. Checklist trước khi mở PR

Theo [`.github/PULL_REQUEST_TEMPLATE.md`](../.github/PULL_REQUEST_TEMPLATE.md) và [`CONTRIBUTING.md`](../CONTRIBUTING.md):

- [ ] PR nêu rõ phạm vi thay đổi, điều kiện nghiệm thu và kết quả kiểm tra (ghi `N/A` kèm lý do nếu không áp dụng).
- [ ] Tiêu đề PR và commit tuân thủ Conventional Commits.
- [ ] Đã rà soát toàn bộ diff: không chứa secret, dữ liệu thật, `.env` hoặc file tạm ngoài phạm vi.
- [ ] Đã kiểm tra các liên kết nội bộ trong tài liệu trỏ đúng file tồn tại.
- [ ] Với thay đổi chạm OpenAPI, migration, ADR hoặc changelog thì đã cập nhật tương ứng (hoặc ghi rõ `N/A`).
