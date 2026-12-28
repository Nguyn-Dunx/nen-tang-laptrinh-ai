package vn.edu.codelearn.platform.tutor;

interface TutorProvider {

    Hint generate(TutorContextReader.Context context, String question);

    default Hint stream(
            TutorContextReader.Context context,
            String question,
            java.util.function.Consumer<String> sink) {
        Hint hint = generate(context, question);
        sink.accept(hint.text());
        return hint;
    }

    record Hint(String text, int inputTokens, int outputTokens) {}

    final class Unavailable extends RuntimeException {

        Unavailable() {
            super("Tutor provider unavailable");
        }
    }
}
