package vn.edu.codelearn.platform.identity;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import org.springframework.context.annotation.Lazy;
import org.springframework.core.env.Environment;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.oauth2.client.CommonOAuth2Provider;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;
import org.springframework.security.oauth2.client.web.HttpSessionOAuth2AuthorizedClientRepository;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;

@RestController
public class SocialLogin {
    private final List<ClientRegistration> registrations;
    private final ExternalAccounts accounts;
    private final HttpSessionOAuth2AuthorizedClientRepository clients =
            new HttpSessionOAuth2AuthorizedClientRepository();
    private final SecurityContextRepository contexts;

    SocialLogin(
            Environment env,
            @Lazy ExternalAccounts accounts,
            @Lazy SecurityContextRepository contexts) {
        this.accounts = accounts;
        this.contexts = contexts;
        registrations =
                List.of(CommonOAuth2Provider.GOOGLE, CommonOAuth2Provider.GITHUB).stream()
                        .filter(
                                p ->
                                        !setting(env, p, "ID").isBlank()
                                                && !setting(env, p, "SECRET").isBlank())
                        .map(p -> registration(env, p))
                        .toList();
    }

    private static String setting(Environment env, CommonOAuth2Provider provider, String field) {
        return env.getProperty("OAUTH_" + provider.name() + "_CLIENT_" + field, "").strip();
    }

    private static ClientRegistration registration(Environment env, CommonOAuth2Provider provider) {
        String id = provider.name().toLowerCase(Locale.ROOT);
        String base = env.getRequiredProperty("OAUTH_PUBLIC_ORIGIN");
        URI origin = URI.create(base);
        if (origin.getHost() == null
                || origin.getUserInfo() != null
                || !origin.getPath().isEmpty()
                || origin.getQuery() != null
                || origin.getFragment() != null
                || !("https".equals(origin.getScheme())
                        || ("http".equals(origin.getScheme())
                                && "127.0.0.1".equals(origin.getHost()))))
            throw new IllegalArgumentException("Invalid OAUTH_PUBLIC_ORIGIN");
        var builder =
                provider.getBuilder(id)
                        .clientId(setting(env, provider, "ID"))
                        .clientSecret(setting(env, provider, "SECRET"))
                        .redirectUri(base + "/api/v1/auth/callback/{registrationId}");
        if (provider == CommonOAuth2Provider.GITHUB) builder.scope("read:user", "user:email");
        return builder.build();
    }

    @GetMapping("/api/v1/auth/providers")
    List<String> providers() {
        return registrations.stream().map(ClientRegistration::getRegistrationId).toList();
    }

    public void configure(HttpSecurity http) throws Exception {
        if (registrations.isEmpty()) return;
        http.oauth2Login(
                o ->
                        o.clientRegistrationRepository(
                                        new InMemoryClientRegistrationRepository(registrations))
                                .authorizedClientRepository(clients)
                                .loginPage("/login")
                                .authorizationEndpoint(e -> e.baseUri("/api/v1/auth/authorize"))
                                .redirectionEndpoint(e -> e.baseUri("/api/v1/auth/callback/*"))
                                .successHandler(this::complete)
                                .failureHandler(
                                        (request, response, exception) ->
                                                response.sendRedirect("/login?social=failed")));
    }

    private void complete(HttpServletRequest req, HttpServletResponse res, Authentication auth)
            throws IOException {
        try {
            var token = (OAuth2AuthenticationToken) auth;
            String provider = token.getAuthorizedClientRegistrationId();
            String email;
            if (token.getPrincipal() instanceof OidcUser oidc
                    && provider.equals("google")
                    && Boolean.TRUE.equals(oidc.getEmailVerified())) {
                email = oidc.getEmail();
            } else if (provider.equals("github")) {
                var client = clients.loadAuthorizedClient(provider, token, req);
                email = githubEmail(client.getAccessToken().getTokenValue());
            } else throw new IllegalStateException();
            clients.removeAuthorizedClient(provider, token, req, res);
            var account = accounts.resolve(provider, token.getName(), email);
            var context = SecurityContextHolder.createEmptyContext();
            context.setAuthentication(
                    UsernamePasswordAuthenticationToken.authenticated(
                            account.email(),
                            null,
                            AuthorityUtils.createAuthorityList("ROLE_" + account.role().name())));
            SecurityContextHolder.setContext(context);
            req.getSession()
                    .setAttribute(AccountSessions.CREDENTIAL_VERSION, account.credentialVersion());
            contexts.saveContext(context, req, res);
        } catch (RuntimeException failure) {
            SecurityContextHolder.clearContext();
            var session = req.getSession(false);
            if (session != null) session.invalidate();
            res.sendRedirect("/login?social=failed");
            return;
        }
        res.sendRedirect("/dashboard");
    }

    record GithubEmail(String email, boolean primary, boolean verified) {}

    private static String githubEmail(String token) {
        var factory =
                new JdkClientHttpRequestFactory(
                        HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        factory.setReadTimeout(Duration.ofSeconds(8));
        var addresses =
                RestClient.builder()
                        .requestFactory(factory)
                        .build()
                        .get()
                        .uri("https://api.github.com/user/emails")
                        .headers(h -> h.setBearerAuth(token))
                        .retrieve()
                        .body(GithubEmail[].class);
        return Arrays.stream(addresses)
                .filter(a -> a.primary() && a.verified())
                .map(GithubEmail::email)
                .findFirst()
                .orElseThrow();
    }
}
