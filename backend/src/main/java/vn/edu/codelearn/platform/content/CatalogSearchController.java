package vn.edu.codelearn.platform.content;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class CatalogSearchController {
    private final CatalogSearchService search;

    CatalogSearchController(CatalogSearchService search) {
        this.search = search;
    }

    @GetMapping("/api/v1/search")
    CatalogSearch.Page search(
            @RequestParam("q") @Size(max = 100) String query,
            @RequestParam(required = false) CatalogSearch.Type type,
            @RequestParam(defaultValue = "0") @Min(0) @Max(CatalogSearchService.LAST_PAGE)
                    int page) {
        return search.search(query, type, page);
    }
}
