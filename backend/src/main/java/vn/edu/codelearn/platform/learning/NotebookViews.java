package vn.edu.codelearn.platform.learning;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.util.List;
import java.util.UUID;
import org.hibernate.validator.constraints.CodePointLength;

final class NotebookViews {

    private NotebookViews() {}

    record Update(
            @Positive long expectedAccountId,
            @NotNull Boolean bookmarked,
            @NotNull @CodePointLength(max = 4000) String note,
            UUID revision) {
        @Override
        public String toString() {
            return "NotebookUpdate[redacted]";
        }
    }

    record Entry(boolean bookmarked, String note, UUID revision) {
        static final Entry EMPTY = new Entry(false, "", null);

        @Override
        public String toString() {
            return "NotebookEntry[redacted]";
        }
    }

    record Summary(
            String courseSlug,
            String courseTitle,
            String lessonSlug,
            String lessonTitle,
            boolean bookmarked,
            boolean hasNote) {}

    record Page(List<Summary> items, int page, int size, long totalElements) {}
}
