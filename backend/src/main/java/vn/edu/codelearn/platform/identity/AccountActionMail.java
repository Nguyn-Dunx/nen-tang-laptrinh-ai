package vn.edu.codelearn.platform.identity;

import jakarta.annotation.PreDestroy;
import java.net.URI;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.identity.AccountTokens.Purpose;

@Component
class AccountActionMail {

    private static final Logger LOG = LoggerFactory.getLogger(AccountActionMail.class);
    private final JavaMailSender sender;
    private final String from;
    private final String linkOrigin;
    private final ThreadPoolExecutor executor =
            new ThreadPoolExecutor(
                    1,
                    1,
                    0,
                    TimeUnit.SECONDS,
                    new ArrayBlockingQueue<>(64),
                    Thread.ofPlatform().name("account-mail").factory());

    AccountActionMail(
            ObjectProvider<JavaMailSender> sender,
            @Value("${app.auth.mail.enabled}") boolean enabled,
            @Value("${spring.mail.host:}") String host,
            @Value("${app.auth.mail.from}") String from,
            @Value("${app.auth.mail.link-origin}") String linkOrigin) {
        this.sender = enabled ? sender.getIfAvailable() : null;
        this.from = from;
        this.linkOrigin = enabled ? validateOrigin(linkOrigin) : "";
        if (enabled && (this.sender == null || host.isBlank() || from.isBlank())) {
            throw new IllegalArgumentException("Account mail requires SMTP host and sender");
        }
    }

    void requireEnabled() {
        if (sender == null) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "EMAIL_DELIVERY_UNAVAILABLE");
        }
    }

    @TransactionalEventListener
    void dispatch(Message event) {
        try {
            executor.execute(() -> deliver(event));
        } catch (RejectedExecutionException exception) {
            LOG.warn("Account email queue rejected message purpose={}", event.purpose());
        }
    }

    private void deliver(Message event) {
        try {
            var message = new SimpleMailMessage();
            message.setFrom(from);
            message.setTo(event.email());
            message.setSubject(event.purpose().subject);
            message.setText(
                    "Mở liên kết để tiếp tục trên EduSky. Nếu bạn không yêu cầu, hãy bỏ qua.\n\n"
                            + linkOrigin
                            + event.purpose().path
                            + "#token="
                            + event.token());
            sender.send(message);
        } catch (MailException exception) {
            LOG.warn("Account email delivery failed purpose={}", event.purpose());
        }
    }

    private static String validateOrigin(String origin) {
        URI uri = URI.create(origin);
        boolean loopback = "localhost".equals(uri.getHost()) || "127.0.0.1".equals(uri.getHost());
        boolean allowedScheme =
                "https".equals(uri.getScheme()) || (loopback && "http".equals(uri.getScheme()));
        if (!allowedScheme
                || uri.getHost() == null
                || uri.getUserInfo() != null
                || uri.getQuery() != null
                || uri.getFragment() != null
                || !(uri.getPath().isEmpty() || "/".equals(uri.getPath()))) {
            throw new IllegalArgumentException(
                    "Account mail requires a trusted HTTPS frontend origin");
        }
        return origin.endsWith("/") ? origin.substring(0, origin.length() - 1) : origin;
    }

    @PreDestroy
    void stop() {
        executor.shutdownNow();
    }

    record Message(Purpose purpose, String email, String token) {

        @Override
        public String toString() {
            return "AccountMailMessage[purpose=" + purpose + "]";
        }
    }
}
