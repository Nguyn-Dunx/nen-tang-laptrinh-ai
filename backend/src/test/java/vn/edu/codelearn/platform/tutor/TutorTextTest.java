package vn.edu.codelearn.platform.tutor;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class TutorTextTest {

    @Test
    void keepsPublishedExplanationAndRemovesCodeFencesAndEmails() {
        String content =
                "Concept, teacher@example.test\n  ~~~python\n" + "private code\n  ~~~~\nConclusion";
        assertThat(TutorText.excerpt(content)).isEqualTo("Concept, [email]\nConclusion");
        assertThat(TutorText.excerpt("Text\n```python\nUnclosed block")).isEqualTo("Text");
    }

    @Test
    void boundsUnicodeByCodePoint() {
        String example = new String(Character.toChars(0x1F642));
        assertThat(TutorText.excerpt(example.repeat(2_100))).isEqualTo(example.repeat(2_000));
    }
}
