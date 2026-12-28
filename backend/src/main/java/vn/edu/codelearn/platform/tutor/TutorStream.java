package vn.edu.codelearn.platform.tutor;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.Map;
import tools.jackson.databind.json.JsonMapper;

final class TutorStream {
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private final HttpServletResponse response;

    TutorStream(HttpServletResponse response) {
        this.response = response;
    }

    void delta(String text) {
        send(Map.of("delta", text));
    }

    void send(Object event) {
        try {
            if (!response.isCommitted()) {
                response.setContentType("application/x-ndjson");
                response.setHeader("Cache-Control", "no-store, no-transform");
            }
            var out = response.getOutputStream();
            out.write(JSON.writeValueAsBytes(event));
            out.write('\n');
            response.flushBuffer();
        } catch (IOException failure) {
            throw new UncheckedIOException(failure);
        }
    }
}
