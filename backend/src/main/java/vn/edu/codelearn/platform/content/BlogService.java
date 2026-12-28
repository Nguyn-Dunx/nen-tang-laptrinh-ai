package vn.edu.codelearn.platform.content;

import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.content.BlogController.Article;
import vn.edu.codelearn.platform.content.BlogController.Create;
import vn.edu.codelearn.platform.content.BlogController.Decision;
import vn.edu.codelearn.platform.content.BlogController.Draft;
import vn.edu.codelearn.platform.content.BlogController.Edit;
import vn.edu.codelearn.platform.content.BlogController.Entry;
import vn.edu.codelearn.platform.content.BlogController.Review;
import vn.edu.codelearn.platform.identity.CurrentUser;

@Service
class BlogService {
    private final JdbcClient db;
    private final CurrentUser user;
    private final JsonMapper json;

    BlogService(JdbcClient db, CurrentUser user, JsonMapper json) {
        this.db = db;
        this.user = user;
        this.json = json;
    }

    private Article decode(String text) {
        return json.readValue(text, Article.class);
    }

    private static final java.util.regex.Pattern LESSON_LINK =
            java.util.regex.Pattern.compile("\\]\\((/courses/[a-z0-9-]+/lessons/[a-z0-9-]+)\\)");

    List<Entry> published(String slug) {
        return db.sql(
                        """
 SELECT p.slug,r.document,r.reviewed_at FROM blog_post p
 JOIN blog_review r ON r.post_id=p.id AND r.revision=p.published_revision
 WHERE r.reason IS NULL AND (:slug='' OR p.slug=:slug)
 ORDER BY r.reviewed_at DESC,p.id DESC
 """)
                .param("slug", slug == null ? "" : slug)
                .query(
                        (rs, n) -> {
                            Article a = decode(rs.getString("document"));
                            var links =
                                    LESSON_LINK
                                            .matcher(a.markdown())
                                            .results()
                                            .map(match -> match.group(1))
                                            .distinct()
                                            .limit(20)
                                            .toList();
                            int minutes = (a.markdown().strip().split("\\s+").length + 199) / 200;
                            if (slug == null)
                                a =
                                        new Article(
                                                a.title(),
                                                a.summary(),
                                                a.byline(),
                                                a.category(),
                                                a.tags(),
                                                "");
                            return new Entry(
                                    rs.getString("slug"),
                                    a,
                                    rs.getObject("reviewed_at", OffsetDateTime.class),
                                    minutes,
                                    links);
                        })
                .list();
    }

    Entry read(String slug) {
        return published(slug).stream().findFirst().orElseThrow(BlogService::missing);
    }

    long pendingCount() {
        return db.sql("SELECT count(*) FROM blog_post WHERE state='REVIEW'")
                .query(Long.class)
                .single();
    }

    List<Draft> desk() {
        return find(null, false);
    }

    private List<Draft> find(Long id, boolean lock) {
        var actor = user.actor();
        return db.sql(
                        """
 SELECT * FROM blog_post WHERE (author_id=:me OR :admin) AND (:id=0 OR id=:id)
 ORDER BY updated_at DESC,id DESC
 """
                                + (lock ? " FOR UPDATE" : ""))
                .param("me", actor.id())
                .param("admin", actor.admin())
                .param("id", id == null ? 0L : id)
                .query(
                        (rs, n) ->
                                new Draft(
                                        rs.getLong("id"),
                                        rs.getString("slug"),
                                        decode(rs.getString("draft")),
                                        rs.getString("state"),
                                        rs.getLong("revision"),
                                        rs.getString("reason"),
                                        rs.getLong("author_id") == actor.id(),
                                        "REVIEW".equals(rs.getString("state"))
                                                ? rs.getObject("updated_at", OffsetDateTime.class)
                                                : null))
                .list();
    }

    private Draft get(long id, boolean lock) {
        return find(id, lock).stream().findFirst().orElseThrow(BlogService::missing);
    }

    private static ApiException missing() {
        return new ApiException(HttpStatus.NOT_FOUND, "BLOG_NOT_FOUND");
    }

    private static ApiException conflict() {
        return new ApiException(HttpStatus.CONFLICT, "BLOG_VERSION_CONFLICT");
    }

    List<Review> history(long id) {
        get(id, false);
        return db.sql("SELECT * FROM blog_review WHERE post_id=? ORDER BY revision DESC")
                .param(id)
                .query(
                        (rs, n) ->
                                new Review(
                                        rs.getLong("revision"),
                                        decode(rs.getString("document")),
                                        rs.getObject("reviewed_at", OffsetDateTime.class),
                                        rs.getString("reason"),
                                        rs.getLong("reviewer_id"),
                                        rs.getObject("submitted_at", OffsetDateTime.class)))
                .list();
    }

    @Transactional
    Draft create(Create input) {
        if (input.slug().equals("editor"))
            throw new ApiException(HttpStatus.CONFLICT, "BLOG_SLUG_EXISTS");
        long id =
                db.sql(
                                """
 INSERT INTO blog_post(slug,author_id,state,draft) VALUES (?,?,'DRAFT',?::jsonb)
 ON CONFLICT(slug) DO NOTHING RETURNING id
 """)
                        .params(
                                input.slug(),
                                user.idForRestrictedAction(),
                                json.writeValueAsString(input.article()))
                        .query(Long.class)
                        .optional()
                        .orElseThrow(
                                () -> new ApiException(HttpStatus.CONFLICT, "BLOG_SLUG_EXISTS"));
        return get(id, false);
    }

    private Draft locked(long id, long version, boolean reviewing) {
        user.idForRestrictedAction();
        var current = get(id, true);
        if (current.revision() != version || reviewing != current.state().equals("REVIEW"))
            throw conflict();
        if (!reviewing && !current.owned())
            throw new ApiException(HttpStatus.FORBIDDEN, "BLOG_OWNER_REQUIRED");
        return current;
    }

    @Transactional
    Draft edit(long id, Edit edit) {
        locked(id, edit.revision(), false);
        db.sql(
                        """
 UPDATE blog_post SET draft=?::jsonb,state='DRAFT',reason=NULL,revision=revision+1,updated_at=now() WHERE id=?
 """)
                .params(json.writeValueAsString(edit.article()), id)
                .update();
        return get(id, false);
    }

    @Transactional
    Draft submit(long id, long version) {
        if (!locked(id, version, false).state().equals("DRAFT")) throw conflict();
        db.sql(
                        "UPDATE blog_post SET state='REVIEW',reason=NULL,revision=revision+1,updated_at=now() WHERE id=?")
                .param(id)
                .update();
        return get(id, false);
    }

    @Transactional
    Draft decide(long id, Decision decision) {
        var current = locked(id, decision.revision(), true);
        if (!user.actor().admin() || current.owned())
            throw new ApiException(HttpStatus.FORBIDDEN, "BLOG_INDEPENDENT_REVIEW_REQUIRED");
        String reason = decision.approve() ? null : decision.reason();
        if (!decision.approve() && (reason == null || reason.isBlank()))
            throw new ApiException(HttpStatus.BAD_REQUEST, "BLOG_REASON_REQUIRED");
        db.sql(
                        """
 INSERT INTO blog_review(post_id,revision,reviewer_id,document,reason,submitted_at)
 SELECT id,revision,?,draft,?,updated_at FROM blog_post WHERE id=?
 """)
                .params(user.id(), reason, id)
                .update();
        db.sql(
                        """
 UPDATE blog_post SET state=?,reason=?,updated_at=now(),
 published_revision=CASE WHEN ? THEN revision ELSE published_revision END,revision=revision+1 WHERE id=?
 """)
                .params(decision.approve() ? "PUBLISHED" : "DRAFT", reason, decision.approve(), id)
                .update();
        return get(id, false);
    }
}
