package vn.edu.codelearn.platform.tutor;

import java.io.IOException;
import java.nio.file.FileAlreadyExistsException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.attribute.PosixFilePermissions;
import java.security.SecureRandom;
import java.util.HexFormat;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

final class TutorKeyFile {
    private static final Logger LOG = LoggerFactory.getLogger(TutorKeyFile.class);

    private TutorKeyFile() {}

    static TutorSecretBox open(String configured, String location, String stored) {
        if (!configured.isBlank()) return new TutorSecretBox(configured);
        if (location.isBlank()) return new TutorSecretBox("");
        try {
            Path path = Path.of(location).toAbsolutePath();
            if (Files.notExists(path, LinkOption.NOFOLLOW_LINKS)) {
                if (TutorSecretBox.protectedValue(stored)) {
                    LOG.error(
                            "Tutor key missing. Restore the original key before changing AI settings.");
                    return new TutorSecretBox("");
                }
                create(path);
            }
            if (!Files.isRegularFile(path, LinkOption.NOFOLLOW_LINKS) || Files.size(path) > 128)
                throw new IOException();
            String secret = Files.readString(path).strip();
            if (!secret.matches("[a-f0-9]{64}")) throw new IOException();
            return new TutorSecretBox(secret);
        } catch (IOException
                | SecurityException
                | IllegalArgumentException
                | UnsupportedOperationException ex) {
            LOG.error("Tutor key file unavailable. Check file permissions or restore the backup.");
            return new TutorSecretBox("");
        }
    }

    // Publish only a fully written key. A concurrent bootstrap must never replace the winner.
    private static void create(Path path) throws IOException {
        Path parent = Files.createDirectories(path.getParent());
        boolean posix = path.getFileSystem().supportedFileAttributeViews().contains("posix");
        Path tmp =
                posix
                        ? Files.createTempFile(
                                parent,
                                ".tutor-",
                                ".tmp",
                                PosixFilePermissions.asFileAttribute(
                                        PosixFilePermissions.fromString("rw-------")))
                        : Files.createTempFile(parent, ".tutor-", ".tmp");
        try {
            byte[] bytes = new byte[32];
            new SecureRandom().nextBytes(bytes);
            Files.writeString(tmp, HexFormat.of().formatHex(bytes));
            Files.createLink(path, tmp);
        } catch (FileAlreadyExistsException ignored) {
            // Read the file created by the other process.
        } finally {
            Files.deleteIfExists(tmp);
        }
    }
}
