CREATE TABLE public.mygrowth_ll_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  branch_id uuid NOT NULL REFERENCES public.departments(id),
  leader_id uuid NOT NULL,
  schedule_date date NOT NULL,
  kind text NOT NULL CHECK (kind IN ('relay','off')),
  content_id uuid REFERENCES public.mygrowth_ll_weekly_contents(id),
  attendee_ids uuid[] NOT NULL DEFAULT '{}' CHECK (cardinality(attendee_ids) <= 100),
  note text CHECK (note IS NULL OR length(note) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  canceled_at timestamptz,
  CONSTRAINT mygrowth_ll_schedules_off CHECK (kind='relay' OR (content_id IS NULL AND cardinality(attendee_ids)=0))
);
CREATE UNIQUE INDEX mygrowth_ll_schedules_day_idx ON public.mygrowth_ll_schedules (branch_id, schedule_date) WHERE canceled_at IS NULL;
CREATE INDEX mygrowth_ll_schedules_content_idx ON public.mygrowth_ll_schedules (content_id);
CREATE INDEX mygrowth_ll_schedules_tenant_idx ON public.mygrowth_ll_schedules (tenant_id);

CREATE TABLE public.mygrowth_ll_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  branch_id uuid NOT NULL REFERENCES public.departments(id),
  leader_id uuid NOT NULL,
  year integer NOT NULL CHECK (year BETWEEN 2000 AND 2100),
  month integer NOT NULL CHECK (month BETWEEN 1 AND 12),
  body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 5000),
  original_language text NOT NULL CHECK (original_language IN ('ko','en','ja','zh','yue')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (branch_id, year, month)
);
CREATE INDEX mygrowth_ll_reports_tenant_idx ON public.mygrowth_ll_reports (tenant_id, year, month);

CREATE TABLE public.mygrowth_ll_report_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES public.mygrowth_ll_reports(id),
  author_id uuid NOT NULL,
  body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 5000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX mygrowth_ll_report_feedback_report_idx ON public.mygrowth_ll_report_feedback (report_id);

REVOKE ALL ON public.mygrowth_ll_schedules, public.mygrowth_ll_reports, public.mygrowth_ll_report_feedback FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.mygrowth_ll_schedules, public.mygrowth_ll_reports, public.mygrowth_ll_report_feedback TO service_role;
ALTER TABLE public.mygrowth_ll_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mygrowth_ll_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mygrowth_ll_report_feedback ENABLE ROW LEVEL SECURITY;

-- 그 매장의 상세(참석자 이름·트레이너 피드백)를 볼 수 있는가: 본사 교육팀, 그 매장 러닝리더, 그 매장 스토어매니저.
CREATE FUNCTION public.mygrowth_ll_branch_detail(_branch uuid) RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
 SELECT public.mygrowth_ll_viewer_tenant() IS NOT NULL AND EXISTS(SELECT 1 FROM public.mygrowth_staff_registry s WHERE s.branch_id=_branch AND s.tenant_id=public.mygrowth_ll_viewer_tenant())
   AND (public.mygrowth_edu_tenant() IS NOT NULL OR _branch=public.mygrowth_ll_leader_branch() OR public.mygrowth_has_branch_role(_branch,'store_manager'))
$function$;
REVOKE ALL ON FUNCTION public.mygrowth_ll_branch_detail(uuid) FROM PUBLIC, anon, authenticated;

-- 목록으로 볼 수 있는 매장: 상세를 볼 수 있는 매장, 그리고 러닝리더에게는 같은 회사의 다른 매장(열람만).
CREATE FUNCTION public.mygrowth_ll_branches(_year integer, _month integer)
 RETURNS TABLE(branch_id uuid, branch_name text, leader_names text[], schedule_count integer, detail boolean, own boolean)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_ll_viewer_tenant(); mine uuid := public.mygrowth_ll_leader_branch();
BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '접근 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 RETURN QUERY
 SELECT d.id, d.name::text,
   coalesce((SELECT array_agg(p.full_name::text ORDER BY p.full_name) FROM public.mygrowth_staff_registry r JOIN public.profiles p ON p.user_id=r.user_id AND p.department_id=r.branch_id
     WHERE r.branch_id=d.id AND r.tenant_id=t AND r.active AND public.is_learning_leader(r.user_id)), ARRAY[]::text[]),
   (SELECT count(*)::int FROM public.mygrowth_ll_schedules s WHERE s.branch_id=d.id AND s.tenant_id=t AND s.canceled_at IS NULL
     AND extract(year FROM s.schedule_date)=_year AND extract(month FROM s.schedule_date)=_month),
   public.mygrowth_ll_branch_detail(d.id), d.id IS NOT DISTINCT FROM mine
 FROM public.departments d
 WHERE d.is_active AND d.country='KR' AND EXISTS(SELECT 1 FROM public.mygrowth_staff_registry r WHERE r.branch_id=d.id AND r.tenant_id=t AND r.active)
   AND (mine IS NOT NULL OR public.mygrowth_ll_branch_detail(d.id))
 ORDER BY (d.id IS DISTINCT FROM mine), d.name;
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_ll_branches(integer,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_ll_branches(integer,integer) TO authenticated, service_role;

-- 전파교육 참석 대상: 러닝리더 본인 매장의 현재 직원과 스토어매니저(본인·트레이너 제외).
CREATE FUNCTION public.mygrowth_ll_staff()
 RETURNS TABLE(user_id uuid, full_name text, is_manager boolean)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE mine uuid := public.mygrowth_ll_leader_branch();
BEGIN
 IF mine IS NULL THEN RAISE EXCEPTION '러닝리더만 사용할 수 있습니다.' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT r.user_id, coalesce(p.full_name,'이름 미등록')::text,
   EXISTS(SELECT 1 FROM public.mygrowth_assignments a WHERE a.user_id=r.user_id AND a.branch_id=mine AND a.role='store_manager' AND a.active)
  FROM public.mygrowth_staff_registry r JOIN public.profiles p ON p.user_id=r.user_id AND p.department_id=r.branch_id AND p.tenant_id=r.tenant_id
  WHERE r.branch_id=mine AND r.active AND r.user_id<>auth.uid()
    AND NOT EXISTS(SELECT 1 FROM public.mygrowth_education_team e WHERE e.user_id=r.user_id AND e.active)
  ORDER BY 3 DESC, 2;
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_ll_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_ll_staff() TO authenticated, service_role;

CREATE FUNCTION public.mygrowth_ll_schedule_save(_date date, _kind text, _content_id uuid, _attendee_ids uuid[], _note text)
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
REVOKE ALL ON FUNCTION public.mygrowth_ll_schedule_save(date,text,uuid,uuid[],text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_ll_schedule_save(date,text,uuid,uuid[],text) TO authenticated, service_role;

CREATE FUNCTION public.mygrowth_ll_schedule_cancel(_date date) RETURNS void
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE mine uuid := public.mygrowth_ll_leader_branch();
BEGIN
 IF mine IS NULL THEN RAISE EXCEPTION '러닝리더만 본인 매장 일정을 취소할 수 있습니다.' USING ERRCODE='42501'; END IF;
 UPDATE public.mygrowth_ll_schedules SET canceled_at=now() WHERE branch_id=mine AND schedule_date=_date AND canceled_at IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION '취소할 일정이 없습니다.' USING ERRCODE='22023'; END IF;
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_ll_schedule_cancel(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_ll_schedule_cancel(date) TO authenticated, service_role;

CREATE FUNCTION public.mygrowth_ll_schedule_month(_branch uuid, _year integer, _month integer)
 RETURNS TABLE(schedule_date date, kind text, content_id uuid, content_title text, attendee_count integer, attendees jsonb, note text)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_ll_viewer_tenant(); full_view boolean;
BEGIN
 full_view := public.mygrowth_ll_branch_detail(_branch);
 IF t IS NULL OR NOT (full_view OR (public.mygrowth_ll_leader_branch() IS NOT NULL AND EXISTS(SELECT 1 FROM public.mygrowth_staff_registry x WHERE x.branch_id=_branch AND x.tenant_id=t))) THEN
   RAISE EXCEPTION '접근 권한이 없습니다.' USING ERRCODE='42501';
 END IF;
 RETURN QUERY SELECT s.schedule_date, s.kind, s.content_id, w.title, cardinality(s.attendee_ids),
   CASE WHEN full_view THEN coalesce((SELECT jsonb_agg(jsonb_build_object('user_id',u,'full_name',coalesce(p.full_name,'이름 미등록')) ORDER BY p.full_name)
       FROM unnest(s.attendee_ids) u LEFT JOIN public.profiles p ON p.user_id=u),'[]'::jsonb) ELSE NULL END,
   CASE WHEN full_view THEN s.note ELSE NULL END
  FROM public.mygrowth_ll_schedules s LEFT JOIN public.mygrowth_ll_weekly_contents w ON w.id=s.content_id
  WHERE s.branch_id=_branch AND s.tenant_id=t AND s.canceled_at IS NULL AND extract(year FROM s.schedule_date)=_year AND extract(month FROM s.schedule_date)=_month
  ORDER BY s.schedule_date;
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_ll_schedule_month(uuid,integer,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_ll_schedule_month(uuid,integer,integer) TO authenticated, service_role;

CREATE FUNCTION public.mygrowth_ll_report_save(_year integer, _month integer, _body text, _language text)
 RETURNS uuid
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE mine uuid := public.mygrowth_ll_leader_branch(); t uuid; r uuid;
BEGIN
 IF mine IS NULL THEN RAISE EXCEPTION '러닝리더만 본인 매장 리포트를 작성할 수 있습니다.' USING ERRCODE='42501'; END IF;
 IF _year IS NULL OR _year NOT BETWEEN 2000 AND 2100 OR _month IS NULL OR _month NOT BETWEEN 1 AND 12
   OR length(btrim(coalesce(_body,''))) NOT BETWEEN 1 AND 5000 OR coalesce(_language,'') NOT IN ('ko','en','ja','zh','yue') THEN
   RAISE EXCEPTION '리포트 내용을 확인해 주십시오.' USING ERRCODE='22023';
 END IF;
 SELECT tenant_id INTO t FROM public.mygrowth_staff_registry WHERE user_id=auth.uid();
 INSERT INTO public.mygrowth_ll_reports(tenant_id,branch_id,leader_id,year,month,body,original_language)
 VALUES(t,mine,auth.uid(),_year,_month,btrim(_body),_language)
 ON CONFLICT (branch_id,year,month) DO UPDATE SET leader_id=auth.uid(), body=excluded.body, original_language=excluded.original_language, updated_at=now()
 RETURNING id INTO r;
 RETURN r;
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_ll_report_save(integer,integer,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_ll_report_save(integer,integer,text,text) TO authenticated, service_role;

CREATE FUNCTION public.mygrowth_ll_report_list(_year integer, _month integer)
 RETURNS TABLE(id uuid, branch_id uuid, branch_name text, leader_name text, body text, updated_at timestamptz, detail boolean, own boolean, feedback jsonb)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_ll_viewer_tenant(); mine uuid := public.mygrowth_ll_leader_branch();
BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '접근 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT r.id, r.branch_id, d.name::text, coalesce(p.full_name,'이름 미등록')::text, r.body, r.updated_at,
   public.mygrowth_ll_branch_detail(r.branch_id), r.branch_id IS NOT DISTINCT FROM mine,
   CASE WHEN public.mygrowth_ll_branch_detail(r.branch_id) THEN coalesce((SELECT jsonb_agg(jsonb_build_object('body',f.body,'author',coalesce(q.full_name,'이름 미등록'),'created_at',f.created_at) ORDER BY f.created_at)
       FROM public.mygrowth_ll_report_feedback f LEFT JOIN public.profiles q ON q.user_id=f.author_id WHERE f.report_id=r.id),'[]'::jsonb) ELSE NULL END
  FROM public.mygrowth_ll_reports r JOIN public.departments d ON d.id=r.branch_id LEFT JOIN public.profiles p ON p.user_id=r.leader_id
  WHERE r.tenant_id=t AND r.year=_year AND r.month=_month AND (mine IS NOT NULL OR public.mygrowth_ll_branch_detail(r.branch_id))
  ORDER BY (r.branch_id IS DISTINCT FROM mine), d.name;
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_ll_report_list(integer,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_ll_report_list(integer,integer) TO authenticated, service_role;

CREATE FUNCTION public.mygrowth_ll_report_feedback_add(_report uuid, _body text) RETURNS uuid
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_edu_tenant(); r uuid;
BEGIN
 IF t IS NULL OR NOT EXISTS(SELECT 1 FROM public.mygrowth_ll_reports x WHERE x.id=_report AND x.tenant_id=t) THEN
   RAISE EXCEPTION '본사 교육팀만 피드백을 작성할 수 있습니다.' USING ERRCODE='42501';
 END IF;
 IF length(btrim(coalesce(_body,''))) NOT BETWEEN 1 AND 5000 THEN RAISE EXCEPTION '피드백 내용을 확인해 주십시오.' USING ERRCODE='22023'; END IF;
 INSERT INTO public.mygrowth_ll_report_feedback(report_id,author_id,body) VALUES(_report,auth.uid(),btrim(_body)) RETURNING id INTO r;
 RETURN r;
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_ll_report_feedback_add(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_ll_report_feedback_add(uuid,text) TO authenticated, service_role;