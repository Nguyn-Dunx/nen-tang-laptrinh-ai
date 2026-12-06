package vn.edu.codelearn.platform.identity;

import java.time.OffsetDateTime;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.identity.AccountTokens.Purpose;

@Service
class AccountActionService {

    private final AccountRepository accounts;
    private final AccountActionRepository actions;
    private final AccountActionMail mail;
    private final ApplicationEventPublisher events;
    private final PasswordEncoder passwords;

    AccountActionService(
            AccountRepository accounts,
            AccountActionRepository actions,
            AccountActionMail mail,
            ApplicationEventPublisher events,
            PasswordEncoder passwords) {
        this.accounts = accounts;
        this.actions = actions;
        this.mail = mail;
        this.events = events;
        this.passwords = passwords;
    }

    @Transactional
    void request(String email, Purpose purpose) {
        mail.requireEnabled();
        accounts.lockByEmail(AuthService.canonicalEmail(email))
                .filter(account -> purpose != Purpose.VERIFY_EMAIL || !account.emailVerified())
                .ifPresent(account -> issue(account, purpose));
    }

    @Transactional
    void verifyEmail(String token) {
        accounts.verifyEmail(consume(token, Purpose.VERIFY_EMAIL));
    }

    @Transactional
    String resetPassword(String token, String password) {
        long accountId = consume(token, Purpose.RESET_PASSWORD);
        String email = accounts.changePassword(accountId, passwords.encode(password));
        accounts.revokeSessions(email);
        return email;
    }

    private void issue(Account account, Purpose purpose) {
        String token = AccountTokens.generate();
        actions.issue(
                account.id(),
                purpose,
                AccountTokens.hash(token),
                OffsetDateTime.now().plus(purpose.ttl));
        events.publishEvent(new AccountActionMail.Message(purpose, account.email(), token));
    }

    private long consume(String token, Purpose purpose) {
        String hash = AccountTokens.hash(token);
        long accountId = actions.lockAccountForToken(purpose, hash).orElseThrow(this::invalidToken);
        if (!actions.consume(accountId, purpose, hash)) {
            throw invalidToken();
        }
        return accountId;
    }

    private ApiException invalidToken() {
        return new ApiException(HttpStatus.BAD_REQUEST, "ACCOUNT_TOKEN_INVALID");
    }
}
