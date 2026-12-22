package vn.edu.codelearn.platform.content;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import vn.edu.codelearn.platform.common.ApiException;

@Service
class CatalogSearchService {
    private static final int PAGE_SIZE = 20;
    static final int LAST_PAGE = 99;
    private final CatalogSearchRepository repository;

    CatalogSearchService(CatalogSearchRepository repository) {
        this.repository = repository;
    }

    CatalogSearch.Page search(String rawQuery, CatalogSearch.Type type, int page) {
        String query = rawQuery.strip();
        if (query.length() < 2 || query.codePoints().anyMatch(Character::isISOControl)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR");
        }
        var matches = repository.search(query, type, PAGE_SIZE + 1, page * PAGE_SIZE);
        return new CatalogSearch.Page(
                matches.subList(0, Math.min(PAGE_SIZE, matches.size())),
                page,
                page < LAST_PAGE && matches.size() > PAGE_SIZE);
    }
}
