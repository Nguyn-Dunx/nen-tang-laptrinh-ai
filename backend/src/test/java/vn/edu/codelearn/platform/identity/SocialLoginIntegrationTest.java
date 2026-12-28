package vn.edu.codelearn.platform.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@EnabledIfEnvironmentVariable(named = "TEST_DB_URL", matches = "jdbc:postgresql:.+")
@SpringBootTest(
        properties = {
            "spring.datasource.url=${TEST_DB_URL}",
            "spring.datasource.username=${TEST_DB_USER}",
            "spring.datasource.password=${TEST_DB_PASSWORD}",
            "OAUTH_PUBLIC_ORIGIN=http://127.0.0.1:3000",
            "OAUTH_GOOGLE_CLIENT_ID=fixture",
            "OAUTH_GOOGLE_CLIENT_SECRET=fixture",
            "OAUTH_GITHUB_CLIENT_ID=fixture",
            "OAUTH_GITHUB_CLIENT_SECRET=fixture"
        })
@ActiveProfiles("dev")
@AutoConfigureMockMvc
class SocialLoginIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ExternalAccounts external;

    @Test
    void callbacksAreFixedAndUnsolicitedCodesDoNotLogIn() throws Exception {
        for (String provider : java.util.List.of("github", "google")) {
            var redirect =
                    mvc.perform(get("/api/v1/auth/authorize/" + provider))
                            .andExpect(status().is3xxRedirection())
                            .andReturn()
                            .getResponse()
                            .getRedirectedUrl();
            assertThat(
                            java.net.URLDecoder.decode(
                                    redirect, java.nio.charset.StandardCharsets.UTF_8))
                    .contains(
                            "state=",
                            "redirect_uri=http://127.0.0.1:3000/api/v1/auth/callback/" + provider);
            mvc.perform(get("/api/v1/auth/callback/" + provider + "?code=fixture&state=invalid"))
                    .andExpect(status().is3xxRedirection())
                    .andExpect(
                            org.springframework.test.web.servlet.result.MockMvcResultMatchers
                                    .redirectedUrl("/login?social=failed"));
        }
    }

    @Test
    @Transactional
    void identitiesRemainBoundToOneSubject() {
        var a = external.resolve("github", "subject", "social@example.test");
        assertThat(a.role()).isEqualTo(Account.Role.LEARNER);
        assertThat(a.emailVerified()).isTrue();
        assertThat(external.resolve("github", "subject", "SOCIAL@example.test").id())
                .isEqualTo(a.id());
        assertThatThrownBy(() -> external.resolve("google", "subject", a.email()))
                .isInstanceOf(IllegalStateException.class);
    }
}
