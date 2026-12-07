package vn.edu.codelearn.platform.identity;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import vn.edu.codelearn.platform.common.ApiException;

@Component
class AuthenticatedCurrentUser implements CurrentUser {

    private final AccountRepository accounts;
    private final boolean requireVerifiedEmail;

    AuthenticatedCurrentUser(
            AccountRepository accounts,
            @Value("${app.auth.require-verified-email}") boolean requireVerifiedEmail) {
        this.accounts = accounts;
        this.requireVerifiedEmail = requireVerifiedEmail;
    }

    @Override
    public long id() {
        return account().id();
    }

    @Override
    public Actor actor() {
        var account = account();
        return new Actor(account.id(), account.role() == Account.Role.ADMIN);
    }

    @Override
    public long idForRestrictedAction() {
        var account = account();
        if (requireVerifiedEmail && !account.emailVerified()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "EMAIL_VERIFICATION_REQUIRED");
        }
        return account.id();
    }

    private Account account() {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        return accounts.findByEmail(authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
    }
}
