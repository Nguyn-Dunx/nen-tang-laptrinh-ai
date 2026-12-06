package vn.edu.codelearn.platform.tutor;

import java.net.http.HttpClient;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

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
        var http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();
        var factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(Duration.ofSeconds(15));
        var client =
                RestClient.builder()
                        .requestFactory(factory)
                        .baseUrl("https://api.openai.com")
                        .defaultHeaders(headers -> headers.setBearerAuth(key))
                        .build();
        return new OpenAiTutorProvider(client, model);
    }
}
