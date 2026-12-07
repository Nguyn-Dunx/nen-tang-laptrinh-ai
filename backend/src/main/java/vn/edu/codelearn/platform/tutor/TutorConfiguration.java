package vn.edu.codelearn.platform.tutor;

import java.net.URI;
import java.time.Duration;
import java.util.Locale;
import java.util.Set;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.openai.OpenAiChatModel;
import org.springframework.ai.openai.OpenAiChatOptions;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "app.tutor.enabled", havingValue = "true")
class TutorConfiguration {

    private static final String OPENAI_BASE_URL = "https://api.openai.com/v1";
    private static final Set<String> LOOPBACK_HOSTS = Set.of("localhost", "127.0.0.1", "[::1]");

    @Bean
    TutorProvider tutorProvider(
            @Value("${app.tutor.api-key}") String key,
            @Value("${app.tutor.model}") String model,
            @Value("${app.tutor.provider}") String provider,
            @Value("${app.tutor.api-base-url}") String baseUrl) {
        return chatProvider(key, model, provider, baseUrl);
    }

    static TutorProvider chatProvider(String key, String model, String provider, String baseUrl) {
        if (key.isBlank() || model.isBlank()) {
            throw new IllegalArgumentException("Tutor requires TUTOR_API_KEY and TUTOR_MODEL");
        }
        var dialect = dialect(provider);
        var options =
                OpenAiChatOptions.builder()
                        .apiKey(key.strip())
                        .model(model.strip())
                        .baseUrl(endpoint(dialect, baseUrl))
                        .timeout(Duration.ofSeconds(15))
                        .maxRetries(0);
        switch (dialect) {
            case OPENAI -> options.maxCompletionTokens(450).store(false);
            case AZURE_OPENAI -> options.maxCompletionTokens(450);
            case OPENAI_COMPATIBLE -> options.maxTokens(450);
        }
        var chatModel = OpenAiChatModel.builder().options(options.build()).build();
        return new SpringAiTutorProvider(ChatClient.builder(chatModel).build());
    }

    private static Dialect dialect(String value) {
        try {
            return Dialect.valueOf(value.strip().toUpperCase(Locale.ROOT).replace('-', '_'));
        } catch (IllegalArgumentException exception) {
            throw new IllegalArgumentException(
                    "TUTOR_PROVIDER must select a supported API dialect");
        }
    }

    private static String endpoint(Dialect dialect, String value) {
        String base = value.strip().replaceFirst("/+$", "");
        if (base.isEmpty() && dialect == Dialect.OPENAI) {
            return OPENAI_BASE_URL;
        }
        try {
            var uri = URI.create(base);
            if (validBase(uri)
                    && (dialect != Dialect.AZURE_OPENAI || uri.getPath().endsWith("/openai/v1"))) {
                return base;
            }
        } catch (IllegalArgumentException exception) {
            // Report the invalid setting without including configured values.
        }
        throw new IllegalArgumentException(
                "TUTOR_API_BASE_URL must be a supported chat API base URL");
    }

    private static boolean validBase(URI uri) {
        if (uri.getHost() == null
                || uri.getUserInfo() != null
                || uri.getQuery() != null
                || uri.getFragment() != null) {
            return false;
        }
        boolean secure =
                "https".equalsIgnoreCase(uri.getScheme())
                        || ("http".equalsIgnoreCase(uri.getScheme())
                                && LOOPBACK_HOSTS.contains(uri.getHost()));
        return secure && !uri.getPath().endsWith("/chat/completions");
    }

    private enum Dialect {
        OPENAI,
        AZURE_OPENAI,
        OPENAI_COMPATIBLE
    }
}
