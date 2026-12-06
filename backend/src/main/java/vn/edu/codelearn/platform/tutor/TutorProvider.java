package vn.edu.codelearn.platform.tutor;

interface TutorProvider {

    Hint generate(TutorContextReader.Context context, String question);

    record Hint(String text, int inputTokens, int outputTokens) {}

    final class Unavailable extends RuntimeException {

        Unavailable() {
            super("Tutor provider unavailable");
        }
    }
}
