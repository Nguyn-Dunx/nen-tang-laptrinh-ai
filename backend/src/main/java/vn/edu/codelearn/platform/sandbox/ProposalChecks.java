package vn.edu.codelearn.platform.sandbox;

import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class ProposalChecks {
    private final JdbcClient jdbc;

    public ProposalChecks(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public record Job(
            long id,
            UUID token,
            int index,
            int total,
            String solution,
            String stdin,
            String expected) {
        @Override
        public String toString() {
            return "ProposalCheck[redacted]";
        }
    }

    public Optional<Job> claim(long leaseSeconds) {
        // Claim one test without holding a connection while waiting for Judge0.
        return jdbc.sql(
                        """
            WITH next_job AS (
                SELECT p.id, EXISTS (
                    SELECT 1 FROM published_lesson l JOIN course_author_assignment a ON a.course_id=l.course_id
                    JOIN account u ON u.id=a.author_id
                    WHERE l.id=p.lesson_id AND u.id=p.author_id AND u.role='AUTHOR'
                ) AS eligible FROM author_proposal p WHERE p.state='CHECKING'
                 AND (p.lease_until IS NULL OR p.lease_until < clock_timestamp())
                ORDER BY p.updated_at,p.id FOR UPDATE OF p SKIP LOCKED LIMIT 1
            ), cancelled AS (
                UPDATE author_proposal p SET state='CHECK_FAILED', check_error='ASSIGNMENT_INACTIVE',
                  lease_token=NULL,lease_until=NULL,updated_at=DEFAULT,revision=revision+1
                FROM next_job WHERE p.id=next_job.id AND NOT next_job.eligible
            )
            UPDATE author_proposal p SET lease_until=clock_timestamp()+make_interval(secs=>:lease),
              lease_token=gen_random_uuid() FROM next_job WHERE p.id=next_job.id AND next_job.eligible
            RETURNING p.id, p.lease_token, p.check_index,
               jsonb_array_length(p.document->'exercise'->'testCases') AS total,
               p.document->'exercise'->>'referenceSolution' AS solution,
               p.document->'exercise'->'testCases'->(p.check_index)->>'stdin' AS stdin,
               p.document->'exercise'->'testCases'->(p.check_index)->>'expectedOutput' AS expected
            """)
                .param("lease", leaseSeconds)
                .query(
                        (r, i) ->
                                new Job(
                                        r.getLong("id"),
                                        r.getObject("lease_token", UUID.class),
                                        r.getInt("check_index"),
                                        r.getInt("total"),
                                        r.getString("solution"),
                                        r.getString("stdin"),
                                        r.getString("expected")))
                .optional();
    }

    public void finish(Job job, String verdict) {
        boolean pass = "ACCEPTED".equals(verdict);
        String state =
                !pass ? "CHECK_FAILED" : job.index() + 1 == job.total() ? "VERIFIED" : "CHECKING";
        jdbc.sql(
                        """
            UPDATE author_proposal SET state=:state, check_error=:error, check_index=:completed,
               lease_token=NULL,lease_until=NULL,updated_at=DEFAULT,revision=revision+1
            WHERE id=:id AND state='CHECKING' AND lease_token=:token
            """)
                .param("state", state)
                .param("error", pass ? null : verdict)
                .param("completed", job.index() + (pass ? 1 : 0))
                .param("id", job.id())
                .param("token", job.token())
                .update();
    }
}
