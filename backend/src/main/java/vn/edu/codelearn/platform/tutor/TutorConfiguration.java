package vn.edu.codelearn.platform.tutor;

import java.time.Duration;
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

    @Bean
    TutorProvider tutorProvider(
            @Value("${app.tutor.openai-key}") String key,
            @Value("${app.tutor.model}") String model) {
        if (key.isBlank() || model.isBlank()) {
            throw new IllegalArgumentException("Tutor requires OPENAI_API_KEY and OPENAI_MODEL");
        }
        return openAi(key, model, "https://api.openai.com/v1");
    }

    static TutorProvider openAi(String key, String model, String endpoint) {
        var options =
                OpenAiChatOptions.builder()
                        .apiKey(key)
                        .model(model)
                        .baseUrl(endpoint)
                        .timeout(Duration.ofSeconds(15))
                        .maxRetries(0)
                        .maxCompletionTokens(450)
                        .store(false)
                        .build();
        var chatModel = OpenAiChatModel.builder().options(options).build();
        return new SpringAiTutorProvider(ChatClient.builder(chatModel).build());
    }
}
