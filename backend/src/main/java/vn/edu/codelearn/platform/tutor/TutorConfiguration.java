package vn.edu.codelearn.platform.tutor;

import java.net.URI;
import java.time.Duration;
import java.util.Locale;
import java.util.Set;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.openai.OpenAiChatModel;
import org.springframework.ai.openai.OpenAiChatOptions;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.sql.init.dependency.DependsOnDatabaseInitialization;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;

@Configuration(proxyBeanMethods = false)
class TutorConfiguration {

    static final String OPENAI_BASE_URL = "https://api.openai.com/v1";
    private static final Set<String> LOOPBACK_HOSTS = Set.of("localhost", "127.0.0.1", "[::1]");

    @Bean
    @DependsOnDatabaseInitialization
    TutorSecretBox tutorSecretBox(
            @Value("${app.tutor.config-secret:}") String configured,
            @Value("${app.tutor.key-file:}") String location,
            Environment env,
            TutorConfigRepository repository) {
        if (env.matchesProfiles("worker")) return new TutorSecretBox("");
        return TutorKeyFile.open(
                configured,
                location,
                repository.load().map(TutorConfigRepository.StoredRow::apiKey).orElse(null));
    }

    @Bean
    @Profile("!e2e")
    TutorProvider tutorProvider(TutorConfigService configs) {
        return new DynamicTutorProvider(configs);
    }

    static TutorProvider chatProvider(String key, String model, String provider, String baseUrl) {
        return chatProvider(
                key, model, provider, baseUrl, SpringAiTutorProvider.DEFAULT_INSTRUCTIONS, 450, 15);
    }

    static TutorProvider chatProvider(
            String key,
            String model,
            String provider,
            String baseUrl,
            String systemPrompt,
            int maxOutputTokens,
            int timeoutSeconds) {
        if (key.isBlank() || model.isBlank()) {
            throw new IllegalArgumentException("Tutor requires TUTOR_API_KEY and TUTOR_MODEL");
        }
        var dialect = dialect(provider);
        var options =
                OpenAiChatOptions.builder()
                        .apiKey(key.strip())
                        .model(model.strip())
                        .baseUrl(endpoint(dialect, baseUrl))
                        .timeout(Duration.ofSeconds(Math.max(timeoutSeconds, 5)))
                        .maxRetries(0);
        switch (dialect) {
            case OPENAI -> options.maxCompletionTokens(maxOutputTokens).store(false);
            case AZURE_OPENAI -> options.maxCompletionTokens(maxOutputTokens);
            case OPENAI_COMPATIBLE -> options.maxTokens(maxOutputTokens);
        }
        var chatModel = OpenAiChatModel.builder().options(options.build()).build();
        return new SpringAiTutorProvider(ChatClient.builder(chatModel).build(), systemPrompt);
    }

    static Dialect dialect(String value) {
        try {
            return Dialect.valueOf(value.strip().toUpperCase(Locale.ROOT).replace('-', '_'));
        } catch (IllegalArgumentException exception) {
            throw new IllegalArgumentException(
                    "TUTOR_PROVIDER must select a supported API dialect");
        }
    }

    static String endpoint(Dialect dialect, String value) {
        String base = value == null ? "" : value.strip().replaceFirst("/+$", "");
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

    enum Dialect {
        OPENAI,
        AZURE_OPENAI,
        OPENAI_COMPATIBLE
    }
}
