package vn.edu.codelearn.platform.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import vn.edu.codelearn.platform.common.ApiException;

class UserAdminServiceTest {

    private final AccountRepository accounts = mock(AccountRepository.class);
    private final CurrentUser currentUser = mock(CurrentUser.class);
    private final UserAdminService service = new UserAdminService(accounts, currentUser);

    @Test
    void rejectsDemotingLastRemainingAdmin() {
        when(currentUser.actor()).thenReturn(new CurrentUser.Actor(1L, true));
        when(accounts.lockAdminIds()).thenReturn(List.of(2L));
        when(accounts.lockById(2L))
                .thenReturn(
                        Optional.of(
                                new UserAdminViews.AdminUser(
                                        2L,
                                        "last@example.test",
                                        Account.Role.ADMIN,
                                        true,
                                        OffsetDateTime.now())));

        assertThatThrownBy(() -> service.updateRole(2L, Account.Role.LEARNER))
                .isInstanceOf(ApiException.class)
                .satisfies(
                        ex -> {
                            var api = (ApiException) ex;
                            assertThat(api.status()).isEqualTo(HttpStatus.CONFLICT);
                            assertThat(api.code()).isEqualTo("LAST_ADMIN_REQUIRED");
                        });
        verify(accounts, never()).updateRole(2L, Account.Role.LEARNER);
        verify(accounts, never()).revokeSessions("last@example.test");
    }

    @Test
    void keepsSessionIntactWhenRoleIsUnchanged() {
        var existing =
                new UserAdminViews.AdminUser(
                        1L, "admin@example.test", Account.Role.ADMIN, true, OffsetDateTime.now());
        when(currentUser.actor()).thenReturn(new CurrentUser.Actor(1L, true));
        when(accounts.lockById(1L)).thenReturn(Optional.of(existing));

        assertThat(service.updateRole(1L, Account.Role.ADMIN)).isEqualTo(existing);
        verify(accounts, never()).updateRole(1L, Account.Role.ADMIN);
        verify(accounts, never()).revokeSessions("admin@example.test");
    }
}
