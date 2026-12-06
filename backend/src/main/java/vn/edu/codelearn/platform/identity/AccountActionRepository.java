package vn.edu.codelearn.platform.identity;

import java.time.OffsetDateTime;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import vn.edu.codelearn.platform.identity.AccountTokens.Purpose;

@Repository
class AccountActionRepository {

    private final JdbcClient jdbc;

    AccountActionRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    void issue(long accountId, Purpose purpose, String hash, OffsetDateTime expiresAt) {
        jdbc.sql(
                        """
                INSERT INTO account_action_token (account_id, purpose, token_hash, expires_at)
                VALUES (:accountId, :purpose, :hash, :expiresAt)
                ON CONFLICT (account_id, purpose) DO UPDATE
                SET token_hash = EXCLUDED.token_hash, expires_at = EXCLUDED.expires_at
                """)
                .param("accountId", accountId)
                .param("purpose", purpose.name())
                .param("hash", hash)
                .param("expiresAt", expiresAt)
                .update();
    }

    Optional<Long> lockAccountForToken(Purpose purpose, String hash) {
        return jdbc.sql(
                        """
                SELECT account.id
                FROM account_action_token token
                JOIN account ON account.id = token.account_id
                WHERE token.purpose = :purpose AND token.token_hash = :hash
                    AND token.expires_at > clock_timestamp()
                FOR UPDATE OF account
                """)
                .param("purpose", purpose.name())
                .param("hash", hash)
                .query(Long.class)
                .optional();
    }

    boolean consume(long accountId, Purpose purpose, String hash) {
        return jdbc.sql(
                                """
                DELETE FROM account_action_token
                WHERE account_id = :accountId AND purpose = :purpose AND token_hash = :hash
                    AND expires_at > clock_timestamp()
                """)
                        .param("accountId", accountId)
                        .param("purpose", purpose.name())
                        .param("hash", hash)
                        .update()
                == 1;
    }
}
