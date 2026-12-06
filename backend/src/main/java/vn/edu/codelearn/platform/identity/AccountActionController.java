package vn.edu.codelearn.platform.identity;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.security.Principal;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.codelearn.platform.identity.AccountTokens.Purpose;

@RestController
@RequestMapping("/api/v1/auth")
class AccountActionController {

    private final AccountActionService actions;
    private final AuthRateLimits limits;

    AccountActionController(AccountActionService actions, AuthRateLimits limits) {
        this.actions = actions;
        this.limits = limits;
    }

    @PostMapping("/email-verification/request")
    @ResponseStatus(HttpStatus.ACCEPTED)
    void requestVerification(Principal principal, HttpServletRequest request) {
        limits.check("verify-request", request.getRemoteAddr(), principal.getName());
        actions.request(principal.getName(), Purpose.VERIFY_EMAIL);
    }

    @PostMapping("/email-verification/confirm")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void verifyEmail(@Valid @RequestBody AuthDtos.Token input, HttpServletRequest request) {
        limits.check("verify-confirm", request.getRemoteAddr(), null);
        actions.verifyEmail(input.token());
    }

    @PostMapping("/password-reset/request")
    @ResponseStatus(HttpStatus.ACCEPTED)
    void requestReset(@Valid @RequestBody AuthDtos.EmailAddress input, HttpServletRequest request) {
        limits.check("reset-request", request.getRemoteAddr(), input.email());
        actions.request(input.email(), Purpose.RESET_PASSWORD);
    }

    @PostMapping("/password-reset/confirm")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void confirmReset(
            @Valid @RequestBody AuthDtos.ResetPassword input,
            HttpServletRequest request,
            Principal principal) {
        limits.check("reset-confirm", request.getRemoteAddr(), null);
        String email = actions.resetPassword(input.token(), input.password());
        if (principal != null && email.equals(principal.getName())) {
            var session = request.getSession(false);
            if (session != null) {
                session.invalidate();
            }
            SecurityContextHolder.clearContext();
        }
    }
}
