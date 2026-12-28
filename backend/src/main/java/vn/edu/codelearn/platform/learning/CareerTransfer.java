package vn.edu.codelearn.platform.learning;

import jakarta.validation.Validator;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.JacksonException;
import tools.jackson.core.StreamReadFeature;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.identity.CurrentUser;

@Service
class CareerTransfer {
    static final int MAX_BYTES = 5 * 1024 * 1024;
    private final CareerEditor editor;
    private final CareerTransferStore store;
    private final CurrentUser current;
    private final Validator validator;
    private final JdbcClient jdbc;
    private static final JsonMapper JSON =
            JsonMapper.builder()
                    .enable(
                            DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES,
                            DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
                    .enable(StreamReadFeature.STRICT_DUPLICATE_DETECTION)
                    .build();

    CareerTransfer(
            CareerEditor editor,
            CareerTransferStore store,
            CurrentUser current,
            Validator validator,
            JdbcClient jdbc) {
        this.editor = editor;
        this.store = store;
        this.current = current;
        this.validator = validator;
        this.jdbc = jdbc;
    }

    record File(String payload, String sha256) {}

    record Row(String slug, String name, String action, int revision) {}

    record Summary(
            List<Row> tracks,
            Set<String> courses,
            int lessons,
            int quizzes,
            int tasks,
            int tests,
            int reused,
            List<String> conflicts) {}

    record Preview(UUID ticket, Summary summary) {}

    record Entry(
            UUID ticket,
            Long actor,
            OffsetDateTime appliedAt,
            String slugs,
            int courses,
            int lessons,
            int exercises,
            int drafts) {}

    private record Plan(Summary summary, Map<Long, Long> lessons, Map<Long, Long> tasks) {}

    private long admin() {
        var actor = current.actor();
        if (!actor.admin()) throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN");
        return actor.id();
    }

    static ApiException invalid() {
        return new ApiException(HttpStatus.BAD_REQUEST, "CAREER_FILE_INVALID");
    }

    static ApiException stale() {
        return new ApiException(HttpStatus.CONFLICT, "CAREER_IMPORT_STALE");
    }

    private static String digest(String input) {
        try {
            return java.util.HexFormat.of()
                    .formatHex(
                            java.security.MessageDigest.getInstance("SHA-256")
                                    .digest(
                                            input.getBytes(
                                                    java.nio.charset.StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private void validate(CareerBundle bundle) {
        if (bundle == null || !validator.validate(bundle).isEmpty()) throw invalid();
        bundle.validateLinks();
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    File download(String slug) {
        admin();
        var pack = store.exportLive(slug);
        validate(pack);
        var payload = JSON.writeValueAsString(pack);
        var file = new File(payload, digest(payload));
        if (JSON.writeValueAsBytes(file).length > MAX_BYTES) throw invalid();
        return file;
    }

    private static Map<String, CareerEditor.Draft> indexed(List<CareerEditor.Draft> drafts) {
        var map = new HashMap<String, CareerEditor.Draft>();
        drafts.forEach(d -> map.put(d.slug(), d));
        return map;
    }

    private Plan plan(CareerBundle pack) {
        var courses = new TreeSet<String>();
        var lessons = new TreeMap<Long, Long>();
        var tasks = new TreeMap<Long, Long>();
        var conflicts = new ArrayList<String>();
        var existing = new HashMap<String, Boolean>();
        int added = 0, quizzes = 0;
        var newLessons = new TreeSet<Long>();
        for (var lesson : pack.lessons()) {
            var page = lesson.page();
            String slug = page.course().slug();
            if (!existing.computeIfAbsent(slug, store::exists)) {
                courses.add(slug);
                added++;
                newLessons.add(lesson.id());
                if (!page.quiz().isEmpty()) quizzes++;
            } else {
                var id = store.matching(page);
                if (id == null)
                    conflicts.add(page.path() + " · Khóa, bài học hoặc quiz khác bản đích.");
                else lessons.put(lesson.id(), id);
            }
        }
        var counts = compareTasks(pack, lessons, tasks, conflicts, newLessons);
        var rows = compareTracks(pack, lessons, tasks);
        return new Plan(
                new Summary(
                        rows,
                        courses,
                        added,
                        quizzes,
                        counts.labs(),
                        counts.tests(),
                        lessons.size(),
                        conflicts),
                lessons,
                tasks);
    }

    private record Counts(int labs, int tests) {}

    private Counts compareTasks(
            CareerBundle pack,
            Map<Long, Long> lessons,
            Map<Long, Long> tasks,
            List<String> conflicts,
            Set<Long> newLessons) {
        int labs = 0, tests = 0;
        for (var task : pack.tasks()) {
            var owner = lessons.get(task.lessonId());
            if (owner == null && newLessons.contains(task.lessonId())) {
                labs++;
                tests += task.exercise().tests().size();
            } else if (owner != null) {
                var id = store.matching(owner, task.exercise());
                if (id == null)
                    conflicts.add(
                            task.exercise().title()
                                    + " · Bài tập, lời giải hoặc bộ test khác bản đích.");
                else tasks.put(task.id(), id);
            }
        }
        return new Counts(labs, tests);
    }

    private List<Row> compareTracks(
            CareerBundle pack, Map<Long, Long> lessons, Map<Long, Long> tasks) {
        var drafts = indexed(editor.list());
        var rows = new ArrayList<Row>();
        for (var t : pack.tracks()) {
            var d = drafts.get(t.slug());
            String action;
            if (d == null) action = "CREATE";
            else if (d.archived()) action = "REOPEN";
            else if (d.document().equals(CareerBundle.map(t.document(), lessons, tasks)))
                action = "SKIP";
            else if (!Integer.valueOf(d.revision()).equals(d.live())) action = "REPLACE";
            else action = "UPDATE";
            rows.add(new Row(t.slug(), t.document().name(), action, d == null ? 0 : d.revision()));
        }
        return rows;
    }

    private CareerBundle parse(byte[] bytes) {
        try {
            var file = JSON.readValue(bytes, File.class);
            if (file == null
                    || file.payload() == null
                    || !digest(file.payload()).equals(file.sha256())
                    || file.payload().contains("\\u0000")) throw invalid();
            var pack = JSON.readValue(file.payload(), CareerBundle.class);
            validate(pack);
            if (!JSON.writeValueAsString(pack).equals(file.payload())) throw invalid();
            return pack;
        } catch (JacksonException ex) {
            throw invalid();
        }
    }

    private boolean changed(Row row) {
        return !"SKIP".equals(row.action());
    }

    private void checkConsent(List<Row> changes, List<String> resolved) {
        var required =
                changes.stream()
                        .filter(r -> r.action().equals("REOPEN") || r.action().equals("REPLACE"))
                        .map(Row::slug)
                        .sorted()
                        .toList();
        if (!required.equals(resolved.stream().sorted().toList()))
            throw new ApiException(HttpStatus.CONFLICT, "CAREER_RESOLUTION_REQUIRED");
    }

    @Transactional(isolation = Isolation.SERIALIZABLE, timeout = 45)
    Preview process(byte[] bytes, UUID ticket, List<String> resolved) {
        var actor = admin();
        var pack = parse(bytes);
        var plan = plan(pack);
        var summary = plan.summary();
        var changes = summary.tracks().stream().filter(this::changed).toList();
        if (!summary.conflicts().isEmpty() || changes.isEmpty()) {
            if (ticket != null) throw stale();
            return new Preview(null, summary);
        }
        var fingerprint =
                digest(JSON.writeValueAsString(pack) + "\n" + JSON.writeValueAsString(plan));
        if (ticket == null) return reserve(actor, fingerprint, changes, summary);
        checkConsent(changes, resolved);
        if (jdbc.sql(
                                """
 UPDATE career_import SET applied_at=clock_timestamp() WHERE ticket=? AND actor=? AND fingerprint=?
 AND applied_at IS NULL AND created_at>clock_timestamp()-interval '15 minutes'
 """)
                        .params(ticket, actor, fingerprint)
                        .update()
                != 1) throw stale();
        store.insertNew(pack, plan.lessons(), plan.tasks());
        var docs = new HashMap<String, CareerDocument>();
        pack.tracks().forEach(t -> docs.put(t.slug(), t.document()));
        for (var row : changes) {
            var doc = CareerBundle.map(docs.get(row.slug()), plan.lessons(), plan.tasks());
            doc.validatePublication();
            editor.importDraft(row.slug(), row.revision(), doc);
        }
        return new Preview(null, summary);
    }

    private Preview reserve(long actor, String fingerprint, List<Row> changes, Summary summary) {
        jdbc.sql(
                        "DELETE FROM career_import WHERE applied_at IS NULL AND created_at < now()-interval '15 minutes'")
                .update();
        UUID key = UUID.randomUUID();
        jdbc.sql(
                        """
 INSERT INTO career_import(ticket,actor,fingerprint,slugs,courses,lessons,exercises,drafts)
 VALUES(?,?,?,?,?,?,?,?)
 """)
                .params(
                        key,
                        actor,
                        fingerprint,
                        String.join(", ", changes.stream().map(Row::slug).toList()),
                        summary.courses().size(),
                        summary.lessons(),
                        summary.tasks(),
                        changes.size())
                .update();
        return new Preview(key, summary);
    }

    List<Entry> history() {
        admin();
        return jdbc.sql(
                        """
 SELECT ticket, actor, applied_at, slugs, courses, lessons, exercises, drafts
 FROM career_import WHERE applied_at IS NOT NULL ORDER BY applied_at DESC LIMIT 20
 """)
                .query(Entry.class)
                .list();
    }
}
