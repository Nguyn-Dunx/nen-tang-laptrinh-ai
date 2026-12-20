package vn.edu.codelearn.platform.common;

import java.util.Map;
import org.springframework.http.HttpStatusCode;

public class ApiException extends RuntimeException {

    private final HttpStatusCode status;
    private final String code;
    private final Map<String, Object> properties;
    private final Map<String, String> headers;

    public ApiException(HttpStatusCode status, String code) {
        this(status, code, Map.of(), Map.of());
    }

    public ApiException(HttpStatusCode status, String code, Map<String, Object> properties) {
        this(status, code, properties, Map.of());
    }

    public ApiException(
            HttpStatusCode status,
            String code,
            Map<String, Object> properties,
            Map<String, String> headers) {
        super(code);
        this.status = status;
        this.code = code;
        this.properties = Map.copyOf(properties);
        this.headers = Map.copyOf(headers);
    }

    public HttpStatusCode status() {
        return status;
    }

    public String code() {
        return code;
    }

    public Map<String, Object> properties() {
        return properties;
    }

    public Map<String, String> headers() {
        return headers;
    }
}
