package vn.edu.codelearn.platform.tutor;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

/** Test-only provider. Never included in the production backend image. */
@Configuration(proxyBeanMethods = false)
@Profile("e2e")
public class E2eTutorConfiguration {

    @Bean
    TutorProvider fixtureTutorProvider() {
        return (context, question) -> {
            if (question.contains("[fixture:provider-unavailable]")) {
                throw new TutorProvider.Unavailable();
            }
            return new TutorProvider.Hint(
                    "Gợi ý kiểm thử cho bài " + context.lessonTitle()
                            + ". Hãy thử một ví dụ nhỏ rồi so sánh kết quả. " + question,
                    12,
                    20);
        };
    }
}
