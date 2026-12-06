package vn.edu.codelearn.platform.tutor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServiceUnavailable;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class OpenAiTutorProviderTest {

    private final RestClient.Builder client =
            RestClient.builder()
                    .baseUrl("https://llm.example.test")
                    .defaultHeaders(headers -> headers.setBearerAuth("test-only"));
    private final MockRestServiceServer server = MockRestServiceServer.bindTo(client).build();
    private final TutorProvider provider = new OpenAiTutorProvider(client.build(), "test-model");
    private final TutorContextReader.Context context =
            new TutorContextReader.Context("Python lesson", null, null, 1);

    @Test
    void sendsBoundedNonStoredResponseRequestAndReadsOutputText() {
        server.expect(requestTo("https://llm.example.test/v1/responses"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("Authorization", "Bearer test-only"))
                .andExpect(jsonPath("$.store").value(false))
                .andExpect(jsonPath("$.input").value(containsString("Python lesson")))
                .andExpect(jsonPath("$.max_output_tokens").value(450))
                .andRespond(
                        withSuccess(
                                """
                        {"status":"completed",
                         "output":[{"type":"reasoning"},{"type":"message","content":[
                             {"type":"output_text","text":"Hint from the stub."}
                         ]}],
                         "usage":{"input_tokens":20,"output_tokens":12}}
                        """,
                                MediaType.APPLICATION_JSON));
        assertThat(provider.generate(context, "A question"))
                .isEqualTo(new TutorProvider.Hint("Hint from the stub.", 20, 12));
        server.verify();
    }

    @Test
    void mapsProviderOutageWithoutLeakingItsDiagnostics() {
        server.expect(requestTo("https://llm.example.test/v1/responses"))
                .andRespond(withServiceUnavailable().body("Sensitive upstream diagnostic"));
        assertThatThrownBy(() -> provider.generate(context, "A question"))
                .isInstanceOf(TutorProvider.Unavailable.class)
                .hasMessage("Tutor provider unavailable");
    }

    @Test
    void rejectsAnOversizedResponse() {
        server.expect(requestTo("https://llm.example.test/v1/responses"))
                .andRespond(withSuccess(" ".repeat(70000), MediaType.APPLICATION_JSON));
        assertThatThrownBy(() -> provider.generate(context, "A question"))
                .isInstanceOf(TutorProvider.Unavailable.class);
    }
}
