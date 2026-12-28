CREATE TABLE public.mygrowth_coaching_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  training_id uuid NOT NULL REFERENCES public.mygrowth_trainings(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('keep','problem','try')),
  step text NOT NULL CHECK (step IN ('L','I','G','H','T')),
  position integer NOT NULL CHECK (position BETWEEN 1 AND 30),
  observed text NOT NULL CHECK (length(btrim(observed)) BETWEEN 1 AND 2000),
  feedback text CHECK (feedback IS NULL OR length(btrim(feedback)) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mygrowth_coaching_items_feedback CHECK ((kind='try') = (feedback IS NULL)),
  UNIQUE (training_id, position)
);
REVOKE ALL ON public.mygrowth_coaching_items FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.mygrowth_coaching_items TO service_role;
ALTER TABLE public.mygrowth_coaching_items ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.mygrowth_record_field_coaching_items(_request_id uuid, _branch_id uuid, _trainer_id uuid, _title text, _coached_on date, _started_time time without time zone, _location text, _actual_minutes integer, _content text, _result text, _target_ids uuid[], _items jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE existed boolean; result uuid; wanted jsonb; stored jsonb;
BEGIN
 IF NOT public.is_mygrowth_reviewer() THEN RAISE EXCEPTION '검수 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 IF _items IS NULL OR jsonb_typeof(_items)<>'array' OR jsonb_array_length(_items)>30 OR EXISTS(
   SELECT 1 FROM jsonb_array_elements(_items) e WHERE jsonb_typeof(e)<>'object'
     OR coalesce(e->>'kind','') NOT IN ('keep','problem','try')
     OR coalesce(e->>'step','') NOT IN ('L','I','G','H','T')
     OR length(btrim(coalesce(e->>'observed',''))) NOT BETWEEN 1 AND 2000
     OR CASE WHEN e->>'kind'='try' THEN nullif(btrim(coalesce(e->>'feedback','')),'') IS NOT NULL
             ELSE length(btrim(coalesce(e->>'feedback',''))) NOT BETWEEN 1 AND 2000 END
 ) THEN
   RAISE EXCEPTION 'Keep·Problem·Try 항목을 확인해 주십시오.' USING ERRCODE='22023';
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('kind',e->>'kind','step',e->>'step','observed',btrim(e->>'observed'),'feedback',CASE WHEN e->>'kind'='try' THEN NULL ELSE btrim(e->>'feedback') END) ORDER BY n),'[]'::jsonb)
   INTO wanted FROM jsonb_array_elements(_items) WITH ORDINALITY AS x(e,n);
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text||_request_id::text,0));
 existed := EXISTS(SELECT 1 FROM public.mygrowth_trainings WHERE created_by=auth.uid() AND request_id=_request_id);
 -- 권한·지점·대상 검사와 코칭·참석 저장은 기존 기능이 그대로 수행합니다.
 result := public.mygrowth_record_field_coaching(_request_id,_branch_id,_trainer_id,_title,_coached_on,_started_time,_location,_actual_minutes,_content,_result,_target_ids);
 IF existed THEN
   SELECT coalesce(jsonb_agg(jsonb_build_object('kind',kind,'step',step,'observed',observed,'feedback',feedback) ORDER BY position),'[]'::jsonb)
     INTO stored FROM public.mygrowth_coaching_items WHERE training_id=result;
   IF stored IS DISTINCT FROM wanted THEN RAISE EXCEPTION '같은 요청으로 다른 코칭을 저장할 수 없습니다.' USING ERRCODE='22023'; END IF;
   RETURN result;
 END IF;
 INSERT INTO public.mygrowth_coaching_items(training_id,kind,step,position,observed,feedback)
   SELECT result, e->>'kind', e->>'step', n::int, e->>'observed', e->>'feedback' FROM jsonb_array_elements(wanted) WITH ORDINALITY AS x(e,n);
 RETURN result;
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_record_field_coaching_items(uuid,uuid,uuid,text,date,time without time zone,text,integer,text,text,uuid[],jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_record_field_coaching_items(uuid,uuid,uuid,text,date,time without time zone,text,integer,text,text,uuid[],jsonb) TO authenticated, service_role;

CREATE FUNCTION public.mygrowth_coaching_items_for(_training uuid)
 RETURNS TABLE(kind text, step text, observed text, feedback text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 SELECT i.kind, i.step, i.observed, i.feedback FROM public.mygrowth_coaching_items i JOIN public.mygrowth_trainings t ON t.id=i.training_id
 WHERE i.training_id=_training AND public.is_mygrowth_reviewer() AND (
   public.mygrowth_owner_read_target(t.id)
   OR public.mygrowth_training_scope(t.tenant_id,t.branch_id)
   OR public.mygrowth_session_scope(t.id)
   OR EXISTS(SELECT 1 FROM public.mygrowth_training_targets x WHERE x.training_id=t.id AND public.mygrowth_staff_record_scope(x.user_id,t.id)))
 ORDER BY i.position
$function$;
REVOKE ALL ON FUNCTION public.mygrowth_coaching_items_for(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_coaching_items_for(uuid) TO authenticated, service_role;

CREATE FUNCTION public.mygrowth_light_history(_year integer)
 RETURNS TABLE(step text, keep_count integer, problem_count integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 SELECT i.step, (count(*) FILTER (WHERE i.kind='keep'))::int, (count(*) FILTER (WHERE i.kind='problem'))::int
 FROM public.mygrowth_coaching_items i JOIN public.mygrowth_trainings t ON t.id=i.training_id
 WHERE public.is_mygrowth_reviewer() AND i.kind IN ('keep','problem') AND t.session_kind='field_coaching'
   AND extract(year FROM t.training_date)=_year AND public.mygrowth_owner_read_target(t.id)
 GROUP BY i.step
$function$;
REVOKE ALL ON FUNCTION public.mygrowth_light_history(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_light_history(integer) TO authenticated, service_role;

CREATE FUNCTION public.mygrowth_coaching_focus()
 RETURNS TABLE(training_id uuid, steps text[])
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 SELECT t.id, array_agg(DISTINCT i.step) FROM public.mygrowth_coaching_items i JOIN public.mygrowth_trainings t ON t.id=i.training_id
 JOIN public.mygrowth_field_coaching c ON c.training_id=t.id
 WHERE public.is_mygrowth_reviewer() AND i.kind='problem' AND t.session_kind='field_coaching' AND public.mygrowth_training_scope(t.tenant_id,t.branch_id)
   AND (c.hq_visit OR t.record_mode='post_record' OR t.trainer_id=auth.uid() OR t.tenant_id=public.mygrowth_admin_tenant())
 GROUP BY t.id
$function$;
REVOKE ALL ON FUNCTION public.mygrowth_coaching_focus() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_coaching_focus() TO authenticated, service_role;