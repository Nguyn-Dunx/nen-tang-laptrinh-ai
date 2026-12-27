package vn.edu.codelearn.platform.tutor;

import java.util.regex.Pattern;

final class TutorText {

    private static final Pattern EMAIL =
            Pattern.compile("(?i)[a-z0-9._%+\\-]+@[a-z0-9.\\-]+\\.[a-z]{2,}");
    private static final Pattern PRIVATE_BLOCK =
            Pattern.compile(
                    "(?is)-----BEGIN [A-Z ]*PRIVATE KEY-----.*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)");
    private static final Pattern SENSITIVE_LINE =
            Pattern.compile(
                    "(?im)^.*(?:password|passwd|secret|api[_-]?key|access[_-]?token|authorization|bearer\\s+|sk-[a-z0-9_-]{12,}|BEGIN [A-Z ]*PRIVATE KEY).*$");
    private static final Pattern FENCE = Pattern.compile("^[ ]{0,3}(`{3,}|~{3,})(.*)$");
    private static final int MAX_EXCERPT = 2_000;

    private TutorText() {}

    static String redact(String text) {
        String filtered = PRIVATE_BLOCK.matcher(text.strip()).replaceAll("[redacted]");
        return EMAIL.matcher(SENSITIVE_LINE.matcher(filtered).replaceAll("[redacted]"))
                .replaceAll("[email]");
    }

    static String excerpt(String markdown) {
        var prose = new StringBuilder();
        String fence = null;
        for (String line : markdown.lines().toList()) {
            var marker = FENCE.matcher(line);
            if (fence != null) {
                if (marker.matches()
                        && marker.group(1).startsWith(fence)
                        && marker.group(2).isBlank()) {
                    fence = null;
                }
            } else if (marker.matches()) {
                fence = marker.group(1);
            } else {
                prose.append(line).append('\n');
                if (prose.length() >= MAX_EXCERPT * 2) {
                    break;
                }
            }
        }
        String cleaned = redact(prose.toString());
        int end =
                cleaned.offsetByCodePoints(
                        0, Math.min(MAX_EXCERPT, cleaned.codePointCount(0, cleaned.length())));
        return cleaned.substring(0, end);
    }
}
