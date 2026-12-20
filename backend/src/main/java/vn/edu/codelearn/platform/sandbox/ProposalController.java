package vn.edu.codelearn.platform.sandbox;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ProposalController {
    private static final String AUTHOR = "/api/v1/author/proposals";
    private static final String ADMIN = "/api/v1/admin/reviews/proposals";
    private final ProposalService service;

    ProposalController(ProposalService service) {
        this.service = service;
    }

    @GetMapping(AUTHOR + "/targets")
    List<ProposalViews.Target> targets() {
        return service.targets();
    }

    @GetMapping(AUTHOR)
    ProposalViews.Page own(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size) {
        return service.list(false, page, size);
    }

    @GetMapping(AUTHOR + "/{id}")
    ProposalViews.Detail read(@PathVariable long id) {
        return service.get(false, id);
    }

    @GetMapping(ADMIN)
    ProposalViews.Page queue(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size) {
        return service.list(true, page, size);
    }

    @GetMapping(ADMIN + "/{id}")
    ProposalViews.Detail review(@PathVariable long id) {
        return service.get(true, id);
    }

    @PostMapping(AUTHOR)
    @ResponseStatus(HttpStatus.CREATED)
    ProposalViews.Detail create(@Valid @RequestBody ProposalViews.Create input) {
        return service.create(input);
    }

    @PutMapping(AUTHOR + "/{id}")
    ProposalViews.Detail edit(@PathVariable long id, @Valid @RequestBody ProposalViews.Edit input) {
        return service.edit(id, input);
    }

    @PostMapping(AUTHOR + "/{id}/checks")
    @ResponseStatus(HttpStatus.ACCEPTED)
    ProposalViews.Detail check(
            @PathVariable long id, @Valid @RequestBody ProposalViews.Action input) {
        return service.check(id, input.revision());
    }

    @PostMapping(AUTHOR + "/{id}/submissions")
    ProposalViews.Detail submit(
            @PathVariable long id, @Valid @RequestBody ProposalViews.Action input) {
        return service.submit(id, input.revision());
    }

    @PostMapping(ADMIN + "/{id}/decisions")
    ProposalViews.Detail decide(
            @PathVariable long id, @Valid @RequestBody ProposalViews.Review input) {
        return service.decide(id, input);
    }
}
