package vn.edu.codelearn.platform.content;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
class BlogController {
    private final BlogService posts;

    BlogController(BlogService posts) {
        this.posts = posts;
    }

    record Article(
            @NotBlank @Size(max = 160) String title,
            @NotBlank @Size(max = 320) String summary,
            @NotBlank @Size(max = 60) String byline,
            @NotBlank @Size(max = 60) String category,
            @NotNull @Size(min = 1, max = 6) List<@NotBlank @Size(max = 32) String> tags,
            @NotBlank @Size(max = 40000) String markdown) {}

    record Create(
            @NotBlank @Size(max = 100) @Pattern(regexp = "[a-z0-9]+(?:-[a-z0-9]+)*") String slug,
            @Valid @NotNull Article article) {}

    record Edit(@Positive long revision, @Valid @NotNull Article article) {}

    record Version(@Positive long revision) {}

    record Decision(
            @Positive long revision, @NotNull Boolean approve, @Size(max = 500) String reason) {}

    record Entry(
            String slug,
            Article article,
            OffsetDateTime publishedAt,
            int minutes,
            List<String> lessonLinks) {}

    record Draft(
            long id,
            String slug,
            Article article,
            String state,
            long revision,
            String reason,
            boolean owned,
            OffsetDateTime submittedAt) {}

    record Review(
            long revision,
            Article article,
            OffsetDateTime reviewedAt,
            String reason,
            long reviewerId,
            OffsetDateTime submittedAt) {}

    @GetMapping("/admin/blog/pending-count")
    long pendingCount() {
        return posts.pendingCount();
    }

    @GetMapping("/blog")
    List<Entry> published() {
        return posts.published(null);
    }

    @GetMapping("/blog/{slug}")
    Entry read(@PathVariable String slug) {
        return posts.read(slug);
    }

    @GetMapping("/author/blog")
    List<Draft> desk() {
        return posts.desk();
    }

    @GetMapping("/author/blog/{id}/history")
    List<Review> history(@PathVariable @Positive long id) {
        return posts.history(id);
    }

    @PostMapping("/author/blog")
    Draft create(@Valid @RequestBody Create input) {
        return posts.create(input);
    }

    @PutMapping("/author/blog/{id}")
    Draft save(@PathVariable @Positive long id, @Valid @RequestBody Edit input) {
        return posts.edit(id, input);
    }

    @PostMapping("/author/blog/{id}/submit")
    Draft submit(@PathVariable @Positive long id, @Valid @RequestBody Version input) {
        return posts.submit(id, input.revision());
    }

    @PostMapping("/admin/blog/{id}/decision")
    Draft decide(@PathVariable @Positive long id, @Valid @RequestBody Decision input) {
        return posts.decide(id, input);
    }
}
