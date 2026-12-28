package vn.edu.codelearn.platform.tutor;

final class DynamicTutorProvider implements TutorProvider {

    private final TutorConfigService configs;
    private volatile CachedClient cache;

    DynamicTutorProvider(TutorConfigService configs) {
        this.configs = configs;
    }

    boolean isReady() {
        var config = configs.resolve();
        return config.enabled() && config.isClientConfigured();
    }

    @Override
    public Hint generate(TutorContextReader.Context context, String question) {
        var config = configs.resolve();
        if (!config.enabled() || !config.isClientConfigured()) {
            throw new Unavailable();
        }
        return clientFor(config).generate(context, question);
    }

    @Override
    public Hint stream(
            TutorContextReader.Context context,
            String question,
            java.util.function.Consumer<String> sink) {
        var config = configs.resolve();
        if (!config.enabled() || !config.isClientConfigured()) throw new Unavailable();
        return clientFor(config).stream(context, question, sink);
    }

    private TutorProvider clientFor(TutorConfigService.ResolvedConfig config) {
        var fingerprint = config.fingerprint();
        var current = cache;
        if (current != null && current.fingerprint().equals(fingerprint)) {
            return current.provider();
        }
        synchronized (this) {
            current = cache;
            if (current != null && current.fingerprint().equals(fingerprint)) {
                return current.provider();
            }
            var built =
                    TutorConfiguration.chatProvider(
                            config.apiKey(),
                            config.model(),
                            config.dialect().name(),
                            config.apiBaseUrl(),
                            config.systemPrompt(),
                            config.maxOutputTokens(),
                            config.requestTimeoutSeconds());
            cache = new CachedClient(fingerprint, built);
            return built;
        }
    }

    private record CachedClient(
            TutorConfigService.Fingerprint fingerprint, TutorProvider provider) {}
}
