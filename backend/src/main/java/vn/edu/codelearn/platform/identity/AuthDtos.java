package vn.edu.codelearn.platform.identity;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import org.hibernate.validator.constraints.CodePointLength;

final class AuthDtos {

    private AuthDtos() {}

    record Credentials(
            @NotBlank @Email @CodePointLength(max = 254) String email,
            @NotBlank @CodePointLength(max = 128) String password) {

        @Override
        public String toString() {
            return "Credentials[redacted]";
        }
    }

    record EmailAddress(@NotBlank @Email @CodePointLength(max = 254) String email) {}

    record Token(@NotBlank @Pattern(regexp = AccountTokens.FORMAT) String token) {

        @Override
        public String toString() {
            return "Token[redacted]";
        }
    }

    record ResetPassword(
            @NotBlank @Pattern(regexp = AccountTokens.FORMAT) String token,
            @NotBlank @CodePointLength(min = 15, max = 128) String password) {

        @Override
        public String toString() {
            return "ResetPassword[redacted]";
        }
    }

    record AccountView(long id, String email, Account.Role role, boolean emailVerified) {

        static AccountView from(Account account) {
            return new AccountView(
                    account.id(), account.email(), account.role(), account.emailVerified());
        }
    }

    record CsrfView(String headerName, String token) {}
}
