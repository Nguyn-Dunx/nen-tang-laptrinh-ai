package vn.edu.codelearn.platform.identity;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Creates one account per role on startup. Existing accounts are never modified. */
@Component
@Profile("!worker")
@ConditionalOnProperty(name = "app.seed-accounts.enabled", havingValue = "true")
class AccountSeeder implements ApplicationRunner {

    static final String LEARNER_EMAIL = "learner@edusky.test";
    static final String AUTHOR_EMAIL = "author@edusky.test";
    static final String ADMIN_EMAIL = "admin@edusky.test";

    private static final Logger LOG = LoggerFactory.getLogger(AccountSeeder.class);

    private final AccountRepository accounts;
    private final PasswordEncoder passwords;
    private final String learnerPassword;
    private final String authorPassword;
    private final String adminPassword;

    AccountSeeder(
            AccountRepository accounts,
            PasswordEncoder passwords,
            @Value("${app.seed-accounts.learner-password}") String learnerPassword,
            @Value("${app.seed-accounts.author-password}") String authorPassword,
            @Value("${app.seed-accounts.admin-password}") String adminPassword) {
        this.accounts = accounts;
        this.passwords = passwords;
        this.learnerPassword = requirePassword("SEED_LEARNER_PASSWORD", learnerPassword);
        this.authorPassword = requirePassword("SEED_AUTHOR_PASSWORD", authorPassword);
        this.adminPassword = requirePassword("SEED_ADMIN_PASSWORD", adminPassword);
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        seed(LEARNER_EMAIL, learnerPassword, Account.Role.LEARNER);
        seed(AUTHOR_EMAIL, authorPassword, Account.Role.AUTHOR);
        seed(ADMIN_EMAIL, adminPassword, Account.Role.ADMIN);
    }

    private void seed(String email, String password, Account.Role role) {
        if (accounts.insertVerified(email, passwords.encode(password), role)) {
            LOG.info("Seeded {} account {}", role, email);
        }
    }

    private static String requirePassword(String variable, String password) {
        if (password.codePointCount(0, password.length()) < AuthService.MIN_PASSWORD_LENGTH) {
            throw new IllegalStateException(
                    variable
                            + " must have at least "
                            + AuthService.MIN_PASSWORD_LENGTH
                            + " characters when account seeding is enabled");
        }
        return password;
    }
}
