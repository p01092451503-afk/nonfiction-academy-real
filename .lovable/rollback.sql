-- My Growth 게시 전 안정화: 2026-12-18 이후 적용한 저장 구조 변경을 되돌리는 SQL
-- 실행 금지 문서입니다. 실제로 되돌릴 때는 필요한 구간만 골라 "새 변경"으로 적용합니다
-- (변경 이력 파일과 이력 행은 지우지 않습니다). 최신 변경부터 거꾸로 실행해야 합니다.
-- 되돌리기 전에 화면 코드도 해당 커밋 이전으로 돌려야 합니다(새 기능을 부르는 화면이 오류를 냅니다).
-- 작성 시점(2026-12-20) 자료: 설문 템플릿 0건, 설문 0건, 응답 0건, 관련 자료 값 0건 → 지금 되돌리면 잃는 자료 없음.

-- ═════════ 2차 개발(2026-12-28) ═════════
-- 최신 변경부터 거꾸로 실행합니다. 화면 코드를 먼저 2차 개발 이전으로 돌려야 합니다.

-- ───────── 0082 mygrowth_ll_weekly_guide_and_files (칸 6개·표 1개·서버 기능 추가, 기존 기능 3개 교체) ─────────
-- 주의: 되돌리면 새 구조로 저장한 Product·Main Topic·주차별 가이드와 관련 자료 목록이 사라집니다. 먼저 건수를 확인하십시오.
--   SELECT count(*) FROM public.mygrowth_ll_weekly_contents WHERE guide_rows IS NOT NULL;
--   SELECT count(*) FROM public.mygrowth_ll_files;
-- 저장소의 실제 파일(mygrowth-materials 의 ll/ 경로)은 지우지 않습니다. 함수 mygrowth-ll-files 도 함께 삭제합니다.
-- 앱 화면을 0082 이전 버전으로 되돌린 뒤에 실행합니다.
CREATE OR REPLACE FUNCTION public.mygrowth_ll_content_save(_id uuid, _year integer, _month integer, _week integer, _title text, _content_type text, _items jsonb)
 RETURNS uuid
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_edu_tenant(); r uuid; clean jsonb;
BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '본사 교육팀만 작성할 수 있습니다.' USING ERRCODE='42501'; END IF;
 IF _year IS NULL OR _year NOT BETWEEN 2000 AND 2100 OR _month IS NULL OR _month NOT BETWEEN 1 AND 12 OR _week IS NULL OR _week NOT BETWEEN 1 AND 6
   OR length(btrim(coalesce(_title,''))) NOT BETWEEN 1 AND 200 OR coalesce(_content_type,'') NOT IN ('new','review')
   OR _items IS NULL OR jsonb_typeof(_items)<>'array' OR jsonb_array_length(_items) NOT BETWEEN 1 AND 20
   OR EXISTS(SELECT 1 FROM jsonb_array_elements(_items) e WHERE jsonb_typeof(e)<>'object' OR NOT (
       (e->>'type'='text' AND length(btrim(coalesce(e->>'body',''))) BETWEEN 1 AND 500)
       OR (e->>'type'='course' AND EXISTS(SELECT 1 FROM public.courses c WHERE c.id::text=e->>'course_id' AND c.status='published')))) THEN
   RAISE EXCEPTION '주차와 제목, 내용을 확인해 주십시오.' USING ERRCODE='22023';
 END IF;
 SELECT jsonb_agg(CASE WHEN e->>'type'='text' THEN jsonb_build_object('type','text','body',btrim(e->>'body'))
   ELSE jsonb_build_object('type','course','course_id',e->>'course_id') END ORDER BY n) INTO clean
   FROM jsonb_array_elements(_items) WITH ORDINALITY x(e,n);
 IF _id IS NULL THEN
  INSERT INTO public.mygrowth_ll_weekly_contents(tenant_id,year,month,week,title,content_type,items,created_by)
  VALUES(t,_year,_month,_week,btrim(_title),_content_type,clean,auth.uid()) RETURNING id INTO r;
 ELSE
  UPDATE public.mygrowth_ll_weekly_contents SET year=_year,month=_month,week=_week,title=btrim(_title),content_type=_content_type,items=clean,updated_at=now()
   WHERE id=_id AND tenant_id=t AND archived_at IS NULL RETURNING id INTO r;
  IF r IS NULL THEN RAISE EXCEPTION '콘텐츠를 찾을 수 없습니다.' USING ERRCODE='42501'; END IF;
 END IF;
 RETURN r;
END $function$;

CREATE OR REPLACE FUNCTION public.mygrowth_ll_content_list(_year integer, _month integer)
 RETURNS TABLE(id uuid, year integer, month integer, week integer, title text, content_type text, items jsonb)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_ll_viewer_tenant();
BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '접근 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT w.id, w.year, w.month, w.week, w.title, w.content_type,
   (SELECT jsonb_agg(CASE WHEN e->>'type'='course' THEN e || jsonb_build_object('title', c.title) ELSE e END ORDER BY n)
      FROM jsonb_array_elements(w.items) WITH ORDINALITY x(e,n)
      LEFT JOIN public.courses c ON c.id::text=e->>'course_id' AND c.status='published')
   FROM public.mygrowth_ll_weekly_contents w
   WHERE w.tenant_id=t AND w.archived_at IS NULL AND w.year=_year AND (_month IS NULL OR w.month=_month)
   ORDER BY w.month DESC, w.week DESC, w.created_at DESC;
END $function$;

CREATE OR REPLACE FUNCTION public.mygrowth_ll_schedule_save(_date date, _kind text, _content_id uuid, _attendee_ids uuid[], _note text)
 RETURNS uuid
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE mine uuid := public.mygrowth_ll_leader_branch(); t uuid; r uuid; people uuid[];
BEGIN
 IF mine IS NULL THEN RAISE EXCEPTION '러닝리더만 본인 매장 일정을 작성할 수 있습니다.' USING ERRCODE='42501'; END IF;
 SELECT tenant_id INTO t FROM public.mygrowth_staff_registry WHERE user_id=auth.uid();
 SELECT coalesce(array_agg(DISTINCT u ORDER BY u),'{}') INTO people FROM unnest(coalesce(_attendee_ids,'{}')) u;
 IF _date IS NULL OR coalesce(_kind,'') NOT IN ('relay','off') OR length(coalesce(_note,''))>1000
   OR (_kind='off' AND (_content_id IS NOT NULL OR cardinality(people)>0)) OR array_position(people,NULL) IS NOT NULL THEN
   RAISE EXCEPTION '날짜와 유형을 확인해 주십시오.' USING ERRCODE='22023';
 END IF;
 IF EXISTS(SELECT 1 FROM unnest(people) u WHERE u NOT IN (SELECT s.user_id FROM public.mygrowth_ll_staff() s)) THEN
   RAISE EXCEPTION '본인 매장의 현재 직원만 선택할 수 있습니다.' USING ERRCODE='42501';
 END IF;
 IF _content_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.mygrowth_ll_weekly_contents w WHERE w.id=_content_id AND w.tenant_id=t AND w.archived_at IS NULL) THEN
   RAISE EXCEPTION '콘텐츠를 확인해 주십시오.' USING ERRCODE='22023';
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('ll_schedule:'||mine::text||_date::text,0));
 UPDATE public.mygrowth_ll_schedules SET leader_id=auth.uid(), kind=_kind, content_id=_content_id, attendee_ids=people, note=nullif(btrim(coalesce(_note,'')),''), updated_at=now()
   WHERE branch_id=mine AND schedule_date=_date AND canceled_at IS NULL RETURNING id INTO r;
 IF r IS NULL THEN
  INSERT INTO public.mygrowth_ll_schedules(tenant_id,branch_id,leader_id,schedule_date,kind,content_id,attendee_ids,note)
  VALUES(t,mine,auth.uid(),_date,_kind,_content_id,people,nullif(btrim(coalesce(_note,'')),'')) RETURNING id INTO r;
 END IF;
 RETURN r;
END $function$;

DROP FUNCTION IF EXISTS public.mygrowth_ll_guide_save(uuid,integer,integer,text,text,text,text,jsonb,boolean);
DROP FUNCTION IF EXISTS public.mygrowth_ll_guide_list(integer,integer,text);
DROP FUNCTION IF EXISTS public.mygrowth_ll_file_reserve(uuid,text,bigint);
DROP FUNCTION IF EXISTS public.mygrowth_ll_file_access(uuid);
DROP FUNCTION IF EXISTS public.mygrowth_ll_file_archive(uuid);
DROP FUNCTION IF EXISTS public.mygrowth_ll_can_edit(uuid);
DROP FUNCTION IF EXISTS public.mygrowth_ll_country_visible(text);
DROP TABLE IF EXISTS public.mygrowth_ll_files;
ALTER TABLE public.mygrowth_ll_weekly_contents DROP CONSTRAINT IF EXISTS mygrowth_ll_weekly_contents_guide_check;
ALTER TABLE public.mygrowth_ll_weekly_contents DROP COLUMN IF EXISTS guide_rows, DROP COLUMN IF EXISTS common_apply,
  DROP COLUMN IF EXISTS monthly_meeting, DROP COLUMN IF EXISTS main_topic, DROP COLUMN IF EXISTS product, DROP COLUMN IF EXISTS target_country;
DROP FUNCTION IF EXISTS public.mygrowth_ll_guide_rows_valid(jsonb);

-- ───────── 0081 guard_learning_manager_position (「러닝 매니저」 직책은 관리자만 변경) ─────────
-- 되돌리면 본인이 직책을 바꿔 러닝리더 권한을 얻을 수 있게 되므로 권장하지 않습니다.
DROP TRIGGER IF EXISTS guard_learning_manager_position ON public.profiles;
DROP FUNCTION IF EXISTS public.guard_learning_manager_position();

-- ───────── 0080 mygrowth_survey_anonymous_and_cxe_stores (설문 익명 고정, CXE 매장 설정) ─────────
-- 되돌리면: 실명 설문을 다시 만들 수 있고, CXE 매장 설정이 지워집니다. 기존 설문·응답은 그대로입니다.
DROP TRIGGER IF EXISTS mygrowth_surveys_anonymous ON public.mygrowth_surveys;
DROP FUNCTION IF EXISTS public.mygrowth_check_survey_anonymous();
DROP FUNCTION IF EXISTS public.mygrowth_cxe_store_save(uuid,boolean,text);
DROP FUNCTION IF EXISTS public.mygrowth_cxe_store_list();
DROP TABLE IF EXISTS public.mygrowth_cxe_stores;

-- ───────── 0079 mygrowth_learning_leader_schedules_reports (일정·리포트·피드백 표 3개와 서버 기능) ─────────
-- 되돌리면: 러닝리더의 일정·리포트와 트레이너 피드백이 모두 지워집니다.
DROP FUNCTION IF EXISTS public.mygrowth_ll_report_feedback_add(uuid,text);
DROP FUNCTION IF EXISTS public.mygrowth_ll_report_list(integer,integer);
DROP FUNCTION IF EXISTS public.mygrowth_ll_report_save(integer,integer,text,text);
DROP FUNCTION IF EXISTS public.mygrowth_ll_schedule_month(uuid,integer,integer);
DROP FUNCTION IF EXISTS public.mygrowth_ll_schedule_cancel(date);
DROP FUNCTION IF EXISTS public.mygrowth_ll_schedule_save(date,text,uuid,uuid[],text);
DROP FUNCTION IF EXISTS public.mygrowth_ll_staff();
DROP FUNCTION IF EXISTS public.mygrowth_ll_branches(integer,integer);
DROP FUNCTION IF EXISTS public.mygrowth_ll_branch_detail(uuid);
DROP TABLE IF EXISTS public.mygrowth_ll_report_feedback;
DROP TABLE IF EXISTS public.mygrowth_ll_reports;
DROP TABLE IF EXISTS public.mygrowth_ll_schedules;

-- ───────── 0078 mygrowth_learning_leader_contents (주차별 콘텐츠 표 1개와 서버 기능 추가) ─────────
-- 되돌리면: 작성한 주차별 콘텐츠가 모두 지워집니다. 0079 를 먼저 되돌려야 합니다.
DROP FUNCTION IF EXISTS public.mygrowth_ll_content_list(integer,integer);
DROP FUNCTION IF EXISTS public.mygrowth_ll_content_archive(uuid);
DROP FUNCTION IF EXISTS public.mygrowth_ll_content_save(uuid,integer,integer,integer,text,text,jsonb);
DROP FUNCTION IF EXISTS public.mygrowth_ll_course_search(text);
DROP FUNCTION IF EXISTS public.mygrowth_ll_viewer_tenant();
DROP FUNCTION IF EXISTS public.mygrowth_ll_leader_branch();
DROP TABLE IF EXISTS public.mygrowth_ll_weekly_contents;

-- ───────── 0077 mygrowth_manager_coaching_titles (새 스토어매니저 코칭의 코칭명 3개 제한) ─────────
-- 되돌리면: 코칭명 제한만 풀립니다. 자료 변화 없음.
DROP TRIGGER IF EXISTS mygrowth_manager_title_check ON public.mygrowth_trainings;
DROP FUNCTION IF EXISTS public.mygrowth_check_manager_title();

-- ───────── 0076 mygrowth_coaching_items (Keep/Problem/Try 표 1개와 서버 기능 4개 추가) ─────────
-- 되돌리면: 저장한 Keep/Problem/Try 항목이 모두 지워집니다. 코칭 기록·내용·결과는 남습니다.
DROP FUNCTION IF EXISTS public.mygrowth_record_field_coaching_items(uuid,uuid,uuid,text,date,time without time zone,text,integer,text,text,uuid[],jsonb);
DROP FUNCTION IF EXISTS public.mygrowth_coaching_items_for(uuid);
DROP FUNCTION IF EXISTS public.mygrowth_light_history(integer);
DROP FUNCTION IF EXISTS public.mygrowth_coaching_focus();
DROP TABLE IF EXISTS public.mygrowth_coaching_items;

-- ───────── 0074 learning_leader_role (러닝리더 부여·해제 기능과 이력 추가, 화면 권한 값 1개의 기준 변경) ─────────
-- 되돌리면: 러닝리더 부여·해제 기능이 동작하지 않고 이력 표가 사라집니다(쌓인 이력 손실). 부여한 「러닝 리더」 권한은 user_roles 에 그대로 남습니다.
DROP TRIGGER IF EXISTS learning_leader_role_history ON public.user_roles;
DROP FUNCTION IF EXISTS public.log_learning_leader_role();
DROP FUNCTION IF EXISTS public.admin_set_learning_leader(uuid, boolean);
DROP FUNCTION IF EXISTS public.admin_learning_leader_history(uuid);
DO $rb$
DECLARE d text := pg_get_functiondef('public.mygrowth_screen_capabilities()'::regprocedure); n text;
BEGIN
  n := regexp_replace(d, '''learning_leader'',.*?,''employee''', '''learning_leader'',public.has_role(auth.uid(),''teacher''),''employee''');
  IF n = d THEN RAISE EXCEPTION 'mygrowth_screen_capabilities 정의가 예상과 다릅니다'; END IF;
  EXECUTE n;
END $rb$;
DROP FUNCTION IF EXISTS public.is_learning_leader(uuid);
DROP FUNCTION IF EXISTS public.is_learning_manager_position(text);
DROP TABLE IF EXISTS public.learning_leader_audit;

-- ───────── 0073 mygrowth_idempotent_requests (2026-12-20, 기능 3개의 중복 요청 처리만 변경, 자료·표 구조 변경 없음) ─────────
-- 되돌리면: 같은 요청에 「관련 자료」만 다른 재전송이 다시 조용히 통과하고(처음 내용 유지), 같은 답변 재제출이 오류가 됩니다.
CREATE OR REPLACE FUNCTION public.mygrowth_record_manager_coaching(_request_id uuid, _branch_id uuid, _trainer_id uuid, _title text, _training_date date, _location text, _actual_minutes integer, _topic text, _content text, _related_material text, _original_language text, _target_ids uuid[])
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _id uuid; _m text := nullif(btrim(coalesce(_related_material,'')),'');
BEGIN
 IF length(coalesce(_m,'')) > 5000 THEN RAISE EXCEPTION '필수 입력을 확인해 주십시오.' USING ERRCODE='22023'; END IF;
 -- 권한·지점·대상 검사와 기록·참석 저장은 기존 기능이 그대로 수행한다.
 _id := public.mygrowth_create_manager_coaching(_request_id,_branch_id,_trainer_id,_title,_training_date,_location,_actual_minutes,_actual_minutes,_topic,_content,NULL,_original_language,_target_ids);
 IF _m IS NOT NULL THEN
  UPDATE public.mygrowth_manager_coaching SET related_material=_m WHERE training_id=_id AND related_material IS NULL AND public.mygrowth_session_scope(_id);
  IF FOUND THEN
   UPDATE public.mygrowth_trainings SET summary=concat_ws(E'\n',nullif(summary,''),'관련 자료: '||_m) WHERE id=_id AND session_kind='manager_coaching';
  END IF;
 END IF;
 RETURN _id;
END $function$;

CREATE OR REPLACE FUNCTION public.mygrowth_survey_save(_id uuid, _training uuid, _template uuid, _title text, _description text, _questions jsonb, _anonymous boolean, _status text)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_edu_tenant(); r uuid; cur record; answered boolean;
BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '본사 교육팀만 관리할 수 있습니다.' USING ERRCODE='42501'; END IF;
 IF length(btrim(coalesce(_title,''))) NOT BETWEEN 1 AND 200 OR length(coalesce(_description,''))>2000 OR NOT coalesce(public.mygrowth_survey_questions_valid(_questions),false)
  OR _anonymous IS NULL OR coalesce(_status,'') NOT IN ('open','closed') THEN
  RAISE EXCEPTION '설문 제목과 문항을 확인해 주십시오.' USING ERRCODE='22023';
 END IF;
 IF _template IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.mygrowth_survey_templates WHERE id=_template AND tenant_id=t) THEN
  RAISE EXCEPTION '템플릿을 찾을 수 없습니다.' USING ERRCODE='42501';
 END IF;
 IF _id IS NULL THEN
  IF NOT EXISTS(SELECT 1 FROM public.mygrowth_trainings tr WHERE tr.id=_training AND tr.tenant_id=t AND tr.session_kind='education') THEN
   RAISE EXCEPTION '집합 교육을 찾을 수 없습니다.' USING ERRCODE='42501';
  END IF;
  IF EXISTS(SELECT 1 FROM public.mygrowth_surveys WHERE training_id=_training) THEN
   RAISE EXCEPTION '이 교육에는 이미 설문이 있습니다.' USING ERRCODE='23505';
  END IF;
  INSERT INTO public.mygrowth_surveys(tenant_id,training_id,template_id,title,description,questions,anonymous,status,created_by)
  VALUES(t,_training,_template,btrim(_title),nullif(btrim(coalesce(_description,'')),''),_questions,_anonymous,_status,auth.uid()) RETURNING id INTO r;
 ELSE
  SELECT * INTO cur FROM public.mygrowth_surveys WHERE id=_id AND tenant_id=t FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION '설문을 찾을 수 없습니다.' USING ERRCODE='42501'; END IF;
  answered := EXISTS(SELECT 1 FROM public.mygrowth_survey_responses WHERE survey_id=_id);
  IF answered AND (cur.questions IS DISTINCT FROM _questions OR cur.anonymous IS DISTINCT FROM _anonymous) THEN
   RAISE EXCEPTION '응답이 있는 설문은 문항과 익명 설정을 바꿀 수 없습니다.' USING ERRCODE='22023';
  END IF;
  UPDATE public.mygrowth_surveys SET title=btrim(_title),description=nullif(btrim(coalesce(_description,'')),''),questions=_questions,anonymous=_anonymous,status=_status,updated_at=now() WHERE id=_id RETURNING id INTO r;
 END IF;
 RETURN r;
END $function$;

CREATE OR REPLACE FUNCTION public.mygrowth_survey_submit(_survey uuid, _answers jsonb)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE s record; r uuid;
BEGIN
 SELECT * INTO s FROM public.mygrowth_surveys WHERE id=_survey FOR SHARE;
 IF NOT FOUND OR NOT public.is_mygrowth_reviewer() OR NOT public.mygrowth_owner_read_target(s.training_id) THEN
  RAISE EXCEPTION '설문에 응답할 수 있는 대상이 아닙니다.' USING ERRCODE='42501';
 END IF;
 IF s.status<>'open' THEN RAISE EXCEPTION '마감된 설문입니다.' USING ERRCODE='22023'; END IF;
 IF NOT coalesce(public.mygrowth_survey_answers_valid(s.questions,_answers),false) THEN RAISE EXCEPTION '필수 문항과 답변을 확인해 주십시오.' USING ERRCODE='22023'; END IF;
 IF EXISTS(SELECT 1 FROM public.mygrowth_survey_responses WHERE survey_id=_survey AND user_id=auth.uid()) THEN
  RAISE EXCEPTION '이미 제출한 설문입니다.' USING ERRCODE='23505';
 END IF;
 INSERT INTO public.mygrowth_survey_responses(survey_id,user_id,answers) VALUES(_survey,auth.uid(),_answers) RETURNING id INTO r;
 RETURN r;
END $function$;

-- ───────── 0072 dashboard_aggregates_caller_check (2026-12-20, 기존 집계 조회 10개에 호출자 검사 추가 = 접근을 좁힘) ─────────
-- 되돌리면 일반 직원과 로그인하지 않은 방문자도 관리자 집계 수치를 직접 요청할 수 있던 상태로 돌아갑니다. 권장하지 않습니다.
DO $rb$
DECLARE f record; d text; body text; n text;
BEGIN
  FOR f IN SELECT p.oid, p.proname, p.prosrc, pg_get_function_identity_arguments(p.oid) AS args
           FROM pg_proc p JOIN pg_namespace ns ON ns.oid=p.pronamespace
           WHERE ns.nspname='public' AND p.prosrc LIKE '%dashboard_caller_allowed(%' AND p.proname NOT IN ('dashboard_caller_allowed','dashboard_learner_details')
  LOOP
    body := regexp_replace(f.prosrc, '^.*?END IF;\n (RETURN \(|RETURN QUERY)\n', '');
    body := regexp_replace(body, '\n\)?;\nEND\n$', '');
    d := pg_get_functiondef(f.oid);
    n := replace(d, '$function$'||f.prosrc||'$function$', '$function$'||body||E';\n$function$');
    n := regexp_replace(n, E'\n LANGUAGE plpgsql\n', E'\n LANGUAGE sql\n');
    IF n = d THEN RAISE EXCEPTION '% 정의가 예상과 다릅니다', f.proname; END IF;
    EXECUTE n;
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%I(%s) TO anon', f.proname, f.args); -- 0072 이전 상태(비로그인 실행 가능)
  END LOOP;
  d := pg_get_functiondef('public.dashboard_learner_details(jsonb,uuid,text,integer)'::regprocedure);
  n := replace(d, 'WHERE public.dashboard_caller_allowed(p_leader_id)',
    E'WHERE public.has_role(auth.uid(), ''admin''::public.app_role)\n       OR public.has_role(auth.uid(), ''super_admin''::public.app_role)\n       OR (p_leader_id IS NOT NULL AND p_leader_id = auth.uid())');
  IF n = d THEN RAISE EXCEPTION 'dashboard_learner_details 정의가 예상과 다릅니다'; END IF;
  EXECUTE n;
END $rb$;
DROP FUNCTION IF EXISTS public.dashboard_caller_allowed(uuid);

-- ───────── 0071 mygrowth_survey_fk_indexes (추가만) ─────────
DROP INDEX IF EXISTS public.mygrowth_surveys_template_idx;
DROP INDEX IF EXISTS public.mygrowth_surveys_tenant_idx;
DROP INDEX IF EXISTS public.mygrowth_survey_templates_tenant_idx;

-- ───────── 0070 mygrowth_training_surveys (추가만) ─────────
-- 주의: 표를 지우면 그때까지 쌓인 설문·응답이 모두 사라집니다. 먼저 건수를 확인합니다.
--   SELECT (SELECT count(*) FROM public.mygrowth_survey_templates) t,(SELECT count(*) FROM public.mygrowth_surveys) s,(SELECT count(*) FROM public.mygrowth_survey_responses) r;
DROP FUNCTION IF EXISTS public.mygrowth_survey_submit(uuid,jsonb);
DROP FUNCTION IF EXISTS public.mygrowth_survey_for_training(uuid);
DROP FUNCTION IF EXISTS public.mygrowth_survey_results(uuid);
DROP FUNCTION IF EXISTS public.mygrowth_survey_save(uuid,uuid,uuid,text,text,jsonb,boolean,text);
DROP FUNCTION IF EXISTS public.mygrowth_survey_list();
DROP FUNCTION IF EXISTS public.mygrowth_survey_template_copy(uuid);
DROP FUNCTION IF EXISTS public.mygrowth_survey_template_save(uuid,text,text,jsonb);
DROP FUNCTION IF EXISTS public.mygrowth_survey_template_list();
DROP TABLE IF EXISTS public.mygrowth_survey_responses;
DROP TABLE IF EXISTS public.mygrowth_surveys;
DROP TABLE IF EXISTS public.mygrowth_survey_templates;
DROP FUNCTION IF EXISTS public.mygrowth_survey_answers_valid(jsonb,jsonb);
DROP FUNCTION IF EXISTS public.mygrowth_survey_questions_valid(jsonb);

-- ───────── 0069 mygrowth_staff_growth_overview (추가만) ─────────
DROP FUNCTION IF EXISTS public.mygrowth_staff_academy(uuid);
DROP FUNCTION IF EXISTS public.mygrowth_staff_growth_overview(date,date);

-- ───────── 0068 mygrowth_material_scope_branch_members (기존 기능의 열람 범위를 넓힘) ─────────
-- 되돌리면: 같은 지점 미참석 직원의 자료 열람이 다시 닫힙니다(참석자·담당자만 열람).
DROP FUNCTION IF EXISTS public.mygrowth_branch_material_trainings();
CREATE OR REPLACE FUNCTION public.mygrowth_material_scope(_training uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
 SELECT public.is_mygrowth_reviewer() AND EXISTS(SELECT 1 FROM public.mygrowth_trainings t WHERE t.id=_training AND t.session_kind='education' AND (public.mygrowth_session_scope(t.id) OR public.mygrowth_owner_read_target(t.id)))
$function$;
DROP FUNCTION IF EXISTS public.mygrowth_material_branch_member(uuid);

-- ───────── 0067 mygrowth_manager_coaching_related_material (칸 1개 추가 + 조회 결과에 항목 1개 추가) ─────────
-- 주의: 칸을 지우면 그때까지 저장된 「관련 자료」 글이 사라집니다. 교육 요약(summary)에 덧붙은 "관련 자료: …" 줄은 그대로 남습니다.
--   SELECT count(*) FROM public.mygrowth_manager_coaching WHERE related_material IS NOT NULL;
DO $rb$
DECLARE d text; n text; f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['public.mygrowth_employee_feed()','public.mygrowth_staff_feed(uuid)'] LOOP
    d := pg_get_functiondef(f::regprocedure);
    n := replace(d, '''related_material'',m.related_material,', '');
    IF n = d THEN RAISE EXCEPTION '% 정의가 예상과 다릅니다', f; END IF;
    EXECUTE n;
  END LOOP;
END $rb$;
DROP FUNCTION IF EXISTS public.mygrowth_record_manager_coaching(uuid,uuid,uuid,text,date,text,integer,text,text,text,text,uuid[]);
ALTER TABLE public.mygrowth_manager_coaching DROP CONSTRAINT IF EXISTS mygrowth_manager_coaching_related_material_check;
ALTER TABLE public.mygrowth_manager_coaching DROP COLUMN IF EXISTS related_material;
COMMENT ON COLUMN public.mygrowth_manager_coaching.observation IS NULL;  -- 이전에는 설명이 없었습니다
COMMENT ON COLUMN public.mygrowth_manager_coaching.feedback IS NULL;
COMMENT ON COLUMN public.mygrowth_manager_coaching.next_action IS NULL;

-- ───────── 0066 dashboard_learner_details_caller_check (기존 기능에 호출자 검사를 추가 = 접근을 좁힘) ─────────
-- 되돌리면 로그인한 누구나 다른 회원의 학습 상세를 직접 요청할 수 있던 상태로 돌아갑니다. 권장하지 않습니다.
DO $rb$
DECLARE d text := pg_get_functiondef('public.dashboard_learner_details(jsonb,uuid,text,integer)'::regprocedure); n text;
BEGIN
  n := regexp_replace(d,
    'SELECT \* FROM combined\s+WHERE public\.has_role\(auth\.uid\(\), ''admin''::public\.app_role\)\s+OR public\.has_role\(auth\.uid\(\), ''super_admin''::public\.app_role\)\s+OR \(p_leader_id IS NOT NULL AND p_leader_id = auth\.uid\(\)\)\s+ORDER BY',
    E'SELECT * FROM combined\n    ORDER BY');
  IF n = d THEN RAISE EXCEPTION 'dashboard_learner_details 정의가 예상과 다릅니다'; END IF;
  EXECUTE n;
END $rb$;
-- 0066 이전의 실행 권한은 authenticated·service_role(2026-07 원본)이었고, 0066도 같은 권한을 다시 주었으므로 권한은 되돌릴 것이 없습니다.

-- ───────── 0065 dashboard_learners_include_no_department (기존 기능의 집계 대상을 넓힘) ─────────
-- 되돌리면: 지점이 없는 회원 1명이 관리자 학습자 상세·내려받기에서 다시 빠집니다(144명 → 143명).
DO $rb$
DECLARE
  d1 text := pg_get_functiondef('public.dashboard_filtered_user_ids(jsonb,uuid)'::regprocedure);
  d2 text := pg_get_functiondef('public.dashboard_learner_details(jsonb,uuid,text,integer)'::regprocedure);
  n1 text; n2 text;
BEGIN
  n1 := regexp_replace(d1,
    'LEFT JOIN public\.departments d ON d\.id = p\.department_id\s+LEFT JOIN scope_depts sd ON sd\.dept_id = d\.id\s+WHERE \(sd\.dept_id IS NOT NULL OR \(p\.department_id IS NULL AND p_leader_id IS NULL\)\)\s+AND ',
    E'JOIN public.departments d ON d.id = p.department_id\n  JOIN scope_depts sd ON sd.dept_id = d.id\n  WHERE ');
  n2 := regexp_replace(d2,
    'LEFT JOIN public\.departments d ON d\.id = p\.department_id\s+JOIN users u',
    E'JOIN public.departments d ON d.id = p.department_id\n    JOIN users u');
  IF n1 = d1 OR n2 = d2 THEN RAISE EXCEPTION 'dashboard 학습자 기능 정의가 예상과 다릅니다'; END IF;
  EXECUTE n1; EXECUTE n2;
END $rb$;
