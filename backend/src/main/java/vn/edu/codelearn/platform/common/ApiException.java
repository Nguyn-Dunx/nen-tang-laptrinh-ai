package vn.edu.codelearn.platform.common;

import java.util.Map;
import org.springframework.http.HttpStatusCode;

public class ApiException extends RuntimeException {

    private final HttpStatusCode status;
    private final String code;
    private final Map<String, Object> properties;

    public ApiException(HttpStatusCode status, String code) {
        this(status, code, Map.of());
    }

    public ApiException(HttpStatusCode status, String code, Map<String, Object> properties) {
        super(code);
        this.status = status;
        this.code = code;
        this.properties = Map.copyOf(properties);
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
}
