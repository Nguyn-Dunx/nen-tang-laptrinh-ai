package vn.edu.codelearn.platform.identity;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration(proxyBeanMethods = false)
class IdentityAuthenticationConfiguration {

    private static final int MAX_CONCURRENT_HASHES = 4;

    @Bean
    PasswordEncoder passwordEncoder() {
        // OWASP Argon2id baseline: 19 MiB, two iterations, one lane.
        // Each hash holds 19 MiB of heap, so bound how many run at once.
        return new BoundedPasswordEncoder(
                new Argon2PasswordEncoder(16, 32, 1, 19 * 1024, 2), MAX_CONCURRENT_HASHES);
    }

    @Bean
    AuthenticationManager authenticationManager(
            AccountRepository accounts, PasswordEncoder passwords) {
        UserDetailsService users =
                email ->
                        accounts.findByEmail(email)
                                .map(AccountPrincipal::new)
                                .orElseThrow(
                                        () -> new UsernameNotFoundException("Account not found"));
        var provider = new DaoAuthenticationProvider(users);
        provider.setPasswordEncoder(passwords);
        return new ProviderManager(provider);
    }
}
