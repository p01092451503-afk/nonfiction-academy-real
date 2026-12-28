CREATE TABLE public.mygrowth_ll_weekly_contents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  year integer NOT NULL CHECK (year BETWEEN 2000 AND 2100),
  month integer NOT NULL CHECK (month BETWEEN 1 AND 12),
  week integer NOT NULL CHECK (week BETWEEN 1 AND 6),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 200),
  content_type text NOT NULL CHECK (content_type IN ('new','review')),
  items jsonb NOT NULL CHECK (jsonb_typeof(items)='array' AND jsonb_array_length(items) BETWEEN 1 AND 20),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz
);
CREATE INDEX mygrowth_ll_weekly_contents_period_idx ON public.mygrowth_ll_weekly_contents (tenant_id, year, month, week);
REVOKE ALL ON public.mygrowth_ll_weekly_contents FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.mygrowth_ll_weekly_contents TO service_role;
ALTER TABLE public.mygrowth_ll_weekly_contents ENABLE ROW LEVEL SECURITY;

-- 호출자의 러닝리더 매장(없으면 null). 화면이 보낸 매장 값은 쓰지 않습니다.
CREATE FUNCTION public.mygrowth_ll_leader_branch() RETURNS uuid
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
 SELECT s.branch_id FROM public.mygrowth_staff_registry s
 JOIN public.profiles p ON p.user_id=s.user_id AND p.tenant_id=s.tenant_id AND p.department_id=s.branch_id
 JOIN public.departments d ON d.id=s.branch_id
 WHERE s.user_id=auth.uid() AND s.active AND d.is_active AND d.country='KR'
   AND public.is_mygrowth_reviewer() AND public.is_learning_leader(auth.uid())
 LIMIT 1
$function$;
REVOKE ALL ON FUNCTION public.mygrowth_ll_leader_branch() FROM PUBLIC, anon, authenticated;

-- 호출자가 Learning Leader 자료를 볼 수 있는 회사: 본사 교육팀, 러닝리더, 스토어매니저.
CREATE FUNCTION public.mygrowth_ll_viewer_tenant() RETURNS uuid
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
 SELECT CASE WHEN NOT public.is_mygrowth_reviewer() THEN NULL ELSE coalesce(
   public.mygrowth_edu_tenant(),
   (SELECT s.tenant_id FROM public.mygrowth_staff_registry s WHERE s.user_id=auth.uid() AND s.active
     AND (s.branch_id=public.mygrowth_ll_leader_branch() OR public.mygrowth_has_branch_role(s.branch_id,'store_manager')) LIMIT 1)) END
$function$;
REVOKE ALL ON FUNCTION public.mygrowth_ll_viewer_tenant() FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.mygrowth_ll_course_search(_keyword text)
 RETURNS TABLE(id uuid, title text)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
 IF public.mygrowth_edu_tenant() IS NULL THEN RAISE EXCEPTION '본사 교육팀만 검색할 수 있습니다.' USING ERRCODE='42501'; END IF;
 IF length(btrim(coalesce(_keyword,''))) NOT BETWEEN 1 AND 100 THEN RETURN; END IF;
 RETURN QUERY SELECT c.id, c.title::text FROM public.courses c
   WHERE c.status='published' AND position(lower(btrim(_keyword)) in lower(c.title))>0 ORDER BY c.title LIMIT 20;
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_ll_course_search(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_ll_course_search(text) TO authenticated, service_role;

CREATE FUNCTION public.mygrowth_ll_content_save(_id uuid, _year integer, _month integer, _week integer, _title text, _content_type text, _items jsonb)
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
REVOKE ALL ON FUNCTION public.mygrowth_ll_content_save(uuid,integer,integer,integer,text,text,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_ll_content_save(uuid,integer,integer,integer,text,text,jsonb) TO authenticated, service_role;

CREATE FUNCTION public.mygrowth_ll_content_archive(_id uuid) RETURNS void
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_edu_tenant();
BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '본사 교육팀만 보관할 수 있습니다.' USING ERRCODE='42501'; END IF;
 UPDATE public.mygrowth_ll_weekly_contents SET archived_at=now() WHERE id=_id AND tenant_id=t AND archived_at IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION '콘텐츠를 찾을 수 없습니다.' USING ERRCODE='42501'; END IF;
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_ll_content_archive(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_ll_content_archive(uuid) TO authenticated, service_role;

CREATE FUNCTION public.mygrowth_ll_content_list(_year integer, _month integer)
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
REVOKE ALL ON FUNCTION public.mygrowth_ll_content_list(integer,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_ll_content_list(integer,integer) TO authenticated, service_role;