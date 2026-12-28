-- Stable stage IDs keep self-assessments intact. Skills refer to the original lesson IDs.
ALTER TABLE career_stage ADD COLUMN sort_order smallint NOT NULL DEFAULT 0,
    ADD COLUMN label varchar(80) NOT NULL DEFAULT '', ADD COLUMN experience varchar(80) NOT NULL DEFAULT '';
ALTER TABLE career_skill ADD COLUMN title varchar(200),
    ADD COLUMN mandatory boolean NOT NULL DEFAULT true,
    ADD COLUMN needs_quiz boolean NOT NULL DEFAULT true,
    ADD COLUMN exercise_id bigint REFERENCES exercise(id);
CREATE TABLE career_track(
 slug varchar(40) PRIMARY KEY, revision integer NOT NULL CHECK(revision>0),
 live integer, archived boolean NOT NULL DEFAULT false, draft jsonb NOT NULL
);
CREATE TABLE career_version(
 slug varchar(40) NOT NULL REFERENCES career_track(slug), revision integer NOT NULL,
 action text NOT NULL, actor bigint REFERENCES account(id) ON DELETE SET NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(), document jsonb NOT NULL,
 PRIMARY KEY(slug,revision)
);
ALTER TABLE career_track ADD CONSTRAINT career_live_fk FOREIGN KEY(slug,live)
 REFERENCES career_version(slug,revision) DEFERRABLE INITIALLY DEFERRED;
CREATE TABLE career_goal(
 user_id bigint PRIMARY KEY REFERENCES account(id) ON DELETE CASCADE,
 slug varchar(40) NOT NULL REFERENCES career_track(slug), level text NOT NULL
);
CREATE TABLE career_attempt(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 user_id bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
 slug varchar(40) NOT NULL, revision integer NOT NULL,
 score integer NOT NULL, total integer NOT NULL, level text NOT NULL,
 submitted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(slug,revision) REFERENCES career_version(slug,revision)
);
CREATE INDEX career_attempt_user_idx ON career_attempt(user_id,slug,revision,id DESC);

-- Called both for upgrades with V26 data and after the optional local seed.
CREATE FUNCTION register_career_library() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 UPDATE career_stage SET
   sort_order=array_position(ARRAY['fresher','junior','middle','senior'],level::text),
   label=initcap(level),
   experience=CASE level WHEN 'fresher' THEN '0 – 1 năm' WHEN 'junior' THEN '1 – 2,5 năm'
      WHEN 'middle' THEN '2,5 – 4,5 năm' ELSE '4,5+ năm' END
 WHERE sort_order=0;
 WITH tests(track,questions) AS (VALUES
 ('java','[["Cấu trúc nào dùng cặp khóa và giá trị?","Map","List",0],["Cần tính nguyên tử cho hai lần ghi. Dùng gì?","Cache","Transaction",1],["API nhận lại cùng một lệnh thanh toán. Cần thuộc tính nào?","Idempotency","Phân trang",0],["Muốn chuyển dần từng endpoint khỏi hệ thống cũ. Chọn gì?","Big bang","Strangler Fig",1]]'::jsonb),
 ('frontend','[["Thẻ nào biểu diễn nội dung điều hướng?","div","nav",1],["Dữ liệu chỉ phụ thuộc vào props nên được xử lý thế nào?","Tính khi render","Sao chép vào state riêng",0],["Chỉ số nào phản ánh dịch chuyển bố cục?","CLS","TTFB",0],["Để hai nhóm nâng cấp UI độc lập, chọn gì?","Dùng chung biến toàn cục","Hợp đồng component có phiên bản",1]]'::jsonb),
 ('python','[["Kiểu nào bất biến?","tuple","list",0],["Cần dọn tài nguyên dù có ngoại lệ. Dùng gì?","pass","Context manager",1],["Cơ chế nào giới hạn tác vụ I/O đồng thời?","Semaphore","Đệ quy",0],["Cần so sánh kết quả hai hệ thống trước khi chuyển hẳn. Làm gì?","Xóa hệ thống cũ","Chạy đối chiếu song song",1]]'::jsonb),
 ('devops','[["Công cụ nào đóng gói runtime ứng dụng?","Docker","DNS",0],["Định danh nào giữ nguyên nội dung image?","latest","Digest",1],["Chỉ số nào đo thời gian 95% yêu cầu không vượt quá?","Trung bình","p95",1],["Chỉ tiêu nào mô tả thời gian khôi phục tối đa?","RTO","RPO",0]]'::jsonb),
 ('data','[["Hàm nào tính tổng trong SQL?","SUM","MAX",0],["Cần ghi mới hoặc cập nhật theo khóa. Dùng gì?","Append","Upsert",1],["Một khóa chiếm 90% bản ghi làm chậm một worker. Hiện tượng gì?","Schema drift","Data skew",1],["Muốn xác định báo cáo phụ thuộc một cột, cần gì?","Data lineage","Số dòng",0]]'::jsonb)
 ), sections AS (
 SELECT s.*, (SELECT jsonb_agg(jsonb_build_object('title',coalesce(k.title,l.title),
  'description',k.description,'lessonId',l.id,'mandatory',k.mandatory,'needsQuiz',k.needs_quiz,
  'exerciseId',k.exercise_id) ORDER BY k.position)
  FROM career_skill k JOIN lesson l ON l.id=k.lesson_id WHERE k.stage_id=s.id) skills
 FROM career_stage s WHERE NOT EXISTS (SELECT FROM career_track c WHERE c.slug=s.track)
 ), docs AS (
 SELECT s.track,jsonb_build_object('name',max(s.name),'summary','Học theo từng bậc qua tình huống thực tế và bài tập ứng dụng.',
 'position',CASE s.track WHEN 'java' THEN 1 WHEN 'frontend' THEN 2 WHEN 'python' THEN 3 WHEN 'devops' THEN 4 ELSE 5 END,
 'cover',CASE s.track WHEN 'frontend' THEN 'javascript' WHEN 'devops' THEN 'linux' ELSE s.track END,
 'questions',(SELECT jsonb_agg(jsonb_build_object('prompt',q->>0,'choices',jsonb_build_array(q->>1,q->>2),'answer',q->3))
 FROM tests t CROSS JOIN LATERAL jsonb_array_elements(t.questions) q WHERE t.track=s.track),
 'stages',jsonb_agg(jsonb_build_object('level',s.level,'label',s.label,'experience',s.experience,'title',s.title,
 'goal',s.goal,'project',s.project,'checks',jsonb_build_array(s.first_check,s.second_check),'labId',s.lab_id,'skills',s.skills)
 ORDER BY s.sort_order)) doc FROM sections s GROUP BY s.track
 ), added AS (
 INSERT INTO career_track(slug,revision,live,draft) SELECT track,1,1,doc FROM docs RETURNING slug,draft
 )
 INSERT INTO career_version(slug,revision,action,document) SELECT slug,1,'IMPORT',draft FROM added;
END $$;
SELECT register_career_library();
