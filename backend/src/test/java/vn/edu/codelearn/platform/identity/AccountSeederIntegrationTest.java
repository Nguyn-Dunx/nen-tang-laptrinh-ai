package vn.edu.codelearn.platform.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

@EnabledIfEnvironmentVariable(named = "TEST_DB_URL", matches = "jdbc:postgresql:.+")
@SpringBootTest(
        properties = {
            "spring.datasource.url=${TEST_DB_URL}",
            "spring.datasource.username=${TEST_DB_USER}",
            "spring.datasource.password=${TEST_DB_PASSWORD}"
        })
@ActiveProfiles("dev")
@Transactional
class AccountSeederIntegrationTest {

    private static final String LEARNER_PASSWORD = "LearnerPassword123!";
    private static final String AUTHOR_PASSWORD = "AuthorPassword123!";
    private static final String ADMIN_PASSWORD = "AdminPassword123!";

    @Autowired private AccountRepository accounts;
    @Autowired private AuthService auth;
    @Autowired private JdbcClient jdbc;
    @Autowired private PasswordEncoder passwords;

    @ParameterizedTest
    @CsvSource({
        "learner@edusky.test, LearnerPassword123!, LEARNER",
        "author@edusky.test, AuthorPassword123!, AUTHOR",
        "admin@edusky.test, AdminPassword123!, ADMIN"
    })
    void seedsVerifiedAccountThatCanLogIn(String email, String password, Account.Role role) {
        deleteSeededAccounts();

        seeder(ADMIN_PASSWORD).run(null);

        var account = accounts.findByEmail(email).orElseThrow();
        assertThat(account.role()).isEqualTo(role);
        assertThat(account.emailVerified()).isTrue();
        assertThat(auth.authenticate(new AuthDtos.Credentials(email, password)).isAuthenticated())
                .isTrue();
    }

    @Test
    void keepsExistingAccountUnchanged() {
        deleteSeededAccounts();
        seeder(ADMIN_PASSWORD).run(null);
        var original = accounts.findByEmail(AccountSeeder.ADMIN_EMAIL).orElseThrow();

        seeder("another-long-password").run(null);

        assertThat(accounts.findByEmail(AccountSeeder.ADMIN_EMAIL)).contains(original);
    }

    @Test
    void rejectsMissingPassword() {
        assertThatThrownBy(() -> seeder(""))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("SEED_ADMIN_PASSWORD");
    }

    private AccountSeeder seeder(String adminPassword) {
        return new AccountSeeder(
                accounts, passwords, LEARNER_PASSWORD, AUTHOR_PASSWORD, adminPassword);
    }

    private void deleteSeededAccounts() {
        jdbc.sql("DELETE FROM account WHERE email LIKE '%@edusky.test'").update();
    }
}
