-- 검수본 42쪽 주차별 콘텐츠 (추가만). 옛 칸(week·title·content_type·items)은 새 값에서 채웁니다.
CREATE FUNCTION public.mygrowth_ll_guide_rows_valid(_rows jsonb) RETURNS boolean
 LANGUAGE plpgsql IMMUTABLE SET search_path TO 'public'
AS $function$
DECLARE r jsonb;
BEGIN
 IF _rows IS NULL OR jsonb_typeof(_rows)<>'array' THEN RETURN false; END IF;
 IF jsonb_array_length(_rows) NOT BETWEEN 1 AND 20 THEN RETURN false; END IF;
 FOR r IN SELECT * FROM jsonb_array_elements(_rows) LOOP
  IF jsonb_typeof(r)<>'object' THEN RETURN false; END IF;
  IF coalesce(jsonb_typeof(r->'weeks'),'')<>'array' OR coalesce(jsonb_typeof(r->'tasks'),'')<>'array'
    OR coalesce(jsonb_typeof(r->'course_ids'),'')<>'array' OR coalesce(jsonb_typeof(r->'comments'),'')<>'string'
    OR coalesce(jsonb_typeof(r->'other_task'),'')<>'string' OR coalesce(r->>'learning_type','') NOT IN ('new','review') THEN RETURN false; END IF;
  IF jsonb_array_length(r->'weeks') NOT BETWEEN 1 AND 5
    OR EXISTS(SELECT 1 FROM jsonb_array_elements(r->'weeks') x WHERE x NOT IN ('1'::jsonb,'2'::jsonb,'3'::jsonb,'4'::jsonb,'5'::jsonb))
    OR (SELECT count(DISTINCT x) FROM jsonb_array_elements(r->'weeks') x)<>jsonb_array_length(r->'weeks') THEN RETURN false; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(r->'tasks') x WHERE x NOT IN ('"elearning"'::jsonb,'"roleplay"'::jsonb,'"quiz"'::jsonb,'"review"'::jsonb,'"other"'::jsonb))
    OR (SELECT count(DISTINCT x) FROM jsonb_array_elements(r->'tasks') x)<>jsonb_array_length(r->'tasks') THEN RETURN false; END IF;
  IF length(r->>'comments')>2000 OR length(r->>'other_task')>200 THEN RETURN false; END IF;
  IF (r->'tasks') ? 'other' THEN
   IF length(btrim(r->>'other_task'))<1 THEN RETURN false; END IF;
  ELSIF r->>'other_task'<>'' THEN RETURN false;
  END IF;
  IF jsonb_array_length(r->'course_ids')>10
    OR EXISTS(SELECT 1 FROM jsonb_array_elements(r->'course_ids') x WHERE jsonb_typeof(x)<>'string' OR (x#>>'{}') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
    OR (SELECT count(DISTINCT x) FROM jsonb_array_elements(r->'course_ids') x)<>jsonb_array_length(r->'course_ids') THEN RETURN false; END IF;
 END LOOP;
 RETURN true;
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_ll_guide_rows_valid(jsonb) FROM PUBLIC, anon, authenticated;

ALTER TABLE public.mygrowth_ll_weekly_contents
  ADD COLUMN target_country text CHECK (target_country ~ '^[A-Z]{2}$'),
  ADD COLUMN product text CHECK (length(btrim(product)) BETWEEN 1 AND 200),
  ADD COLUMN main_topic text CHECK (length(btrim(main_topic)) BETWEEN 1 AND 500),
  ADD COLUMN monthly_meeting text CHECK (length(monthly_meeting) <= 200),
  ADD COLUMN common_apply boolean NOT NULL DEFAULT false,
  ADD COLUMN guide_rows jsonb;
ALTER TABLE public.mygrowth_ll_weekly_contents ADD CONSTRAINT mygrowth_ll_weekly_contents_guide_check
  CHECK (guide_rows IS NULL OR (product IS NOT NULL AND main_topic IS NOT NULL AND public.mygrowth_ll_guide_rows_valid(guide_rows)));

CREATE TABLE public.mygrowth_ll_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_id uuid NOT NULL REFERENCES public.mygrowth_ll_weekly_contents(id),
  uploaded_by uuid NOT NULL,
  filename text NOT NULL CHECK (length(filename) BETWEEN 1 AND 200 AND filename !~ '[/\\]' AND lower(filename) ~ '\.(doc|docx|pdf|xls|xlsx|ppt|pptx|png|jpg|jpeg|gif|webp)$'),
  bytes bigint NOT NULL CHECK (bytes BETWEEN 1 AND 52428800),
  object_path text NOT NULL UNIQUE,
  ready boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz,
  archived_by uuid
);
CREATE INDEX mygrowth_ll_files_content_idx ON public.mygrowth_ll_files (content_id);
REVOKE ALL ON public.mygrowth_ll_files FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.mygrowth_ll_files TO service_role;
ALTER TABLE public.mygrowth_ll_files ENABLE ROW LEVEL SECURITY;

-- 교육팀은 전체, 러닝리더·스토어매니저는 전체 국가 또는 본인 매장 국가 대상만 봅니다.
CREATE FUNCTION public.mygrowth_ll_country_visible(_country text) RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
 SELECT public.mygrowth_edu_tenant() IS NOT NULL OR _country IS NULL OR EXISTS(
   SELECT 1 FROM public.mygrowth_staff_registry s JOIN public.departments d ON d.id=s.branch_id
   WHERE s.user_id=auth.uid() AND s.active AND d.country=_country
     AND (s.branch_id IS NOT DISTINCT FROM public.mygrowth_ll_leader_branch() OR public.mygrowth_has_branch_role(s.branch_id,'store_manager')))
$function$;
REVOKE ALL ON FUNCTION public.mygrowth_ll_country_visible(text) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.mygrowth_ll_guide_save(_id uuid, _year integer, _month integer, _country text, _product text, _main_topic text, _meeting text, _rows jsonb, _common boolean)
 RETURNS uuid
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_edu_tenant(); r uuid; clean jsonb; kept jsonb; first_row jsonb;
BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '본사 교육팀만 작성할 수 있습니다.' USING ERRCODE='42501'; END IF;
 IF _year IS NULL OR _year NOT BETWEEN 2000 AND 2100 OR _month IS NULL OR _month NOT BETWEEN 1 AND 12
   OR length(btrim(coalesce(_product,''))) NOT BETWEEN 1 AND 200 OR length(btrim(coalesce(_main_topic,''))) NOT BETWEEN 1 AND 500
   OR length(coalesce(_meeting,''))>200
   OR (_country IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.departments d WHERE d.is_active AND d.country=_country AND _country ~ '^[A-Z]{2}$'))
   OR NOT public.mygrowth_ll_guide_rows_valid(_rows) THEN
   RAISE EXCEPTION '기본 정보와 주차별 가이드를 확인해 주십시오.' USING ERRCODE='22023';
 END IF;
 IF _id IS NOT NULL THEN
  SELECT guide_rows INTO kept FROM public.mygrowth_ll_weekly_contents WHERE id=_id AND tenant_id=t AND archived_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION '콘텐츠를 찾을 수 없습니다.' USING ERRCODE='42501'; END IF;
 END IF;
 first_row := _rows->0;
 SELECT jsonb_agg(jsonb_build_object(
     'weeks', (SELECT jsonb_agg(w::int ORDER BY w::int) FROM jsonb_array_elements_text(e->'weeks') w),
     'comments', btrim(e->>'comments'),
     'tasks', CASE WHEN coalesce(_common,false) THEN first_row->'tasks' ELSE e->'tasks' END,
     'other_task', btrim(CASE WHEN coalesce(_common,false) THEN first_row->>'other_task' ELSE e->>'other_task' END),
     'learning_type', CASE WHEN coalesce(_common,false) THEN first_row->>'learning_type' ELSE e->>'learning_type' END,
     'course_ids', CASE WHEN coalesce(_common,false) THEN first_row->'course_ids' ELSE e->'course_ids' END) ORDER BY n)
   INTO clean FROM jsonb_array_elements(_rows) WITH ORDINALITY x(e,n);
 -- 새로 연결하는 강의는 공개 강의여야 합니다. 이미 연결돼 있던 강의는 비공개로 바뀌어도 유지할 수 있습니다.
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(clean) e, jsonb_array_elements_text(e->'course_ids') cid
   WHERE NOT EXISTS(SELECT 1 FROM public.courses c WHERE c.id::text=cid AND c.status='published')
     AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(kept,'[]'::jsonb)) o WHERE (o->'course_ids') ? cid)) THEN
   RAISE EXCEPTION '연결한 강의를 확인해 주십시오.' USING ERRCODE='22023';
 END IF;
 IF _id IS NULL THEN
  INSERT INTO public.mygrowth_ll_weekly_contents(tenant_id,year,month,week,title,content_type,items,created_by,target_country,product,main_topic,monthly_meeting,common_apply,guide_rows)
  VALUES(t,_year,_month,(SELECT min(w::int) FROM jsonb_array_elements(clean) e, jsonb_array_elements_text(e->'weeks') w),
    btrim(_product), clean->0->>'learning_type', jsonb_build_array(jsonb_build_object('type','text','body',btrim(_main_topic))),
    auth.uid(),_country,btrim(_product),btrim(_main_topic),nullif(btrim(coalesce(_meeting,'')),''),coalesce(_common,false),clean)
  RETURNING id INTO r;
 ELSE
  UPDATE public.mygrowth_ll_weekly_contents SET year=_year, month=_month,
    week=(SELECT min(w::int) FROM jsonb_array_elements(clean) e, jsonb_array_elements_text(e->'weeks') w),
    title=btrim(_product), content_type=clean->0->>'learning_type', items=jsonb_build_array(jsonb_build_object('type','text','body',btrim(_main_topic))),
    target_country=_country, product=btrim(_product), main_topic=btrim(_main_topic), monthly_meeting=nullif(btrim(coalesce(_meeting,'')),''),
    common_apply=coalesce(_common,false), guide_rows=clean, updated_at=now()
   WHERE id=_id RETURNING id INTO r;
 END IF;
 RETURN r;
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_ll_guide_save(uuid,integer,integer,text,text,text,text,jsonb,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_ll_guide_save(uuid,integer,integer,text,text,text,text,jsonb,boolean) TO authenticated, service_role;

-- 옛 구조 행(guide_rows 없음)은 한 행짜리 가이드로 바꿔 읽습니다. 저장된 값은 바꾸지 않습니다.
CREATE FUNCTION public.mygrowth_ll_guide_list(_year integer, _month integer, _country text)
 RETURNS TABLE(id uuid, year integer, month integer, target_country text, product text, main_topic text, monthly_meeting text, common_apply boolean, guide_rows jsonb, created_at timestamptz, files jsonb)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_ll_viewer_tenant();
BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '접근 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 RETURN QUERY
 SELECT w.id, w.year, w.month, w.target_country, coalesce(w.product,w.title), coalesce(w.main_topic,w.title), w.monthly_meeting, w.common_apply,
   (SELECT jsonb_agg(e.row || jsonb_build_object('courses', coalesce((
        SELECT jsonb_agg(jsonb_build_object('id',cid,'title',c.title) ORDER BY m)
        FROM jsonb_array_elements_text(e.row->'course_ids') WITH ORDINALITY y(cid,m)
        LEFT JOIN public.courses c ON c.id::text=cid AND c.status='published'),'[]'::jsonb)) ORDER BY e.n)
      FROM jsonb_array_elements(coalesce(w.guide_rows, jsonb_build_array(jsonb_build_object(
        'weeks', jsonb_build_array(w.week),
        'comments', coalesce((SELECT string_agg(i->>'body', E'\n') FROM jsonb_array_elements(w.items) i WHERE i->>'type'='text'),''),
        'tasks','[]'::jsonb,'other_task','','learning_type',w.content_type,
        'course_ids', coalesce((SELECT jsonb_agg(i->>'course_id') FROM jsonb_array_elements(w.items) i WHERE i->>'type'='course'),'[]'::jsonb))))) WITH ORDINALITY e(row,n)),
   w.created_at,
   coalesce((SELECT jsonb_agg(jsonb_build_object('id',f.id,'filename',f.filename,'bytes',f.bytes) ORDER BY f.created_at, f.id)
      FROM public.mygrowth_ll_files f WHERE f.content_id=w.id AND f.ready AND f.archived_at IS NULL),'[]'::jsonb)
 FROM public.mygrowth_ll_weekly_contents w
 WHERE w.tenant_id=t AND w.archived_at IS NULL
   AND (_year IS NULL OR w.year=_year) AND (_month IS NULL OR w.month=_month)
   AND (_country IS NULL OR w.target_country IS NULL OR w.target_country=_country)
   AND public.mygrowth_ll_country_visible(w.target_country)
 ORDER BY w.year DESC, w.month DESC, w.created_at DESC;
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_ll_guide_list(integer,integer,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_ll_guide_list(integer,integer,text) TO authenticated, service_role;

CREATE FUNCTION public.mygrowth_ll_can_edit(_content uuid) RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
 SELECT public.mygrowth_edu_tenant() IS NOT NULL AND EXISTS(SELECT 1 FROM public.mygrowth_ll_weekly_contents w
   WHERE w.id=_content AND w.tenant_id=public.mygrowth_edu_tenant() AND w.archived_at IS NULL)
$function$;
REVOKE ALL ON FUNCTION public.mygrowth_ll_can_edit(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_ll_can_edit(uuid) TO authenticated, service_role;

CREATE FUNCTION public.mygrowth_ll_file_reserve(_content uuid, _filename text, _bytes bigint) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE new_id uuid := gen_random_uuid();
BEGIN
 IF public.mygrowth_edu_tenant() IS NULL OR NOT public.mygrowth_ll_can_edit(_content) THEN RAISE EXCEPTION '관련 자료 등록 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 IF _filename IS NULL OR length(_filename) NOT BETWEEN 1 AND 200 OR _filename ~ '[/\\]' OR lower(_filename) !~ '\.(doc|docx|pdf|xls|xlsx|ppt|pptx|png|jpg|jpeg|gif|webp)$'
   OR _bytes IS NULL OR _bytes NOT BETWEEN 1 AND 52428800 THEN RAISE EXCEPTION '파일 종류와 50MB 이하 용량을 확인하십시오.' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('ll_file:'||_content::text,0));
 IF (SELECT count(*) FROM public.mygrowth_ll_files WHERE content_id=_content AND ready AND archived_at IS NULL)>=10 THEN
   RAISE EXCEPTION '관련 자료는 콘텐츠당 10개까지입니다.' USING ERRCODE='22023'; END IF;
 INSERT INTO public.mygrowth_ll_files(id,content_id,uploaded_by,filename,bytes,object_path)
 VALUES(new_id,_content,auth.uid(),_filename,_bytes,'ll/'||_content::text||'/'||new_id::text);
 RETURN jsonb_build_object('id',new_id,'path','ll/'||_content::text||'/'||new_id::text);
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_ll_file_reserve(uuid,text,bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_ll_file_reserve(uuid,text,bigint) TO authenticated, service_role;

CREATE FUNCTION public.mygrowth_ll_file_access(_file uuid) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_ll_viewer_tenant(); result jsonb;
BEGIN
 IF t IS NOT NULL THEN
  SELECT jsonb_build_object('path',f.object_path,'filename',f.filename,'bytes',f.bytes) INTO result
   FROM public.mygrowth_ll_files f JOIN public.mygrowth_ll_weekly_contents w ON w.id=f.content_id
   WHERE f.id=_file AND f.ready AND f.archived_at IS NULL AND w.archived_at IS NULL AND w.tenant_id=t
     AND public.mygrowth_ll_country_visible(w.target_country);
 END IF;
 IF result IS NULL THEN RAISE EXCEPTION '내려받기 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 RETURN result;
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_ll_file_access(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_ll_file_access(uuid) TO authenticated, service_role;

CREATE FUNCTION public.mygrowth_ll_file_archive(_file uuid) RETURNS void
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_edu_tenant();
BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '본사 교육팀만 감출 수 있습니다.' USING ERRCODE='42501'; END IF;
 UPDATE public.mygrowth_ll_files f SET archived_at=now(), archived_by=auth.uid() FROM public.mygrowth_ll_weekly_contents w
  WHERE f.id=_file AND f.archived_at IS NULL AND w.id=f.content_id AND w.tenant_id=t;
 IF NOT FOUND THEN RAISE EXCEPTION '자료를 찾을 수 없습니다.' USING ERRCODE='42501'; END IF;
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_ll_file_archive(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_ll_file_archive(uuid) TO authenticated, service_role;

-- 옛 저장 기능: 새 구조 행은 덮어쓰지 않습니다.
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
   WHERE id=_id AND tenant_id=t AND archived_at IS NULL AND guide_rows IS NULL RETURNING id INTO r;
  IF r IS NULL THEN RAISE EXCEPTION '콘텐츠를 찾을 수 없습니다.' USING ERRCODE='42501'; END IF;
 END IF;
 RETURN r;
END $function$;

-- 옛 조회 기능에도 같은 국가 범위를 적용합니다.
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
     AND public.mygrowth_ll_country_visible(w.target_country)
   ORDER BY w.month DESC, w.week DESC, w.created_at DESC;
END $function$;

-- 일정의 콘텐츠 선택도 볼 수 있는 국가 범위만 받습니다(이미 저장돼 있던 선택은 유지).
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
 IF _content_id IS NOT NULL
   AND NOT EXISTS(SELECT 1 FROM public.mygrowth_ll_schedules s WHERE s.branch_id=mine AND s.schedule_date=_date AND s.canceled_at IS NULL AND s.content_id=_content_id)
   AND NOT EXISTS(SELECT 1 FROM public.mygrowth_ll_weekly_contents w WHERE w.id=_content_id AND w.tenant_id=t AND w.archived_at IS NULL AND public.mygrowth_ll_country_visible(w.target_country)) THEN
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