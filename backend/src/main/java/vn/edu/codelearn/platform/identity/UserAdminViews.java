package vn.edu.codelearn.platform.identity;

import jakarta.validation.constraints.NotNull;
import java.time.OffsetDateTime;
import java.util.List;

final class UserAdminViews {

    private UserAdminViews() {}

    record UpdateRole(@NotNull Account.Role role) {}

    record AdminUser(
            long id,
            String email,
            Account.Role role,
            boolean emailVerified,
            OffsetDateTime createdAt) {}

    record AdminUserPage(List<AdminUser> items, int page, int size, long totalElements) {}
}
