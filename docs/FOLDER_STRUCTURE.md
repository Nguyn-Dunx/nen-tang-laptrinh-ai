# Cấu trúc thư mục mã nguồn

**Mục đích** Tra cứu nhanh vị trí mã frontend, backend và kiểm thử.
**Đối tượng đọc** Dev và người review.
**Cập nhật lần cuối** 2026-12-09

```text
backend/
├── config/                              # Cấu hình kiểm tra Java
├── .mvn/                                # Cấu hình Maven Wrapper
├── src/
│   ├── main/
│   │   ├── java/vn/edu/codelearn/platform/
│   │   │   ├── common/                 # Hạ tầng HTTP, bảo mật, health
│   │   │   ├── content/                # Khóa học và bài học
│   │   │   ├── identity/               # Tài khoản, đăng nhập, session
│   │   │   ├── learning/               # Tiến độ và học tập
│   │   │   ├── sandbox/                # Tích hợp chạy/chấm mã
│   │   │   ├── submission/             # Bài nộp, hàng đợi, kết quả
│   │   │   └── tutor/                  # Gia sư AI
│   │   └── resources/
│   │       ├── application*.yml        # Cấu hình Spring theo profile
│   │       └── db/
│   │           ├── migration/          # Flyway migrations
│   │           └── demo/               # Dữ liệu demo
│   └── test/
│       ├── java/vn/edu/codelearn/platform/
│       │   ├── content/
│       │   ├── identity/
│       │   ├── learning/
│       │   ├── sandbox/
│       │   ├── submission/
│       │   ├── tutor/
│       │   └── *Test.java              # Test tích hợp ở package gốc
│       └── resources/                  # Tài nguyên kiểm thử
├── pom.xml
└── mvnw

frontend/
├── src/
│   ├── app/                             # Next.js routes và layouts
│   │   ├── admin/
│   │   ├── author/
│   │   ├── courses/
│   │   ├── exercises/
│   │   ├── login/
│   │   ├── register/
│   │   └── ...                          # account, dashboard, practice...
│   ├── components/                      # UI dùng chung
│   ├── features/
│   │   ├── admin/
│   │   ├── auth/
│   │   ├── author/
│   │   ├── content/
│   │   ├── courses/
│   │   ├── learning/
│   │   ├── playground/
│   │   ├── roadmaps/
│   │   ├── sandbox/
│   │   └── tutor/
│   └── lib/
│       └── api/                         # Client và kiểu dữ liệu API
├── e2e/                                 # Kiểm thử end-to-end
├── Dockerfile
├── next.config.ts
├── package.json
└── playwright.config.ts
```

Test backend được tổ chức theo package nghiệp vụ tương ứng; một số test tích hợp cấp ứng dụng nằm trực tiếp trong `backend/src/test/java/vn/edu/codelearn/platform/`. Frontend đặt route trong `src/app`, UI theo nghiệp vụ trong `src/features`, và thành phần dùng chung trong `src/components`.
