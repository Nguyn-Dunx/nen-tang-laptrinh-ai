package vn.edu.codelearn.platform.common;

import static org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher.pathPattern;

import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.annotation.web.configurers.AuthorizeHttpRequestsConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;
import org.springframework.security.web.authentication.session.ChangeSessionIdAuthenticationStrategy;
import org.springframework.security.web.authentication.session.CompositeSessionAuthenticationStrategy;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import org.springframework.security.web.context.DelegatingSecurityContextRepository;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.RequestAttributeSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextHolderFilter;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfAuthenticationStrategy;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.HandlerExceptionResolver;
import vn.edu.codelearn.platform.identity.AccountSessions;

@Configuration(proxyBeanMethods = false)
class SecurityConfiguration {

    private static final String AUTH_API = "/api/v1/auth";
    private static final String COURSE_ADMIN_API = "/api/v1/admin/courses/**";
    private static final String AUTHOR_API = "/api/v1/author/**";
    private static final String ADMIN_REVIEWS_API = "/api/v1/admin/reviews/**";
    private static final String ADMIN_REVIEW_QUEUE = "/api/v1/admin/review-queue";
    private static final String ADMIN_AUTHORS = "/api/v1/admin/authors";
    private static final String ADMIN_EXERCISES = "/api/v1/admin/exercises";
    private static final String ADMIN_USERS_API = "/api/v1/admin/users/**";
    private static final String ADMIN_SETTINGS_API = "/api/v1/admin/settings/**";
    private static final String ADMIN_ANALYTICS_API = "/api/v1/admin/analytics/**";
    private static final String ADMIN_PATHS_API = "/api/v1/admin/learning-paths/**";
    private static final String OWN_PATHS_API = "/api/v1/me/learning-paths/**";
    private static final String EXERCISE_SOLUTION = "/api/v1/exercises/{exerciseId}/solution";
    private static final String LEARNING_API = "/api/v1/me/learning";
    private static final String COURSE_PROGRESS = LEARNING_API + "/courses/{courseSlug}";
    private static final String LESSON_PROGRESS = COURSE_PROGRESS + "/lessons/{lessonSlug}";
    private static final String LESSON_NOTEBOOK = LESSON_PROGRESS + "/notebook";
    private static final String LESSON_QUIZ = LESSON_PROGRESS + "/quiz";
    private static final String CONTINUE_LEARNING = LEARNING_API + "/continue";
    private static final PathPatternRequestMatcher TUTOR =
            pathPattern(HttpMethod.POST, "/api/v1/tutor/hints");
    private static final PathPatternRequestMatcher TUTOR_FEEDBACK =
            pathPattern(HttpMethod.PUT, "/api/v1/tutor/interactions/{interactionId}/feedback");
    private static final PathPatternRequestMatcher VERIFY_EMAIL =
            pathPattern(HttpMethod.POST, AUTH_API + "/email-verification/request");
    private static final PathPatternRequestMatcher COURSE_PROGRESS_READ =
            pathPattern(HttpMethod.GET, COURSE_PROGRESS);
    private static final PathPatternRequestMatcher LESSON_PROGRESS_WRITE =
            pathPattern(HttpMethod.PUT, LESSON_PROGRESS);
    private static final PathPatternRequestMatcher CONTINUE_READ =
            pathPattern(HttpMethod.GET, CONTINUE_LEARNING);
    private static final PathPatternRequestMatcher PRACTICE_REVIEW =
            pathPattern(HttpMethod.GET, LEARNING_API + "/practice-review");
    private static final PathPatternRequestMatcher COURSE_ADMIN = pathPattern(COURSE_ADMIN_API);
    private static final PathPatternRequestMatcher AUTHOR = pathPattern(AUTHOR_API);
    private static final OrRequestMatcher CORE_ADMIN =
            new OrRequestMatcher(
                    pathPattern(ADMIN_REVIEWS_API),
                    pathPattern(ADMIN_REVIEW_QUEUE),
                    pathPattern(ADMIN_AUTHORS),
                    pathPattern(ADMIN_EXERCISES),
                    pathPattern(ADMIN_USERS_API),
                    pathPattern(ADMIN_SETTINGS_API),
                    pathPattern(ADMIN_ANALYTICS_API),
                    pathPattern("/api/v1/admin/blog/**"),
                    pathPattern("/api/v1/admin/careers/**"),
                    pathPattern(ADMIN_PATHS_API));
    private static final OrRequestMatcher CORE_LEARNER =
            new OrRequestMatcher(
                    pathPattern(OWN_PATHS_API),
                    pathPattern(HttpMethod.GET, LEARNING_API + "/careers"),
                    pathPattern(HttpMethod.GET, LEARNING_API + "/careers/{slug}/placement"),
                    pathPattern(HttpMethod.POST, LEARNING_API + "/careers/{slug}/placement"),
                    pathPattern(HttpMethod.PUT, LEARNING_API + "/careers/{slug}/goal"),
                    pathPattern(HttpMethod.PUT, LEARNING_API + "/careers/{stage}/checks/{item}"),
                    pathPattern(HttpMethod.GET, LEARNING_API + "/availability"),
                    pathPattern(HttpMethod.GET, LEARNING_API + "/study"),
                    pathPattern(HttpMethod.PUT, LEARNING_API + "/study"),
                    pathPattern(HttpMethod.PUT, LEARNING_API + "/study/plan"),
                    pathPattern(HttpMethod.GET, LEARNING_API + "/study/practice"),
                    pathPattern(HttpMethod.GET, LEARNING_API + "/notebook"),
                    pathPattern(HttpMethod.GET, LESSON_NOTEBOOK),
                    pathPattern(HttpMethod.PUT, LESSON_NOTEBOOK),
                    pathPattern(HttpMethod.GET, LESSON_QUIZ),
                    pathPattern(HttpMethod.POST, LESSON_QUIZ),
                    pathPattern(HttpMethod.GET, EXERCISE_SOLUTION));
    private static final PathPatternRequestMatcher PROFILE =
            pathPattern(HttpMethod.GET, AUTH_API + "/me");
    private static final PathPatternRequestMatcher SUBMISSION_CREATE =
            pathPattern(HttpMethod.POST, "/api/v1/exercises/{exerciseId}/submissions");
    private static final PathPatternRequestMatcher SUBMISSION_READ =
            pathPattern(HttpMethod.GET, "/api/v1/submissions/{submissionId}");
    private static final PathPatternRequestMatcher SUBMISSION_QUOTA =
            pathPattern(HttpMethod.GET, "/api/v1/submissions/quota");
    private static final PathPatternRequestMatcher SUBMISSION_DETAIL =
            pathPattern(HttpMethod.GET, "/api/v1/submissions/{submissionId}/detail");
    private static final PathPatternRequestMatcher SUBMISSION_EVENTS =
            pathPattern(HttpMethod.GET, "/api/v1/submissions/{submissionId}/events");
    private static final PathPatternRequestMatcher SUBMISSION_HISTORY =
            pathPattern(HttpMethod.GET, "/api/v1/exercises/{exerciseId}/submissions");
    private static final PathPatternRequestMatcher TRIAL_RUN_CREATE =
            pathPattern(HttpMethod.POST, "/api/v1/exercises/{exerciseId}/trial-runs");
    private static final PathPatternRequestMatcher TRIAL_RUN_READ =
            pathPattern(HttpMethod.GET, "/api/v1/trial-runs/{trialRunId}");

    @Bean
    @ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
    SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            @Qualifier("handlerExceptionResolver") HandlerExceptionResolver exceptionResolver,
            @Value("${app.cors.allowed-origins:}") List<String> allowedOrigins,
            @Value("${app.ops.metrics-token}") String metricsToken,
            CsrfTokenRepository csrfTokens,
            SecurityContextRepository contexts,
            AccountSessions sessions,
            vn.edu.codelearn.platform.identity.SocialLogin social)
            throws Exception {
        social.configure(http);
        return http.cors(cors -> cors.configurationSource(corsSource(allowedOrigins)))
                .csrf(csrf -> csrf.csrfTokenRepository(csrfTokens))
                .securityContext(context -> context.securityContextRepository(contexts))
                .addFilterAfter(
                        new AccountSessionFilter(sessions), SecurityContextHolderFilter.class)
                .sessionManagement(
                        session -> session.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))
                .requestCache(AbstractHttpConfigurer::disable)
                .logout(
                        logout ->
                                logout.logoutRequestMatcher(
                                                pathPattern(HttpMethod.POST, AUTH_API + "/logout"))
                                        .logoutSuccessHandler(
                                                new HttpStatusReturningLogoutSuccessHandler(
                                                        HttpStatus.NO_CONTENT)))
                .exceptionHandling(
                        errors ->
                                errors.accessDeniedHandler(
                                                (request, response, exception) ->
                                                        exceptionResolver.resolveException(
                                                                request, response, null, exception))
                                        .authenticationEntryPoint(
                                                (request, response, exception) ->
                                                        exceptionResolver.resolveException(
                                                                request,
                                                                response,
                                                                null,
                                                                unauthenticated(
                                                                        request, exception))))
                .authorizeHttpRequests(requests -> authorizeRequests(requests, metricsToken))
                .build();
    }

    private void authorizeRequests(
            AuthorizeHttpRequestsConfigurer<HttpSecurity>.AuthorizationManagerRequestMatcherRegistry
                    requests,
            String metricsToken) {
        authorizePublicOperations(requests);
        requests.requestMatchers(HttpMethod.GET, "/actuator/prometheus")
                .access(
                        (authentication, context) ->
                                new AuthorizationDecision(
                                        metricsAllowed(context.getRequest(), metricsToken)))
                .requestMatchers(
                        PROFILE,
                        VERIFY_EMAIL,
                        COURSE_PROGRESS_READ,
                        LESSON_PROGRESS_WRITE,
                        CONTINUE_READ,
                        PRACTICE_REVIEW,
                        TUTOR,
                        TUTOR_FEEDBACK,
                        CORE_LEARNER)
                .authenticated()
                .requestMatchers(AUTHOR)
                .hasAnyRole("AUTHOR", "ADMIN")
                .requestMatchers(COURSE_ADMIN, CORE_ADMIN)
                .hasRole("ADMIN")
                .requestMatchers(
                        SUBMISSION_CREATE,
                        SUBMISSION_READ,
                        SUBMISSION_QUOTA,
                        SUBMISSION_DETAIL,
                        SUBMISSION_EVENTS,
                        SUBMISSION_HISTORY,
                        TRIAL_RUN_CREATE,
                        TRIAL_RUN_READ)
                .hasAnyRole("LEARNER", "AUTHOR", "ADMIN")
                .anyRequest()
                .denyAll();
    }

    private void authorizePublicOperations(
            AuthorizeHttpRequestsConfigurer<HttpSecurity>.AuthorizationManagerRequestMatcherRegistry
                    requests) {
        requests.dispatcherTypeMatchers(DispatcherType.ERROR)
                .permitAll()
                .requestMatchers(
                        HttpMethod.GET,
                        "/api/v1/health",
                        "/api/v1/blog",
                        "/api/v1/blog/{slug}",
                        "/api/v1/courses",
                        "/api/v1/courses/{courseSlug}",
                        "/api/v1/courses/{courseSlug}/practice",
                        "/api/v1/courses/{courseSlug}/lessons/{lessonSlug}",
                        "/api/v1/courses/{courseSlug}/lessons/{lessonSlug}/exercises",
                        "/api/v1/roadmaps/{courseSlug}",
                        "/api/v1/careers",
                        "/api/v1/learning-paths",
                        "/api/v1/learning-paths/{slug}",
                        "/api/v1/learning-paths/{slug}/placement",
                        "/api/v1/exercises/{exerciseId}",
                        "/actuator/health/liveness",
                        "/actuator/health/readiness",
                        AUTH_API + "/providers",
                        AUTH_API + "/csrf")
                .permitAll()
                .requestMatchers(HttpMethod.POST, AUTH_API + "/register", AUTH_API + "/login")
                .anonymous()
                .requestMatchers(
                        HttpMethod.POST,
                        AUTH_API + "/email-verification/confirm",
                        AUTH_API + "/password-reset/request",
                        AUTH_API + "/password-reset/confirm")
                .permitAll();
    }

    private Exception unauthenticated(HttpServletRequest request, Exception cause) {
        return requiresAuthentication(request)
                ? new ResponseStatusException(HttpStatus.UNAUTHORIZED)
                : new AccessDeniedException("Access denied", cause);
    }

    private boolean requiresAuthentication(HttpServletRequest request) {
        return PROFILE.matches(request)
                || VERIFY_EMAIL.matches(request)
                || COURSE_PROGRESS_READ.matches(request)
                || LESSON_PROGRESS_WRITE.matches(request)
                || CONTINUE_READ.matches(request)
                || PRACTICE_REVIEW.matches(request)
                || TUTOR.matches(request)
                || TUTOR_FEEDBACK.matches(request)
                || AUTHOR.matches(request)
                || CORE_ADMIN.matches(request)
                || CORE_LEARNER.matches(request)
                || COURSE_ADMIN.matches(request)
                || SUBMISSION_CREATE.matches(request)
                || SUBMISSION_READ.matches(request)
                || SUBMISSION_QUOTA.matches(request)
                || SUBMISSION_DETAIL.matches(request)
                || SUBMISSION_EVENTS.matches(request)
                || SUBMISSION_HISTORY.matches(request)
                || TRIAL_RUN_CREATE.matches(request)
                || TRIAL_RUN_READ.matches(request);
    }

    private boolean metricsAllowed(HttpServletRequest request, String token) {
        String authorization = request.getHeader("Authorization");
        return !token.isBlank()
                && authorization != null
                && MessageDigest.isEqual(
                        ("Bearer " + token).getBytes(StandardCharsets.UTF_8),
                        authorization.getBytes(StandardCharsets.UTF_8));
    }

    @Bean
    CsrfTokenRepository csrfTokenRepository() {
        return new HttpSessionCsrfTokenRepository();
    }

    @Bean
    SessionAuthenticationStrategy sessionAuthenticationStrategy(CsrfTokenRepository csrfTokens) {
        return new CompositeSessionAuthenticationStrategy(
                List.of(
                        new ChangeSessionIdAuthenticationStrategy(),
                        new CsrfAuthenticationStrategy(csrfTokens)));
    }

    @Bean
    SecurityContextRepository securityContextRepository() {
        return new DelegatingSecurityContextRepository(
                new RequestAttributeSecurityContextRepository(),
                new HttpSessionSecurityContextRepository());
    }

    private UrlBasedCorsConfigurationSource corsSource(List<String> origins) {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(origins);
        config.setAllowedMethods(List.of("GET"));
        config.setExposedHeaders(List.of(RequestIdFilter.HEADER));

        var authenticated = credentialedCors(config, List.of("GET", "POST"));
        var courseAdmin = credentialedCors(config, List.of("GET", "POST", "PUT"));

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration(AUTH_API + "/**", authenticated);
        source.registerCorsConfiguration(
                "/api/v1/admin/courses/*/authors/**",
                credentialedCors(config, List.of("GET", "PUT", "DELETE")));
        source.registerCorsConfiguration(COURSE_ADMIN_API, courseAdmin);
        source.registerCorsConfiguration(AUTHOR_API, courseAdmin);
        source.registerCorsConfiguration(ADMIN_REVIEWS_API, authenticated);
        source.registerCorsConfiguration(ADMIN_REVIEW_QUEUE, authenticated);
        source.registerCorsConfiguration(ADMIN_AUTHORS, authenticated);
        source.registerCorsConfiguration(ADMIN_EXERCISES, credentialedCors(config, List.of("GET")));
        source.registerCorsConfiguration(
                ADMIN_USERS_API, credentialedCors(config, List.of("GET", "PUT")));
        registerManagementCors(source, config, courseAdmin, authenticated);
        source.registerCorsConfiguration(EXERCISE_SOLUTION, authenticated);
        source.registerCorsConfiguration(LEARNING_API + "/courses/*/lessons/*/quiz", authenticated);
        source.registerCorsConfiguration(
                LEARNING_API + "/**", credentialedCors(config, List.of("GET", "PUT")));
        source.registerCorsConfiguration("/api/v1/tutor/hints", authenticated);
        source.registerCorsConfiguration(
                "/api/v1/tutor/interactions/*/feedback", credentialedCors(config, List.of("PUT")));
        source.registerCorsConfiguration("/api/v1/exercises/*/submissions", authenticated);
        source.registerCorsConfiguration("/api/v1/exercises/*/trial-runs", authenticated);
        source.registerCorsConfiguration("/api/v1/submissions/**", authenticated);
        source.registerCorsConfiguration("/api/v1/trial-runs/**", authenticated);
        source.registerCorsConfiguration("/api/v1/**", config);
        return source;
    }

    private void registerManagementCors(
            UrlBasedCorsConfigurationSource source,
            CorsConfiguration config,
            CorsConfiguration courseAdmin,
            CorsConfiguration authenticated) {
        source.registerCorsConfiguration(ADMIN_SETTINGS_API, courseAdmin);
        source.registerCorsConfiguration(
                ADMIN_ANALYTICS_API, credentialedCors(config, List.of("GET")));
        source.registerCorsConfiguration("/api/v1/admin/blog/**", authenticated);
        source.registerCorsConfiguration(ADMIN_PATHS_API, courseAdmin);
        source.registerCorsConfiguration("/api/v1/admin/careers/**", courseAdmin);
        source.registerCorsConfiguration(LEARNING_API + "/careers/**", courseAdmin);
        source.registerCorsConfiguration(OWN_PATHS_API, courseAdmin);
    }

    private CorsConfiguration credentialedCors(CorsConfiguration defaults, List<String> methods) {
        var config = new CorsConfiguration(defaults);
        config.setAllowedMethods(methods);
        config.setAllowedHeaders(List.of("Content-Type", "X-CSRF-TOKEN", "X-Tutor-Stream"));
        config.setExposedHeaders(List.of(RequestIdFilter.HEADER, "Location"));
        config.setAllowCredentials(true);
        config.validateAllowCredentials();
        return config;
    }
}
