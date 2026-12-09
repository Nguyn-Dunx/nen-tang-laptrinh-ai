package vn.edu.codelearn.platform.identity;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.CookieManager;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@EnabledIfEnvironmentVariable(named = "TEST_DB_URL", matches = "jdbc:postgresql:.+")
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
            "spring.datasource.url=${TEST_DB_URL}",
            "spring.datasource.username=${TEST_DB_USER}",
            "spring.datasource.password=${TEST_DB_PASSWORD}",
            "app.cors.allowed-origins=http://localhost:3000",
            "app.auth.rate.ip-requests=500"
        })
@ActiveProfiles("dev")
class UserAdminIntegrationTest {

    private static final String PASSWORD = "test-only-long-password";
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final String suffix = UUID.randomUUID().toString().substring(0, 8);
    private final List<String> createdEmails = new ArrayList<>();
    private final List<HttpClient> clients = new ArrayList<>();

    @LocalServerPort private int port;
    @Autowired private JdbcClient jdbc;
    @Autowired private PasswordEncoder passwords;
    @Autowired private TransactionTemplate transactions;

    @AfterEach
    void cleanup() {
        clients.forEach(HttpClient::close);
        for (String email : createdEmails) {
            jdbc.sql("DELETE FROM spring_session WHERE principal_name = :email")
                    .param("email", email)
                    .update();
            jdbc.sql("DELETE FROM account WHERE email = :email").param("email", email).update();
        }
    }

    @Test
    void enforcesAuthRoleValidationCsrfAndCredentialedCors() throws Exception {
        long adminId = createAccount("admin-" + suffix, Account.Role.ADMIN, true);
        createAccount("learner-" + suffix, Account.Role.LEARNER, false);
        createAccount("author-" + suffix, Account.Role.AUTHOR, true);
        var guest = browser();
        assertProblem(send(guest, getRequest("/admin/users")), 401, "UNAUTHENTICATED");
        var guestCsrf = csrf(guest);
        assertProblem(
                send(
                        guest,
                        putRequest("/admin/users/" + adminId + "/role", Map.of("role", "LEARNER"))
                                .header(guestCsrf.header(), guestCsrf.token())),
                401,
                "UNAUTHENTICATED");

        var learner = loggedInBrowser("learner-" + suffix + "@example.test");
        assertProblem(send(learner, getRequest("/admin/users")), 403, "FORBIDDEN");
        var learnerCsrf = csrf(learner);
        assertProblem(
                send(
                        learner,
                        putRequest("/admin/users/" + adminId + "/role", Map.of("role", "LEARNER"))
                                .header(learnerCsrf.header(), learnerCsrf.token())),
                403,
                "FORBIDDEN");

        var author = loggedInBrowser("author-" + suffix + "@example.test");
        assertProblem(send(author, getRequest("/admin/users")), 403, "FORBIDDEN");

        var admin = loggedInBrowser("admin-" + suffix + "@example.test");
        assertProblem(
                send(
                        admin,
                        putRequest("/admin/users/" + adminId + "/role", Map.of("role", "ADMIN"))),
                403,
                "FORBIDDEN");
        assertProblem(send(admin, getRequest("/admin/users?page=-1")), 400, "VALIDATION_ERROR");
        assertProblem(send(admin, getRequest("/admin/users?size=51")), 400, "VALIDATION_ERROR");
        assertProblem(send(admin, getRequest("/admin/users?role=BOSS")), 400, "VALIDATION_ERROR");
        assertCorsPreflight(guest);
    }

    @Test
    void filtersAndPagesUsersWithLiteralSubstringMatch() throws Exception {
        createAccount("admin-" + suffix, Account.Role.ADMIN, true);
        long first = createAccount("under_score-" + suffix, Account.Role.LEARNER, false);
        createAccount("underxscore-" + suffix, Account.Role.LEARNER, false);
        long authorId = createAccount("author-" + suffix, Account.Role.AUTHOR, true);
        long latest = createAccount("zeta-" + suffix, Account.Role.LEARNER, true);
        var admin = loggedInBrowser("admin-" + suffix + "@example.test");

        var page0 = send(admin, getRequest("/admin/users?query=" + suffix + "&page=0&size=2"));
        assertThat(page0.statusCode()).isEqualTo(200);
        JsonNode body0 = JSON.readTree(page0.body());
        assertThat(body0.path("totalElements").asLong()).isEqualTo(5);
        assertThat(body0.path("items").size()).isEqualTo(2);
        assertThat(body0.path("items").get(0).path("id").asLong()).isEqualTo(latest);
        assertThat(body0.path("items").get(0).path("emailVerified").asBoolean()).isTrue();
        assertThat(body0.path("items").get(0).path("createdAt").asText()).isNotBlank();
        assertThat(body0.path("items").get(1).path("id").asLong()).isEqualTo(authorId);

        var literal =
                send(
                        admin,
                        getRequest(
                                "/admin/users?query=UNDER_SCORE-"
                                        + suffix.toUpperCase(Locale.ROOT)));
        JsonNode literalBody = JSON.readTree(literal.body());
        assertThat(literalBody.path("totalElements").asLong()).isEqualTo(1);
        assertThat(literalBody.path("items").get(0).path("id").asLong()).isEqualTo(first);

        var roleFiltered = send(admin, getRequest("/admin/users?query=" + suffix + "&role=AUTHOR"));
        JsonNode roleBody = JSON.readTree(roleFiltered.body());
        assertThat(roleBody.path("totalElements").asLong()).isEqualTo(1);
        assertThat(roleBody.path("items").get(0).path("role").asText()).isEqualTo("AUTHOR");
    }

    @Test
    void protectsMissingSelfAndLastAdminGuardsAndRevokesActiveSessions() throws Exception {
        long admin1 = createAccount("admin1-" + suffix, Account.Role.ADMIN, true);
        long admin2 = createAccount("admin2-" + suffix, Account.Role.ADMIN, true);
        long authorId = createAccount("target-" + suffix, Account.Role.AUTHOR, true);
        String targetEmail = "target-" + suffix + "@example.test";

        var adminBrowser = loggedInBrowser("admin1-" + suffix + "@example.test");
        var targetBrowser = loggedInBrowser(targetEmail);
        assertThat(send(targetBrowser, getRequest("/author/courses")).statusCode()).isEqualTo(200);

        assertProblem(putRole(adminBrowser, 999_999_999L, "LEARNER"), 404, "ACCOUNT_NOT_FOUND");
        assertProblem(putRole(adminBrowser, admin1, "LEARNER"), 409, "CANNOT_DEMOTE_SELF");
        assertThat(putRole(adminBrowser, admin1, "ADMIN").statusCode()).isEqualTo(200);

        var demoted = putRole(adminBrowser, authorId, "LEARNER");
        assertThat(demoted.statusCode()).isEqualTo(200);
        assertThat(JSON.readTree(demoted.body()).path("role").asText()).isEqualTo("LEARNER");
        assertThat(
                        jdbc.sql(
                                        "SELECT count(*) FROM spring_session WHERE principal_name = :email")
                                .param("email", targetEmail)
                                .query(Long.class)
                                .single())
                .isZero();
        assertThat(
                        jdbc.sql("SELECT credential_version FROM account WHERE id = :id")
                                .param("id", authorId)
                                .query(Long.class)
                                .single())
                .isEqualTo(1L);
        assertProblem(send(targetBrowser, getRequest("/auth/me")), 401, "UNAUTHENTICATED");
        assertProblem(send(targetBrowser, getRequest("/author/courses")), 401, "UNAUTHENTICATED");

        var relogged = loggedInBrowser(targetEmail);
        assertProblem(send(relogged, getRequest("/author/courses")), 403, "FORBIDDEN");

        assertLastAdminGuardWithConcurrentLock(adminBrowser, admin1, admin2);
    }

    private void assertLastAdminGuardWithConcurrentLock(
            HttpClient adminBrowser, long admin1, long admin2) throws Exception {
        var locked = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        try (var pool = Executors.newFixedThreadPool(2)) {
            Future<?> blocker =
                    pool.submit(
                            () ->
                                    transactions.executeWithoutResult(
                                            status -> {
                                                jdbc.sql(
                                                                "UPDATE account SET role = 'LEARNER' WHERE id = :id")
                                                        .param("id", admin1)
                                                        .update();
                                                locked.countDown();
                                                awaitLatch(release);
                                            }));
            assertThat(locked.await(5, TimeUnit.SECONDS)).isTrue();
            Future<HttpResponse<String>> demoteCall =
                    pool.submit(() -> putRole(adminBrowser, admin2, "LEARNER"));
            awaitLockWaiter();
            release.countDown();
            blocker.get(5, TimeUnit.SECONDS);
            assertProblem(demoteCall.get(5, TimeUnit.SECONDS), 409, "LAST_ADMIN_REQUIRED");
        }
        assertThat(
                        jdbc.sql("SELECT role FROM account WHERE id = :id")
                                .param("id", admin2)
                                .query(String.class)
                                .single())
                .isEqualTo("ADMIN");
    }

    private void awaitLockWaiter() throws InterruptedException {
        for (int attempt = 0; attempt < 200; attempt++) {
            long waiting =
                    jdbc.sql(
                                    """
                            SELECT count(*) FROM pg_stat_activity
                            WHERE datname = current_database()
                              AND pid <> pg_backend_pid()
                              AND wait_event_type = 'Lock'
                              AND state = 'active'
                            """)
                            .query(Long.class)
                            .single();
            if (waiting > 0) {
                return;
            }
            Thread.sleep(10);
        }
        throw new AssertionError("Timed out waiting for concurrent FOR UPDATE lock");
    }

    private void assertCorsPreflight(HttpClient guest) throws Exception {
        var allowed =
                send(
                        guest,
                        apiRequest("/admin/users/1/role")
                                .method("OPTIONS", HttpRequest.BodyPublishers.noBody())
                                .header("Origin", "http://localhost:3000")
                                .header("Access-Control-Request-Method", "PUT")
                                .header(
                                        "Access-Control-Request-Headers",
                                        "Content-Type, X-CSRF-TOKEN"));
        assertThat(allowed.statusCode()).isEqualTo(200);
        assertThat(allowed.headers().firstValue("Access-Control-Allow-Origin"))
                .hasValue("http://localhost:3000");
        assertThat(allowed.headers().firstValue("Access-Control-Allow-Credentials"))
                .hasValue("true");
        var blocked =
                send(
                        guest,
                        apiRequest("/admin/users")
                                .method("OPTIONS", HttpRequest.BodyPublishers.noBody())
                                .header("Origin", "https://evil.example")
                                .header("Access-Control-Request-Method", "GET"));
        assertThat(blocked.statusCode()).isEqualTo(403);
    }

    private HttpResponse<String> putRole(HttpClient client, long userId, String role)
            throws Exception {
        var csrf = csrf(client);
        return send(
                client,
                putRequest("/admin/users/" + userId + "/role", Map.of("role", role))
                        .header(csrf.header(), csrf.token()));
    }

    private long createAccount(String prefix, Account.Role role, boolean verified) {
        String email = prefix + "@example.test";
        createdEmails.add(email);
        return jdbc.sql(
                        """
                INSERT INTO account (email, password_hash, role, email_verified_at)
                VALUES (:email, :hash, :role, CASE WHEN :verified THEN now() ELSE NULL END)
                RETURNING id
                """)
                .param("email", email)
                .param("hash", passwords.encode(PASSWORD))
                .param("role", role.name())
                .param("verified", verified)
                .query(Long.class)
                .single();
    }

    private HttpClient browser() {
        var client = HttpClient.newBuilder().cookieHandler(new CookieManager()).build();
        clients.add(client);
        return client;
    }

    private HttpClient loggedInBrowser(String email) throws Exception {
        var client = browser();
        var csrf = csrf(client);
        var response =
                send(
                        client,
                        apiRequest("/auth/login")
                                .header("Content-Type", "application/json")
                                .header(csrf.header(), csrf.token())
                                .POST(
                                        HttpRequest.BodyPublishers.ofString(
                                                JSON.writeValueAsString(
                                                        Map.of(
                                                                "email",
                                                                email,
                                                                "password",
                                                                PASSWORD)))));
        assertThat(response.statusCode()).isEqualTo(204);
        return client;
    }

    private Csrf csrf(HttpClient client) throws Exception {
        var response = send(client, getRequest("/auth/csrf"));
        assertThat(response.statusCode()).isEqualTo(200);
        var body = JSON.readTree(response.body());
        return new Csrf(body.path("headerName").asText(), body.path("token").asText());
    }

    private HttpRequest.Builder getRequest(String path) {
        return apiRequest(path).GET();
    }

    private HttpRequest.Builder putRequest(String path, Object body) throws Exception {
        return apiRequest(path)
                .header("Content-Type", "application/json")
                .PUT(HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(body)));
    }

    private HttpRequest.Builder apiRequest(String path) {
        return HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1" + path))
                .timeout(Duration.ofSeconds(10));
    }

    private static HttpResponse<String> send(HttpClient client, HttpRequest.Builder request)
            throws Exception {
        return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    private static void awaitLatch(CountDownLatch latch) {
        try {
            assertThat(latch.await(5, TimeUnit.SECONDS)).isTrue();
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(exception);
        }
    }

    private static void assertProblem(HttpResponse<String> response, int status, String code) {
        assertThat(response.statusCode()).isEqualTo(status);
        assertThat(JSON.readTree(response.body()).path("code").asText()).isEqualTo(code);
    }

    private record Csrf(String header, String token) {}
}
