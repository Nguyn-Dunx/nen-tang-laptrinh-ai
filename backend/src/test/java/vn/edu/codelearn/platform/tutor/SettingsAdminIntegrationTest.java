package vn.edu.codelearn.platform.tutor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@EnabledIfEnvironmentVariable(named = "TEST_DB_URL", matches = "jdbc:postgresql:.+")
@SpringBootTest(
        properties = {
            "spring.datasource.url=${TEST_DB_URL}",
            "spring.datasource.username=${TEST_DB_USER}",
            "spring.datasource.password=${TEST_DB_PASSWORD}",
            "app.auth.require-verified-email=true",
            "app.tutor.config-secret=test-only-tutor-secret"
        })
@ActiveProfiles("dev")
@AutoConfigureMockMvc
class SettingsAdminIntegrationTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private final String suffix = UUID.randomUUID().toString().substring(0, 8);
    private String adminEmail;
    private String learnerEmail;
    private HttpServer aiServer;

    @Autowired private MockMvc mvc;
    @Autowired private JdbcClient jdbc;

    @BeforeEach
    void setupAccounts() {
        adminEmail = insertAccount("settings-admin-" + suffix + "@example.test", "ADMIN");
        learnerEmail = insertAccount("settings-learner-" + suffix + "@example.test", "LEARNER");
    }

    @AfterEach
    void cleanup() {
        if (aiServer != null) {
            aiServer.stop(0);
        }
        jdbc.sql(
                        "DELETE FROM config_audit_log WHERE actor_id IN (SELECT id FROM account WHERE email IN (:a, :b))")
                .param("a", adminEmail)
                .param("b", learnerEmail)
                .update();
        jdbc.sql(
                        "UPDATE tutor_config SET enabled = NULL, provider = NULL, api_base_url = NULL, model = NULL, api_key = NULL, system_prompt = NULL, max_per_minute = NULL, max_per_user_day = NULL, max_total_per_day = NULL, max_output_tokens = NULL, request_timeout_seconds = NULL, tier2_threshold = NULL, tier3_threshold = NULL, solution_unlock_threshold = NULL, updated_by = NULL WHERE id = 1")
                .update();
        jdbc.sql("UPDATE sandbox_limit_config SET value_int = 2000 WHERE key = 'time_limit_ms'")
                .update();
        jdbc.sql("DELETE FROM account WHERE email IN (:a, :b)")
                .param("a", adminEmail)
                .param("b", learnerEmail)
                .update();
    }

    @Test
    void rejectsNonAdminAndInvalidUrlsOnTutorSettings() throws Exception {
        mvc.perform(get("/api/v1/admin/settings/tutor")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/admin/settings/tutor").with(user(learnerEmail).roles("LEARNER")))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/admin/settings/sandbox").with(user(learnerEmail).roles("LEARNER")))
                .andExpect(status().isForbidden());

        String badUrl =
                tutorPayload(
                        true,
                        "OPENAI_COMPATIBLE",
                        "http://evil.example/v1",
                        "m",
                        "nvapi-1234567890",
                        false,
                        2,
                        4,
                        6);
        mvc.perform(
                        put("/api/v1/admin/settings/tutor")
                                .with(user(adminEmail).roles("ADMIN"))
                                .with(csrf())
                                .contentType("application/json")
                                .content(badUrl))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("TUTOR_CONFIG_INVALID"));
    }

    @Test
    void updatesTutorConfigMasksKeyTestsLiveConnectionAndClearKey() throws Exception {
        aiServer = startFakeAiServer();
        String baseUrl = "http://127.0.0.1:" + aiServer.getAddress().getPort() + "/v1";
        String body =
                tutorPayload(
                        true,
                        "OPENAI_COMPATIBLE",
                        baseUrl,
                        "nvidia/nemotron-3-ultra-550b-a55b",
                        "nvapi-secret-value-9876",
                        false,
                        3,
                        5,
                        7);
        mvc.perform(
                        put("/api/v1/admin/settings/tutor")
                                .with(user(adminEmail).roles("ADMIN"))
                                .with(csrf())
                                .contentType("application/json")
                                .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.apiKeySource").value("DATABASE"))
                .andExpect(jsonPath("$.apiKeyMasked").value("nvapi-••••9876"))
                .andExpect(jsonPath("$.tier2Threshold").value(3));
        assertThat(
                        jdbc.sql("SELECT api_key FROM tutor_config WHERE id = 1")
                                .query(String.class)
                                .single())
                .startsWith("enc:v1:");
        verifyTestProbeAndHint(baseUrl);
    }

    private void verifyTestProbeAndHint(String baseUrl) throws Exception {
        mvc.perform(
                        post("/api/v1/admin/settings/tutor/test")
                                .with(user(adminEmail).roles("ADMIN"))
                                .with(csrf())
                                .contentType("application/json")
                                .content(
                                        "{\"provider\":\"OPENAI_COMPATIBLE\",\"apiBaseUrl\":\""
                                                + baseUrl
                                                + "\",\"model\":\"nvidia/nemotron-3-ultra-550b-a55b\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ok").value(true))
                .andExpect(jsonPath("$.replyPreview").value("OK"));
        String hintJson =
                mvc.perform(
                                post("/api/v1/tutor/hints")
                                        .with(user(learnerEmail))
                                        .with(csrf())
                                        .contentType("application/json")
                                        .content(
                                                "{\"courseSlug\":\"python-co-ban\",\"lessonSlug\":\"dieu-kien\",\"question\":\"Giải thích if?\"}"))
                        .andExpect(status().isOk())
                        .andExpect(jsonPath("$.answer").value("OK"))
                        .andReturn()
                        .getResponse()
                        .getContentAsString();
        long interactionId = JSON.readTree(hintJson).path("interactionId").asLong();
        jdbc.sql("DELETE FROM tutor_interaction WHERE id = :id")
                .param("id", interactionId)
                .update();
    }

    private org.springframework.test.web.servlet.ResultActions save(
            String url, String key, boolean clear, boolean enabled) throws Exception {
        return mvc.perform(
                put("/api/v1/admin/settings/tutor")
                        .with(user(adminEmail).roles("ADMIN"))
                        .with(csrf())
                        .contentType("application/json")
                        .content(
                                tutorPayload(
                                        enabled,
                                        "OPENAI_COMPATIBLE",
                                        url,
                                        "demo",
                                        key,
                                        clear,
                                        2,
                                        4,
                                        6)));
    }

    @Test
    void bindsStoredCredentialsToProviderAndEndpoint() throws Exception {
        String original = "https://example.test/v1";
        String other = "https://other.example.test/v1";
        String key = UUID.randomUUID().toString();
        String response =
                save(original, key, false, true)
                        .andExpect(status().isOk())
                        .andExpect(jsonPath("$.keyProtection").value("ENCRYPTED"))
                        .andReturn()
                        .getResponse()
                        .getContentAsString();
        assertThat(response).doesNotContain(key);
        save(other, "", false, true)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("TUTOR_NEW_KEY_REQUIRED"));
        save(other, "", false, false).andExpect(status().isBadRequest());
        for (String pair : new String[] {"OPENAI_COMPATIBLE " + other, "OPENAI " + original}) {
            String[] target = pair.split(" ");
            mvc.perform(
                            post("/api/v1/admin/settings/tutor/test")
                                    .with(user(adminEmail).roles("ADMIN"))
                                    .with(csrf())
                                    .contentType("application/json")
                                    .content(
                                            JSON.writeValueAsString(
                                                    new TutorAdminViews.TestConnectionRequest(
                                                            target[0], target[1], "demo", ""))))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("TUTOR_NEW_KEY_REQUIRED"));
        }
        save(original + "/", "", false, true)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.apiKeyMasked").value(TutorSecretBox.mask(key)));
        save(other, UUID.randomUUID().toString(), false, true).andExpect(status().isOk());
        save(other, "", true, false)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasApiKey").value(false));
    }

    @Test
    void cannotOverwriteAnUnreadableKey() throws Exception {
        jdbc.sql("UPDATE tutor_config SET api_key='enc:v1:AA==' WHERE id=1").update();
        mvc.perform(get("/api/v1/admin/settings/tutor").with(user(adminEmail).roles("ADMIN")))
                .andExpect(jsonPath("$.keyProtection").value("RECOVERY_REQUIRED"))
                .andExpect(jsonPath("$.hasApiKey").value(false));
        save("https://example.test/v1", "replacement", false, true)
                .andExpect(status().isConflict());
        save("https://example.test/v1", "", true, false).andExpect(status().isConflict());
        assertThat(
                        jdbc.sql("SELECT api_key FROM tutor_config WHERE id=1")
                                .query(String.class)
                                .single())
                .isEqualTo("enc:v1:AA==");
    }

    @Test
    void upgradesLegacyKeyOnSave() throws Exception {
        String key = UUID.randomUUID().toString();
        jdbc.sql(
                        "UPDATE tutor_config SET api_key=?, provider='OPENAI_COMPATIBLE', api_base_url='https://example.test/v1' WHERE id=1")
                .param(key)
                .update();
        save("https://example.test/v1", "", false, true)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.keyProtection").value("ENCRYPTED"));
        assertThat(
                        jdbc.sql("SELECT api_key FROM tutor_config WHERE id=1")
                                .query(String.class)
                                .single())
                .startsWith("enc:v1:");
    }

    @Test
    void optionalClearFlagDefaultsToFalse() throws Exception {
        String body =
                tutorPayload(
                                false,
                                "OPENAI",
                                "https://api.openai.com/v1",
                                "fixture",
                                UUID.randomUUID().toString(),
                                false,
                                2,
                                4,
                                6)
                        .replace("\"clearApiKey\": false,", "");
        assertThat(body).doesNotContain("clearApiKey");
        mvc.perform(
                        put("/api/v1/admin/settings/tutor")
                                .with(user(adminEmail).roles("ADMIN"))
                                .with(csrf())
                                .contentType("application/json")
                                .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.keyProtection").value("ENCRYPTED"));
        save("", UUID.randomUUID().toString(), false, false).andExpect(status().isBadRequest());
    }

    @Test
    void readsAndValidatesSandboxLimitUpdates() throws Exception {
        mvc.perform(get("/api/v1/admin/settings/sandbox").with(user(adminEmail).roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.limits.length()").value(21))
                .andExpect(jsonPath("$.limits[16].key").value("trial_rate_max"))
                .andExpect(jsonPath("$.limits[17].key").value("trial_rate_window_seconds"))
                .andExpect(jsonPath("$.limits[18].key").value("trial_max_tests"))
                .andExpect(jsonPath("$.limits[19].key").value("trial_max_pending_per_user"))
                .andExpect(jsonPath("$.limits[20].key").value("trial_retention_hours"));

        mvc.perform(
                        put("/api/v1/admin/settings/sandbox")
                                .with(user(adminEmail).roles("ADMIN"))
                                .with(csrf())
                                .contentType("application/json")
                                .content(
                                        "{\"limits\":[{\"key\":\"time_limit_ms\",\"value\":6000},{\"key\":\"wall_time_limit_ms\",\"value\":3000}]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("SANDBOX_LIMIT_INVALID"));

        mvc.perform(
                        put("/api/v1/admin/settings/sandbox")
                                .with(user(adminEmail).roles("ADMIN"))
                                .with(csrf())
                                .contentType("application/json")
                                .content(
                                        "{\"limits\":[{\"key\":\"time_limit_ms\",\"value\":2500}]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recentChanges[0].summary").exists());
    }

    private HttpServer startFakeAiServer() throws IOException {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext(
                "/v1/chat/completions",
                exchange -> {
                    try (exchange) {
                        JsonNode req = JSON.readTree(exchange.getRequestBody().readAllBytes());
                        String auth = exchange.getRequestHeaders().getFirst("Authorization");
                        byte[] payload =
                                ("Bearer nvapi-secret-value-9876".equals(auth)
                                                ? "{\"id\":\"1\",\"object\":\"chat.completion\",\"created\":1,\"model\":\""
                                                        + req.path("model").asString()
                                                        + "\",\"choices\":[{\"index\":0,\"message\":{\"role\":\"assistant\",\"content\":\"OK\"},\"finish_reason\":\"stop\"}],\"usage\":{\"prompt_tokens\":5,\"completion_tokens\":2,\"total_tokens\":7}}"
                                                : "{\"error\":{\"message\":\"bad key\"}}")
                                        .getBytes(StandardCharsets.UTF_8);
                        int code = "Bearer nvapi-secret-value-9876".equals(auth) ? 200 : 401;
                        exchange.getResponseHeaders().set("Content-Type", "application/json");
                        exchange.sendResponseHeaders(code, payload.length);
                        exchange.getResponseBody().write(payload);
                    }
                });
        server.start();
        return server;
    }

    private String insertAccount(String email, String role) {
        jdbc.sql(
                        """
                INSERT INTO account (email, password_hash, role, email_verified_at)
                VALUES (:email, 'test-only', :role, CURRENT_TIMESTAMP)
                """)
                .param("email", email)
                .param("role", role)
                .update();
        return email;
    }

    private String tutorPayload(
            boolean enabled,
            String provider,
            String baseUrl,
            String model,
            String apiKey,
            boolean clearKey,
            int tier2,
            int tier3,
            int unlock) {
        return """
                {
                  "enabled": %s,
                  "provider": "%s",
                  "apiBaseUrl": "%s",
                  "model": "%s",
                  "apiKey": "%s",
                  "clearApiKey": %s,
                  "systemPrompt": "Bạn là gia sư AI ngắn gọn.",
                  "maxPerMinute": 10,
                  "maxPerUserDay": 40,
                  "maxTotalPerDay": 200,
                  "maxOutputTokens": 1024,
                  "requestTimeoutSeconds": 30,
                  "tier2Threshold": %d,
                  "tier3Threshold": %d,
                  "solutionUnlockThreshold": %d
                }
                """
                .formatted(
                        enabled, provider, baseUrl, model, apiKey, clearKey, tier2, tier3, unlock);
    }
}
