package vn.edu.codelearn.platform.learning;

import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/me/learning")
class NotebookController {
    private static final String ENTRY = "/courses/{courseSlug}/lessons/{lessonSlug}/notebook";
    private final NotebookService notebook;

    NotebookController(NotebookService notebook) {
        this.notebook = notebook;
    }

    @GetMapping("/notebook")
    ResponseEntity<NotebookViews.Page> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "4") int size) {
        return privateResponse(notebook.list(page, size));
    }

    @GetMapping(ENTRY)
    ResponseEntity<NotebookViews.Entry> read(
            @PathVariable String courseSlug, @PathVariable String lessonSlug) {
        return privateResponse(notebook.read(courseSlug, lessonSlug));
    }

    @PutMapping(ENTRY)
    ResponseEntity<NotebookViews.Entry> save(
            @PathVariable String courseSlug,
            @PathVariable String lessonSlug,
            @Valid @RequestBody NotebookViews.Update update) {
        return privateResponse(notebook.save(courseSlug, lessonSlug, update));
    }

    private static <T> ResponseEntity<T> privateResponse(T data) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(data);
    }
}
