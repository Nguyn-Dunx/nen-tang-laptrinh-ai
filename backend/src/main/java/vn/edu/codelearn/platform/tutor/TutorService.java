package vn.edu.codelearn.platform.tutor;

import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.identity.CurrentUser;

@Service
class TutorService {

    private final CurrentUser currentUser;
    private final ObjectProvider<TutorProvider> providers;
    private final TutorConfigService configs;
    private final TutorContextReader contexts;
    private final TutorQuota quota;
    private final TutorInteractionRepository interactions;
    private final MeterRegistry metrics;

    TutorService(
            CurrentUser currentUser,
            ObjectProvider<TutorProvider> providers,
            TutorConfigService configs,
            TutorContextReader contexts,
            TutorQuota quota,
            TutorInteractionRepository interactions,
            MeterRegistry metrics) {
        this.currentUser = currentUser;
        this.providers = providers;
        this.configs = configs;
        this.contexts = contexts;
        this.quota = quota;
        this.interactions = interactions;
        this.metrics = metrics;
    }

    TutorViews.Hint hint(TutorViews.Request request) {
        return hint(request, null);
    }

    TutorViews.Hint hint(TutorViews.Request request, java.util.function.Consumer<String> sink) {
        long userId = currentUser.idForRestrictedAction();
        var provider = activeProvider();
        var context = contexts.read(userId, request);
        var reservation = quota.reserve(userId);
        var timer = Timer.start(metrics);
        long started = System.nanoTime();
        try {
            String question = TutorText.redact(request.question());
            var result =
                    sink == null
                            ? provider.generate(context, question)
                            : provider.stream(context, question, sink);
            int latencyMs = elapsedMillis(started);
            metrics.counter("codelearn.tutor.tokens", "kind", "input")
                    .increment(result.inputTokens());
            metrics.counter("codelearn.tutor.tokens", "kind", "output")
                    .increment(result.outputTokens());
            timer.stop(metrics.timer("codelearn.tutor.provider", "outcome", "success"));
            long interactionId =
                    interactions.recordSuccess(
                            userId,
                            request,
                            context.hintLevel(),
                            result.inputTokens(),
                            result.outputTokens(),
                            latencyMs);
            return new TutorViews.Hint(interactionId, result.text(), context.hintLevel());
        } catch (TutorProvider.Unavailable exception) {
            quota.refund(reservation);
            interactions.recordProviderError(
                    userId, request, context.hintLevel(), elapsedMillis(started));
            timer.stop(metrics.timer("codelearn.tutor.provider", "outcome", "failure"));
            throw new ApiException(HttpStatus.BAD_GATEWAY, "TUTOR_PROVIDER_UNAVAILABLE");
        }
    }

    TutorViews.FeedbackResponse submitFeedback(
            long interactionId, TutorViews.FeedbackRequest input) {
        long userId = currentUser.idForRestrictedAction();
        boolean updated =
                interactions.updateFeedback(interactionId, userId, input.feedback().name());
        if (!updated) {
            throw new ApiException(HttpStatus.NOT_FOUND, "TUTOR_INTERACTION_NOT_FOUND");
        }
        return new TutorViews.FeedbackResponse(interactionId, input.feedback());
    }

    boolean available() {
        return configuredProvider() != null;
    }

    private TutorProvider configuredProvider() {
        var provider = providers.getIfAvailable();
        if (provider == null || configs.resolve().explicitlyDisabled()) return null;
        return provider instanceof DynamicTutorProvider dynamic && !dynamic.isReady()
                ? null
                : provider;
    }

    private TutorProvider activeProvider() {
        var provider = configuredProvider();
        if (provider == null) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "TUTOR_UNAVAILABLE");
        }
        return provider;
    }

    private static int elapsedMillis(long startedNanos) {
        return (int)
                Math.min(
                        Integer.MAX_VALUE,
                        Math.max(0L, (System.nanoTime() - startedNanos) / 1_000_000L));
    }
}
