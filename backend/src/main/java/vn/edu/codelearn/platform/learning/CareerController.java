package vn.edu.codelearn.platform.learning;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.codelearn.platform.identity.CurrentUser;

@RestController
@RequestMapping("/api/v1")
class CareerController {
    private final CareerRepository careers;
    private final CurrentUser user;

    private final CareerEditor editor;
    private final CareerDeletion deletion;
    private final CareerPlacement placement;

    CareerController(
            CareerRepository careers,
            CurrentUser user,
            CareerEditor editor,
            CareerDeletion deletion,
            CareerPlacement placement) {
        this.editor = editor;
        this.deletion = deletion;
        this.placement = placement;
        this.careers = careers;
        this.user = user;
    }

    @GetMapping("/careers")
    List<CareerRepository.Stage> catalog() {
        return careers.read(null);
    }

    @GetMapping("/me/learning/careers")
    List<CareerRepository.Stage> progress() {
        return careers.read(user.id());
    }

    @GetMapping("/admin/careers")
    List<CareerEditor.Draft> drafts() {
        return editor.list();
    }

    @GetMapping("/admin/careers/resources")
    List<CareerEditor.Resource> resources() {
        return editor.resources();
    }

    @GetMapping("/admin/careers/{slug}/history")
    List<CareerEditor.Version> versions(@PathVariable String slug) {
        return editor.history(slug);
    }

    @PutMapping("/admin/careers/{slug}")
    CareerEditor.Draft save(
            @PathVariable @Pattern(regexp = "(?=.{1,40}$)[a-z]+(-[a-z]+)*") String slug,
            @Valid @RequestBody CareerEditor.Save body) {
        return editor.save(slug, body);
    }

    @PostMapping("/admin/careers/{slug}/actions")
    CareerEditor.Draft change(
            @PathVariable String slug, @Valid @RequestBody CareerEditor.Command body) {
        return editor.change(slug, body);
    }

    @PostMapping("/admin/careers/{slug}/purge")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void purge(@PathVariable String slug, @Valid @RequestBody CareerDeletion.Request input) {
        try {
            deletion.purge(slug, input);
        } catch (org.springframework.dao.DataIntegrityViolationException ex) {
            throw CareerEditor.conflict();
        }
    }

    @GetMapping("/me/learning/careers/{slug}/placement")
    CareerPlacement.Test test(@PathVariable String slug) {
        return placement.test(slug);
    }

    @PostMapping("/me/learning/careers/{slug}/placement")
    CareerPlacement.Result submit(
            @PathVariable String slug, @Valid @RequestBody CareerPlacement.Answers body) {
        return placement.submit(user.id(), slug, body);
    }

    @PutMapping("/me/learning/careers/{slug}/goal")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void goal(@PathVariable String slug, @Valid @RequestBody CareerPlacement.Target body) {
        placement.goal(user.id(), slug, body.level());
    }

    record Choice(@NotNull Boolean checked) {}

    @PutMapping("/me/learning/careers/{stage}/checks/{item}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void check(
            @PathVariable @Positive long stage,
            @PathVariable int item,
            @RequestBody @Valid Choice choice) {
        careers.check(user.id(), stage, item, choice.checked());
    }
}
