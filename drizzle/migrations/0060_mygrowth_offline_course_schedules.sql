ALTER TABLE public.mygrowth_offline_courses ADD COLUMN IF NOT EXISTS default_location text;

CREATE TABLE public.mygrowth_offline_course_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  course_id uuid NOT NULL REFERENCES public.mygrowth_offline_courses(id) ON DELETE CASCADE,
  session_date date NOT NULL,
  start_time time NOT NULL,
  end_time time,
  location text NOT NULL,
  note text,
  created_by uuid NOT NULL,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mygrowth_offline_course_schedules_time_order CHECK (end_time IS NULL OR end_time > start_time)
);
GRANT ALL ON public.mygrowth_offline_course_schedules TO service_role;
ALTER TABLE public.mygrowth_offline_course_schedules ENABLE ROW LEVEL SECURITY;
CREATE INDEX mygrowth_offline_course_schedules_course_idx ON public.mygrowth_offline_course_schedules (course_id, session_date, start_time);
COMMENT ON TABLE public.mygrowth_offline_course_schedules IS 'Planned offline course sessions; RPC-only (mygrowth_edu_tenant), no client grants or policies.';

CREATE OR REPLACE FUNCTION public.mygrowth_course_list()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_edu_tenant(); BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '본사 교육팀만 조회할 수 있습니다.' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',c.id,'title',c.title,'training_type',c.training_type,'default_minutes',c.default_minutes,'description',c.description,'active',c.active,'updated_at',c.updated_at,'default_location',c.default_location,
   'schedules',coalesce((SELECT jsonb_agg(jsonb_build_object('id',s.id,'session_date',s.session_date,'start_time',to_char(s.start_time,'HH24:MI'),'end_time',to_char(s.end_time,'HH24:MI'),'location',s.location,'note',s.note) ORDER BY s.session_date, s.start_time) FROM public.mygrowth_offline_course_schedules s WHERE s.course_id=c.id AND s.tenant_id=t),'[]'::jsonb)
  ) ORDER BY c.active DESC, c.title) FROM public.mygrowth_offline_courses c WHERE c.tenant_id=t),'[]'::jsonb);
END $function$;

CREATE OR REPLACE FUNCTION public.mygrowth_course_save(_id uuid, _title text, _training_type text, _default_minutes integer, _description text, _active boolean, _default_location text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_edu_tenant(); r uuid; BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '본사 교육팀만 저장할 수 있습니다.' USING ERRCODE='42501'; END IF;
 IF char_length(coalesce(_default_location,''))>300 THEN RAISE EXCEPTION '장소는 300자까지 입력할 수 있습니다.' USING ERRCODE='22023'; END IF;
 r := public.mygrowth_course_save(_id,_title,_training_type,_default_minutes,_description,_active);
 UPDATE public.mygrowth_offline_courses SET default_location=nullif(btrim(_default_location),'') WHERE id=r AND tenant_id=t;
 RETURN r;
END $function$;

CREATE OR REPLACE FUNCTION public.mygrowth_course_schedule_save(_id uuid, _course_id uuid, _session_date date, _start_time time, _end_time time, _location text, _note text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_edu_tenant(); r uuid; BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '본사 교육팀만 저장할 수 있습니다.' USING ERRCODE='42501'; END IF;
 IF _session_date IS NULL OR _start_time IS NULL OR nullif(btrim(_location),'') IS NULL THEN RAISE EXCEPTION '교육 일자, 시작 시각, 장소를 입력해 주십시오.' USING ERRCODE='22023'; END IF;
 IF _end_time IS NOT NULL AND _end_time<=_start_time THEN RAISE EXCEPTION '종료 시각은 시작 시각보다 늦어야 합니다.' USING ERRCODE='22023'; END IF;
 IF char_length(btrim(_location))>300 OR char_length(coalesce(_note,''))>1000 THEN RAISE EXCEPTION '입력 길이를 확인해 주십시오.' USING ERRCODE='22023'; END IF;
 IF _id IS NULL THEN
  IF NOT EXISTS (SELECT 1 FROM public.mygrowth_offline_courses c WHERE c.id=_course_id AND c.tenant_id=t) THEN RAISE EXCEPTION '과정을 찾을 수 없습니다.' USING ERRCODE='42501'; END IF;
  INSERT INTO public.mygrowth_offline_course_schedules(tenant_id,course_id,session_date,start_time,end_time,location,note,created_by)
   VALUES(t,_course_id,_session_date,_start_time,_end_time,btrim(_location),nullif(btrim(_note),''),auth.uid()) RETURNING id INTO r;
 ELSE
  UPDATE public.mygrowth_offline_course_schedules SET session_date=_session_date,start_time=_start_time,end_time=_end_time,location=btrim(_location),note=nullif(btrim(_note),''),updated_by=auth.uid(),updated_at=now()
   WHERE id=_id AND tenant_id=t RETURNING id INTO r;
  IF r IS NULL THEN RAISE EXCEPTION '일정을 찾을 수 없습니다.' USING ERRCODE='42501'; END IF;
 END IF;
 RETURN r;
END $function$;

CREATE OR REPLACE FUNCTION public.mygrowth_course_schedule_delete(_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_edu_tenant(); r uuid; BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '본사 교육팀만 삭제할 수 있습니다.' USING ERRCODE='42501'; END IF;
 DELETE FROM public.mygrowth_offline_course_schedules WHERE id=_id AND tenant_id=t RETURNING id INTO r;
 IF r IS NULL THEN RAISE EXCEPTION '일정을 찾을 수 없습니다.' USING ERRCODE='42501'; END IF;
END $function$;

REVOKE EXECUTE ON FUNCTION public.mygrowth_course_save(uuid,text,text,integer,text,boolean,text) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.mygrowth_course_schedule_save(uuid,uuid,date,time,time,text,text) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.mygrowth_course_schedule_delete(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_course_save(uuid,text,text,integer,text,boolean,text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.mygrowth_course_schedule_save(uuid,uuid,date,time,time,text,text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.mygrowth_course_schedule_delete(uuid) TO authenticated, service_role;