package vn.edu.codelearn.platform.identity;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.codelearn.platform.common.ApiException;

@Service
class UserAdminService {

    private final AccountRepository accounts;
    private final CurrentUser currentUser;

    UserAdminService(AccountRepository accounts, CurrentUser currentUser) {
        this.accounts = accounts;
        this.currentUser = currentUser;
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    UserAdminViews.AdminUserPage list(String query, Account.Role role, int page, int size) {
        requireAdmin();
        return accounts.listUsers(query, role, page, size);
    }

    @Transactional
    UserAdminViews.AdminUser updateRole(long userId, Account.Role role) {
        long adminId = requireAdmin();
        if (userId == adminId && role != Account.Role.ADMIN) {
            throw new ApiException(HttpStatus.CONFLICT, "CANNOT_DEMOTE_SELF");
        }
        List<Long> adminIds = role == Account.Role.ADMIN ? List.of() : accounts.lockAdminIds();
        var target =
                accounts.lockById(userId)
                        .orElseThrow(
                                () -> new ApiException(HttpStatus.NOT_FOUND, "ACCOUNT_NOT_FOUND"));
        if (target.role() == Account.Role.ADMIN
                && role != Account.Role.ADMIN
                && adminIds.stream().noneMatch(id -> id != userId)) {
            throw new ApiException(HttpStatus.CONFLICT, "LAST_ADMIN_REQUIRED");
        }
        if (target.role() == role) {
            return target;
        }
        var updated = accounts.updateRole(userId, role);
        accounts.revokeSessions(updated.email());
        return updated;
    }

    private long requireAdmin() {
        var actor = currentUser.actor();
        if (!actor.admin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN");
        }
        return actor.id();
    }
}
