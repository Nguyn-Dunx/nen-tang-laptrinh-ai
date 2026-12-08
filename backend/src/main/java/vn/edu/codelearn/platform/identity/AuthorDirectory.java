package vn.edu.codelearn.platform.identity;

import java.util.List;

public interface AuthorDirectory {

    Page listAuthors(String query, int page, int size);

    record Author(long id, String email, boolean emailVerified) {}

    record Page(List<Author> items, long totalElements) {}
}
