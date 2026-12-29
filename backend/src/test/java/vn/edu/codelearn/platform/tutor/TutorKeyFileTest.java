package vn.edu.codelearn.platform.tutor;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class TutorKeyFileTest {
    @TempDir Path dir;

    @Test
    void restartAndRestoreKeepTheOriginalKey() throws IOException {
        Path path = dir.resolve("private/tutor.key");
        String secret = UUID.randomUUID().toString();
        TutorSecretBox first = TutorKeyFile.open("", path.toString(), null);
        String encrypted = first.encrypt(secret);
        String backup = Files.readString(path);
        assertThat(backup).hasSize(64);
        assertThat(TutorKeyFile.open("", path.toString(), encrypted).decrypt(encrypted))
                .isEqualTo(secret);
        Files.delete(path);
        assertThat(TutorKeyFile.open("", path.toString(), encrypted).available()).isFalse();
        assertThat(path).doesNotExist();
        Files.writeString(path, backup);
        assertThat(TutorKeyFile.open("", path.toString(), encrypted).decrypt(encrypted))
                .isEqualTo(secret);
        assertThat(
                        TutorKeyFile.open(UUID.randomUUID().toString(), path.toString(), encrypted)
                                .decrypt(encrypted))
                .isEmpty();
        assertThat(Files.readString(path)).isEqualTo(backup);
    }

    @Test
    void refusesCorruptFilesAndCiphertexts() throws IOException {
        Path path = Files.writeString(dir.resolve("key"), "broken");
        assertThat(TutorKeyFile.open("", path.toString(), null).available()).isFalse();
        assertThat(Files.readString(path)).isEqualTo("broken");
        var box = TutorKeyFile.open("configured", path.toString(), null);
        assertThat(box.available()).isTrue();
        assertThat(box.decrypt("enc:v1:AA==")).isEmpty();
        assertThat(box.decrypt("enc:v2:unknown")).isEmpty();
        assertThat(TutorSecretBox.mask("1234567890")).doesNotContain("1234");
    }
}
