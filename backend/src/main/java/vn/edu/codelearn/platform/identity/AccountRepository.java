package vn.edu.codelearn.platform.identity;

import java.sql.Types;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Repository
class AccountRepository implements AuthorDirectory {

    private static final String ACCOUNT_COLUMNS =
            "id, email, password_hash, role, email_verified_at IS NOT NULL AS verified, credential_version";
    private static final String AUTHOR_FILTER =
            """
            WHERE role = 'AUTHOR'
              AND (CAST(:query AS varchar) IS NULL OR strpos(lower(email), :query) > 0)
            """;
    private static final String USER_FILTER =
            """
            WHERE (CAST(:query AS varchar) IS NULL OR strpos(lower(email), :query) > 0)
              AND (CAST(:role AS varchar) IS NULL OR role = :role)
            """;
    private static final String ADMIN_USER_COLUMNS =
            "id, email, role, email_verified_at IS NOT NULL AS verified, created_at";
    private static final RowMapper<UserAdminViews.AdminUser> ADMIN_USER =
            (row, index) ->
                    new UserAdminViews.AdminUser(
                            row.getLong("id"),
                            row.getString("email"),
                            Account.Role.valueOf(row.getString("role")),
                            row.getBoolean("verified"),
                            row.getObject("created_at", OffsetDateTime.class));
    private static final RowMapper<Account> ACCOUNT =
            (row, index) ->
                    new Account(
                            row.getLong("id"),
                            row.getString("email"),
                            row.getString("password_hash"),
                            Account.Role.valueOf(row.getString("role")),
                            row.getBoolean("verified"),
                            row.getLong("credential_version"));

    private final JdbcClient jdbc;

    AccountRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    Optional<Account> insertLearner(String email, String passwordHash) {
        return jdbc.sql(
                        """
                INSERT INTO account (email, password_hash, role)
                VALUES (:email, :passwordHash, 'LEARNER')
                ON CONFLICT (email) DO NOTHING
                RETURNING
                """
                                + ACCOUNT_COLUMNS)
                .param("email", email)
                .param("passwordHash", passwordHash)
                .query(ACCOUNT)
                .optional();
    }

    boolean insertVerified(String email, String passwordHash, Account.Role role) {
        return jdbc.sql(
                                """
                INSERT INTO account (email, password_hash, role, email_verified_at)
                VALUES (:email, :passwordHash, :role, CURRENT_TIMESTAMP)
                ON CONFLICT (email) DO NOTHING
                """)
                        .param("email", email)
                        .param("passwordHash", passwordHash)
                        .param("role", role.name())
                        .update()
                == 1;
    }

    Optional<Account> findByEmail(String email) {
        return jdbc.sql("SELECT " + ACCOUNT_COLUMNS + " FROM account WHERE email = :email")
                .param("email", email)
                .query(ACCOUNT)
                .optional();
    }

    Optional<Account> lockByEmail(String email) {
        return jdbc.sql(
                        "SELECT "
                                + ACCOUNT_COLUMNS
                                + " FROM account WHERE email = :email FOR UPDATE")
                .param("email", email)
                .query(ACCOUNT)
                .optional();
    }

    Optional<Long> findCredentialVersion(String email) {
        return jdbc.sql("SELECT credential_version FROM account WHERE email = :email")
                .param("email", email)
                .query(Long.class)
                .optional();
    }

    void verifyEmail(long id) {
        jdbc.sql("UPDATE account SET email_verified_at = CURRENT_TIMESTAMP WHERE id = :id")
                .param("id", id)
                .update();
    }

    String changePassword(long id, String passwordHash) {
        return jdbc.sql(
                        """
                UPDATE account SET password_hash = :passwordHash,
                    credential_version = credential_version + 1
                WHERE id = :id RETURNING email
                """)
                .param("passwordHash", passwordHash)
                .param("id", id)
                .query(String.class)
                .single();
    }

    void revokeSessions(String email) {
        jdbc.sql("DELETE FROM spring_session WHERE principal_name = :email")
                .param("email", email)
                .update();
    }

    UserAdminViews.AdminUserPage listUsers(String query, Account.Role role, int page, int size) {
        String normalized = normalizeQuery(query);
        String roleFilter = role == null ? null : role.name();
        var items =
                userQuery(
                                "SELECT "
                                        + ADMIN_USER_COLUMNS
                                        + " FROM account "
                                        + USER_FILTER
                                        + " ORDER BY id DESC OFFSET :offset LIMIT :size",
                                normalized,
                                roleFilter)
                        .param("offset", (long) page * size)
                        .param("size", size)
                        .query(ADMIN_USER)
                        .list();
        long count =
                userQuery("SELECT count(*) FROM account " + USER_FILTER, normalized, roleFilter)
                        .query(Long.class)
                        .single();
        return new UserAdminViews.AdminUserPage(items, page, size, count);
    }

    List<Long> lockAdminIds() {
        return jdbc.sql("SELECT id FROM account WHERE role = 'ADMIN' ORDER BY id FOR UPDATE")
                .query(Long.class)
                .list();
    }

    Optional<UserAdminViews.AdminUser> lockById(long id) {
        return jdbc.sql("SELECT " + ADMIN_USER_COLUMNS + " FROM account WHERE id = :id FOR UPDATE")
                .param("id", id)
                .query(ADMIN_USER)
                .optional();
    }

    UserAdminViews.AdminUser updateRole(long id, Account.Role role) {
        return jdbc.sql(
                        """
                UPDATE account
                SET role = :role, credential_version = credential_version + 1
                WHERE id = :id
                RETURNING
                """
                                + ADMIN_USER_COLUMNS)
                .param("id", id)
                .param("role", role.name())
                .query(ADMIN_USER)
                .single();
    }

    @Override
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public AuthorDirectory.Page listAuthors(String query, int page, int size) {
        String normalized = normalizeQuery(query);
        var items =
                authorQuery(
                                "SELECT id, email, email_verified_at IS NOT NULL AS verified FROM account "
                                        + AUTHOR_FILTER
                                        + " ORDER BY email, id OFFSET :offset LIMIT :size",
                                normalized)
                        .param("offset", (long) page * size)
                        .param("size", size)
                        .query(
                                (row, index) ->
                                        new AuthorDirectory.Author(
                                                row.getLong("id"),
                                                row.getString("email"),
                                                row.getBoolean("verified")))
                        .list();
        long count =
                authorQuery("SELECT count(*) FROM account " + AUTHOR_FILTER, normalized)
                        .query(Long.class)
                        .single();
        return new AuthorDirectory.Page(items, count);
    }

    private JdbcClient.StatementSpec authorQuery(String sql, String normalizedQuery) {
        return jdbc.sql(sql).param("query", normalizedQuery, Types.VARCHAR);
    }

    private JdbcClient.StatementSpec userQuery(
            String sql, String normalizedQuery, String roleFilter) {
        return jdbc.sql(sql)
                .param("query", normalizedQuery, Types.VARCHAR)
                .param("role", roleFilter, Types.VARCHAR);
    }

    private static String normalizeQuery(String query) {
        if (query == null) {
            return null;
        }
        String stripped = query.strip();
        return stripped.isEmpty() ? null : stripped.toLowerCase(Locale.ROOT);
    }
}
