package vn.edu.codelearn.platform.tutor;

import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import java.util.regex.Pattern;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.identity.CurrentUser;

@Service
class TutorService {

    private static final Pattern EMAIL =
            Pattern.compile("(?i)[a-z0-9._%+\\-]+@[a-z0-9.\\-]+\\.[a-z]{2,}");

    private final CurrentUser currentUser;
    private final TutorContextReader contexts;
    private final TutorQuota quota;
    private final ObjectProvider<TutorProvider> providers;
    private final MeterRegistry metrics;

    TutorService(
            CurrentUser currentUser,
            TutorContextReader contexts,
            TutorQuota quota,
            ObjectProvider<TutorProvider> providers,
            MeterRegistry metrics) {
        this.currentUser = currentUser;
        this.contexts = contexts;
        this.quota = quota;
        this.providers = providers;
        this.metrics = metrics;
    }

    TutorViews.Hint hint(TutorViews.Request request) {
        long userId = currentUser.idForRestrictedAction();
        var provider = providers.getIfAvailable();
        if (provider == null) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "TUTOR_UNAVAILABLE");
        }
        var context = contexts.read(userId, request);
        var reservation = quota.reserve(userId);
        var timer = Timer.start(metrics);
        try {
            String question = EMAIL.matcher(request.question().strip()).replaceAll("[email]");
            var result = provider.generate(context, question);
            metrics.counter("codelearn.tutor.tokens", "kind", "input")
                    .increment(result.inputTokens());
            metrics.counter("codelearn.tutor.tokens", "kind", "output")
                    .increment(result.outputTokens());
            timer.stop(metrics.timer("codelearn.tutor.provider", "outcome", "success"));
            return new TutorViews.Hint(result.text(), context.hintLevel());
        } catch (TutorProvider.Unavailable exception) {
            quota.refund(reservation);
            timer.stop(metrics.timer("codelearn.tutor.provider", "outcome", "failure"));
            throw new ApiException(HttpStatus.BAD_GATEWAY, "TUTOR_PROVIDER_UNAVAILABLE");
        }
    }
}
