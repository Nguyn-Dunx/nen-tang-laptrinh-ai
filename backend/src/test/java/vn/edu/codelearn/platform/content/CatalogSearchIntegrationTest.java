package vn.edu.codelearn.platform.content;

import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@EnabledIfEnvironmentVariable(named = "TEST_DB_URL", matches = "jdbc:postgresql:.+")
@SpringBootTest(
        properties = {
            "spring.datasource.url=${TEST_DB_URL}",
            "spring.datasource.username=${TEST_DB_USER}",
            "spring.datasource.password=${TEST_DB_PASSWORD}"
        })
@ActiveProfiles("dev")
@AutoConfigureMockMvc
@Sql("/catalog-fixtures.sql")
@Transactional
class CatalogSearchIntegrationTest {
    private static final String PATH = "/api/v1/search";
    @Autowired private MockMvc mvc;
    @Autowired private JdbcClient jdbc;

    @Test
    void guestsSeeOnlyPublishedMatchesAcrossAllThreeTypes() throws Exception {
        jdbc.sql(
                        "UPDATE course SET title = 'CatalogMatch course' WHERE slug IN ('alpha-fixture', 'draft-fixture')")
                .update();
        jdbc.sql(
                        "UPDATE lesson SET title = 'CatalogMatch hidden' WHERE slug IN ('draft-child', 'published-child')")
                .update();
        jdbc.sql(
                        """
                INSERT INTO lesson (course_id, slug, title, position, body_markdown, published_at)
                SELECT id, 'search-fixture', 'CatalogMatch lesson', 1, 'Test', CURRENT_TIMESTAMP
                FROM course WHERE slug = 'alpha-fixture'
                """)
                .update();
        jdbc.sql(
                        """
                INSERT INTO exercise (lesson_id, title, language, difficulty, statement_md, starter_code, grading_type, max_score)
                SELECT id, 'CatalogMatch exercise ' || slug, 'python', 'EASY', 'Test', '', 'OUTPUT_MATCH', 100
                FROM lesson WHERE slug IN ('search-fixture', 'draft-child', 'published-child')
                """)
                .update();

        mvc.perform(get(PATH).param("q", "CATALOGMATCH"))
                .andExpect(status().isOk())
                .andExpect(
                        jsonPath("$.items[*].title")
                                .value(
                                        containsInAnyOrder(
                                                "CatalogMatch course",
                                                "CatalogMatch lesson",
                                                "CatalogMatch exercise search-fixture")));
        mvc.perform(get(PATH).param("q", "CatalogMatch").param("type", "EXERCISE"))
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].courseSlug").value("alpha-fixture"))
                .andExpect(jsonPath("$.items[0].lessonSlug").value("search-fixture"));
    }

    @Test
    void boundsQueryAndTreatsWildcardCharactersAsLiteral() throws Exception {
        mvc.perform(get(PATH).param("q", "x")).andExpect(status().isBadRequest());
        mvc.perform(get(PATH).param("q", "Python").param("type", "ACCOUNT"))
                .andExpect(status().isBadRequest());
        mvc.perform(get(PATH).param("q", "Python").param("page", "100"))
                .andExpect(status().isBadRequest());
        mvc.perform(get(PATH).param("q", "%_"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items").isEmpty());
    }
}
