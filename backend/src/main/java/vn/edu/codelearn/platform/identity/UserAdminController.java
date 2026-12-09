package vn.edu.codelearn.platform.identity;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/users")
class UserAdminController {

    private final UserAdminService users;

    UserAdminController(UserAdminService users) {
        this.users = users;
    }

    @GetMapping
    UserAdminViews.AdminUserPage list(
            @RequestParam(required = false) @Size(max = 254) String query,
            @RequestParam(required = false) Account.Role role,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size) {
        return users.list(query, role, page, size);
    }

    @PutMapping("/{userId}/role")
    UserAdminViews.AdminUser updateRole(
            @PathVariable @Positive long userId,
            @Valid @RequestBody UserAdminViews.UpdateRole input) {
        return users.updateRole(userId, input.role());
    }
}
