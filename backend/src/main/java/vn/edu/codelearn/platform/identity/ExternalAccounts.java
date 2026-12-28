package vn.edu.codelearn.platform.identity;

import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class ExternalAccounts {
    private final AccountRepository accounts;
    private final JdbcClient db;
    private final PasswordEncoder encoder;

    ExternalAccounts(AccountRepository accounts, JdbcClient db, PasswordEncoder encoder) {
        this.accounts = accounts;
        this.db = db;
        this.encoder = encoder;
    }

    @Transactional
    Account resolve(String provider, String subject, String email) {
        if (subject == null
                || subject.isBlank()
                || email == null
                || !email.matches("[^@\\s]+@[^@\\s]+")) throw new IllegalArgumentException();
        String canonical = AuthService.canonicalEmail(email);
        var bound =
                db.sql(
                                """
 SELECT a.email FROM external_login e JOIN account a ON e.account_id=a.id
 WHERE e.provider=? AND e.subject=?
 """)
                        .params(provider, subject)
                        .query(String.class)
                        .optional();
        if (bound.isPresent()) {
            // No silent remapping if the provider's email address changes.
            if (!canonical.equals(bound.get())) throw new IllegalStateException();
            return accounts.findByEmail(canonical).orElseThrow();
        }
        // Never link a social identity to an existing local account based on email alone.
        if (!accounts.insertVerified(
                canonical, encoder.encode(UUID.randomUUID().toString()), Account.Role.LEARNER))
            throw new IllegalStateException();
        var created = accounts.findByEmail(canonical).orElseThrow();
        db.sql("INSERT INTO external_login(provider,subject,account_id) VALUES(?,?,?)")
                .params(provider, subject, created.id())
                .update();
        return created;
    }
}
