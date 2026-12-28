package vn.edu.codelearn.platform.tutor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class SpringAiTutorProviderTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final TutorContextReader.Context CONTEXT =
            new TutorContextReader.Context(
                    "Python lesson", "So sánh hai giá trị.", "BEGINNER", null, "WRONG_ANSWER", 2);

    private final AtomicReference<Request> request = new AtomicReference<>();
    private final AtomicInteger calls = new AtomicInteger();
    private HttpServer server;
    private TutorProvider provider;
    private volatile int status = 200;
    private volatile String reply = completion("stop", "Start with a conditional.");

    @BeforeEach
    void start() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/chat/completions", this::respond);
        server.start();
        provider =
                TutorConfiguration.chatProvider(
                        "qa-only-key",
                        "test-model",
                        "openai",
                        "http://127.0.0.1:" + server.getAddress().getPort() + "/v1");
    }

    @AfterEach
    void stop() {
        if (server != null) {
            server.stop(0);
        }
    }

    @Test
    void sendsSeparateMessagesWithBoundedOptionsAndReturnsUsage() {
        var hint = provider.generate(CONTEXT, "Explain the {threshold}.");
        assertThat(hint).isEqualTo(new TutorProvider.Hint("Start with a conditional.", 20, 11));
        assertThat(request.get().method()).isEqualTo("POST");
        assertThat(request.get().authorization()).isEqualTo("Bearer qa-only-key");
        JsonNode body = request.get().body();
        assertThat(body.path("model").asString()).isEqualTo("test-model");
        assertThat(body.path("store").asBoolean(true)).isFalse();
        assertThat(body.path("max_completion_tokens").asInt()).isEqualTo(450);
        assertThat(body.path("messages").path(0).path("role").asString()).isEqualTo("system");
        assertThat(body.path("messages").path(1).path("role").asString()).isEqualTo("user");
        String payload = body.path("messages").path(1).path("content").asString();
        var user = JSON.readTree(payload);
        assertThat(user.path("placementLevel").asString()).isEqualTo("BEGINNER");
        assertThat(user.path("question").asString()).isEqualTo("Explain the {threshold}.");
        assertThat(user.path("hintLevel").asInt()).isEqualTo(2);
        assertThat(user.path("lessonExcerpt").asString()).isEqualTo("So sánh hai giá trị.");
        assertThat(user.path("latestVerdict").asString()).isEqualTo("WRONG_ANSWER");
        assertThat(body.hasNonNull("tools")).isFalse();
    }

    @Test
    void boundsSlowProviderAndDoesNotRetry() {
        var release = new CountDownLatch(1);
        server.createContext(
                "/slow/v1/chat/completions",
                exchange -> {
                    calls.incrementAndGet();
                    try (exchange) {
                        exchange.getRequestBody().readAllBytes();
                        release.await(12, TimeUnit.SECONDS);
                    } catch (InterruptedException interrupted) {
                        Thread.currentThread().interrupt();
                    }
                });
        var slow =
                TutorConfiguration.chatProvider(
                        "qa-only-key",
                        "test-model",
                        "openai",
                        "http://127.0.0.1:" + server.getAddress().getPort() + "/slow/v1",
                        "Give a hint.",
                        450,
                        5);
        long start = System.nanoTime();
        try {
            assertThatThrownBy(() -> slow.generate(CONTEXT, "A question"))
                    .isInstanceOf(TutorProvider.Unavailable.class);
            assertThat(TimeUnit.NANOSECONDS.toSeconds(System.nanoTime() - start))
                    .isBetween(4L, 10L);
            assertThat(calls.get()).isEqualTo(1);
        } finally {
            release.countDown();
        }
    }

    @Test
    void doesNotRepeatFailedProviderRequestOrExposeDiagnostics() {
        status = 503;
        reply = "{\"error\":{\"message\":\"private upstream detail\"}}";
        assertThatThrownBy(() -> provider.generate(CONTEXT, "A question"))
                .isInstanceOf(TutorProvider.Unavailable.class)
                .hasMessage("Tutor provider unavailable");
        assertThat(calls.get()).isEqualTo(1);
    }

    @Test
    void configuresCompatibleProviderWithoutOpenAiSpecificFields() {
        var custom =
                TutorConfiguration.chatProvider(
                        "qa-only-key",
                        "custom-model",
                        "openai-compatible",
                        "http://127.0.0.1:" + server.getAddress().getPort() + "/v1/");
        custom.generate(CONTEXT, "A question");
        var body = request.get().body();
        assertThat(body.path("model").asString()).isEqualTo("custom-model");
        assertThat(body.path("max_tokens").asInt()).isEqualTo(450);
        assertThat(body.hasNonNull("max_completion_tokens")).isFalse();
        assertThat(body.hasNonNull("store")).isFalse();
    }

    @Test
    void supportsVersionedPathLikeZaiAndCustomSystemPromptAndTokens() {
        server.createContext("/api/paas/v4/chat/completions", this::respond);
        var zai =
                TutorConfiguration.chatProvider(
                        "zai-fixture-key",
                        "glm-5.3",
                        "openai-compatible",
                        "http://127.0.0.1:" + server.getAddress().getPort() + "/api/paas/v4",
                        "Chỉ hướng dẫn từng bước ngắn gọn.",
                        1024,
                        25);
        zai.generate(CONTEXT, "Giải thích hàm đệ quy");
        var body = request.get().body();
        assertThat(request.get().authorization()).isEqualTo("Bearer zai-fixture-key");
        assertThat(body.path("model").asString()).isEqualTo("glm-5.3");
        assertThat(body.path("max_tokens").asInt()).isEqualTo(1024);
        assertThat(body.path("messages").path(0).path("content").asString())
                .isEqualTo("Chỉ hướng dẫn từng bước ngắn gọn.");
    }

    @Test
    void sendsAzureDeploymentNameAndKeyToV1ChatPath() {
        server.createContext("/openai/v1/chat/completions", this::respond);
        var azure =
                TutorConfiguration.chatProvider(
                        "azure-fixture",
                        "deployment-name",
                        "azure-openai",
                        "http://127.0.0.1:" + server.getAddress().getPort() + "/openai/v1");
        azure.generate(CONTEXT, "A question");
        assertThat(request.get().authorization()).isEqualTo("Bearer azure-fixture");
        assertThat(request.get().body().path("model").asString()).isEqualTo("deployment-name");
        assertThat(request.get().body().path("max_completion_tokens").asInt()).isEqualTo(450);
        assertThat(request.get().body().hasNonNull("store")).isFalse();
    }

    @Test
    void rejectsMissingAndInsecureProviderConfiguration() {
        assertThatThrownBy(
                        () ->
                                TutorConfiguration.chatProvider(
                                        "fixture", "model", "openai-compatible", ""))
                .hasMessageContaining("TUTOR_API_BASE_URL");
        assertThatThrownBy(
                        () ->
                                TutorConfiguration.chatProvider(
                                        "fixture",
                                        "model",
                                        "azure-openai",
                                        "https://example.test/v1"))
                .hasMessageContaining("TUTOR_API_BASE_URL");
        assertThatThrownBy(
                        () ->
                                TutorConfiguration.chatProvider(
                                        "fixture",
                                        "model",
                                        "openai-compatible",
                                        "http://example.test/v1"))
                .hasMessageContaining("TUTOR_API_BASE_URL");
    }

    @Test
    void rejectsIncompleteReplyAndCapsCompletedText() {
        reply = completion("length", "partial");
        assertThatThrownBy(() -> provider.generate(CONTEXT, "A question"))
                .isInstanceOf(TutorProvider.Unavailable.class);
        reply = completion("stop", "x".repeat(3000));
        assertThat(provider.generate(CONTEXT, "A question").text()).hasSize(2500);
    }

    @Test
    void streamsTextWithoutTreatingPartialResponsesAsComplete() {
        reply =
                """
                data: {"id":"chatcmpl-test","created":1,"object":"chat.completion.chunk","model":"test-model","choices":[{"index":0,"delta":{"role":"assistant","content":"Thử "},"finish_reason":null}]}

                data: {"id":"chatcmpl-test","created":1,"object":"chat.completion.chunk","model":"test-model","choices":[{"index":0,"delta":{"content":"lại"},"finish_reason":"stop"}]}

                data: [DONE]

                """;
        var chunks = new java.util.ArrayList<String>();
        var hint = provider.stream(CONTEXT, "Test", chunks::add);
        assertThat(chunks).containsExactly("Thử ", "lại");
        assertThat(hint.text()).isEqualTo("Thử lại");
        reply = reply.replace("stop", "length");
        assertThatThrownBy(() -> provider.stream(CONTEXT, "Test", chunks::add))
                .isInstanceOf(TutorProvider.Unavailable.class);
    }

    @Test
    void refusesUnprotectedStorage() {
        assertThatThrownBy(() -> new TutorSecretBox("").encrypt("fixture"))
                .isInstanceOf(vn.edu.codelearn.platform.common.ApiException.class);
    }

    private void respond(HttpExchange exchange) throws IOException {
        try (exchange) {
            calls.incrementAndGet();
            request.set(
                    new Request(
                            exchange.getRequestMethod(),
                            exchange.getRequestHeaders().getFirst("Authorization"),
                            JSON.readTree(exchange.getRequestBody().readAllBytes())));
            byte[] bytes = reply.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders()
                    .set(
                            "Content-Type",
                            reply.startsWith("data:") ? "text/event-stream" : "application/json");
            exchange.sendResponseHeaders(status, bytes.length);
            exchange.getResponseBody().write(bytes);
        }
    }

    private String completion(String finishReason, String content) {
        return """
                {"id":"chatcmpl-test","object":"chat.completion","created":1,"model":"test-model",
                 "choices":[{"index":0,"message":{"role":"assistant","content":"%s"},"finish_reason":"%s"}],
                 "usage":{"prompt_tokens":20,"completion_tokens":11,"total_tokens":31}}
                """
                .formatted(content, finishReason);
    }

    record Request(String method, String authorization, JsonNode body) {}
}
