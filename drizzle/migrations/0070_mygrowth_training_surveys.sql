CREATE FUNCTION public.mygrowth_survey_questions_valid(q jsonb)
 RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $function$
 SELECT CASE WHEN jsonb_typeof(q)='array' THEN
  jsonb_array_length(q) BETWEEN 1 AND 30
  AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(q) e WHERE
      jsonb_typeof(e)<>'object'
   OR coalesce(e->>'id','') !~ '^[A-Za-z0-9_-]{1,40}$'
   OR coalesce(e->>'type','') NOT IN ('single','multi','text','scale')
   OR length(btrim(coalesce(e->>'text',''))) NOT BETWEEN 1 AND 500
   OR jsonb_typeof(coalesce(e->'required','false'::jsonb))<>'boolean'
   OR (coalesce(e->>'type','') IN ('single','multi') AND CASE WHEN jsonb_typeof(e->'options')='array' THEN
        jsonb_array_length(e->'options') NOT BETWEEN 2 AND 10
        OR EXISTS(SELECT 1 FROM jsonb_array_elements(e->'options') o WHERE jsonb_typeof(o)<>'string' OR length(btrim(o#>>'{}')) NOT BETWEEN 1 AND 200)
       ELSE true END))
  AND (SELECT count(DISTINCT e->>'id') FROM jsonb_array_elements(q) e)=jsonb_array_length(q)
 ELSE false END
$function$;

CREATE FUNCTION public.mygrowth_survey_answers_valid(q jsonb, a jsonb)
 RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path TO 'public'
AS $function$
DECLARE e jsonb; v jsonb; x jsonb; n int; required boolean; seen text[];
BEGIN
 IF jsonb_typeof(q) IS DISTINCT FROM 'array' OR jsonb_typeof(a) IS DISTINCT FROM 'object' THEN RETURN false; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_object_keys(a) key WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(q) e2 WHERE e2->>'id'=key)) THEN RETURN false; END IF;
 FOR e IN SELECT * FROM jsonb_array_elements(q) LOOP
  v := a->(e->>'id'); required := coalesce((e->>'required')::boolean,false);
  IF v IS NULL OR jsonb_typeof(v)='null' THEN
   IF required THEN RETURN false; END IF; CONTINUE;
  END IF;
  IF e->>'type'='text' THEN
   IF jsonb_typeof(v)<>'string' THEN RETURN false; END IF;
   IF length(v#>>'{}')>2000 THEN RETURN false; END IF;
   IF required AND btrim(v#>>'{}')='' THEN RETURN false; END IF;
  ELSIF e->>'type'='scale' THEN
   IF jsonb_typeof(v)<>'number' THEN RETURN false; END IF;
   IF (v#>>'{}') !~ '^[1-5]$' THEN RETURN false; END IF;
  ELSIF e->>'type'='single' THEN
   n := jsonb_array_length(e->'options');
   IF jsonb_typeof(v)<>'number' THEN RETURN false; END IF;
   IF (v#>>'{}') !~ '^[0-9]$' THEN RETURN false; END IF;
   IF (v#>>'{}')::int>=n THEN RETURN false; END IF;
  ELSE
   n := jsonb_array_length(e->'options'); seen := '{}';
   IF jsonb_typeof(v)<>'array' THEN RETURN false; END IF;
   IF required AND jsonb_array_length(v)=0 THEN RETURN false; END IF;
   FOR x IN SELECT * FROM jsonb_array_elements(v) LOOP
    IF jsonb_typeof(x)<>'number' THEN RETURN false; END IF;
    IF (x#>>'{}') !~ '^[0-9]$' THEN RETURN false; END IF;
    IF (x#>>'{}')::int>=n OR (x#>>'{}')=ANY(seen) THEN RETURN false; END IF;
    seen := seen || (x#>>'{}');
   END LOOP;
  END IF;
 END LOOP;
 RETURN true;
END $function$;

CREATE TABLE public.mygrowth_survey_templates (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 200),
 description text CHECK (length(coalesce(description,''))<=2000),
 questions jsonb NOT NULL CHECK (public.mygrowth_survey_questions_valid(questions)),
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 archived_at timestamptz
);
CREATE TABLE public.mygrowth_surveys (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 training_id uuid NOT NULL UNIQUE REFERENCES public.mygrowth_trainings(id),
 template_id uuid REFERENCES public.mygrowth_survey_templates(id),
 title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 200),
 description text CHECK (length(coalesce(description,''))<=2000),
 questions jsonb NOT NULL CHECK (public.mygrowth_survey_questions_valid(questions)),
 anonymous boolean NOT NULL DEFAULT false,
 status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.mygrowth_survey_responses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 survey_id uuid NOT NULL REFERENCES public.mygrowth_surveys(id),
 user_id uuid NOT NULL,
 answers jsonb NOT NULL,
 submitted_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (survey_id, user_id)
);
COMMENT ON COLUMN public.mygrowth_survey_responses.user_id IS '한 사람 한 번 제출을 지키기 위해 저장. 익명 설문은 결과 조회 기능이 응답자를 내보내지 않음';
ALTER TABLE public.mygrowth_survey_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mygrowth_surveys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mygrowth_survey_responses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mygrowth_survey_templates, public.mygrowth_surveys, public.mygrowth_survey_responses FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.mygrowth_survey_template_list()
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_edu_tenant();
BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '본사 교육팀만 조회할 수 있습니다.' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'title',title,'description',description,'questions',questions,'updated_at',updated_at) ORDER BY updated_at DESC,id)
  FROM public.mygrowth_survey_templates WHERE tenant_id=t AND archived_at IS NULL),'[]'::jsonb);
END $function$;

CREATE FUNCTION public.mygrowth_survey_template_save(_id uuid, _title text, _description text, _questions jsonb)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_edu_tenant(); r uuid;
BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '본사 교육팀만 관리할 수 있습니다.' USING ERRCODE='42501'; END IF;
 IF length(btrim(coalesce(_title,''))) NOT BETWEEN 1 AND 200 OR length(coalesce(_description,''))>2000 OR NOT coalesce(public.mygrowth_survey_questions_valid(_questions),false) THEN
  RAISE EXCEPTION '설문 제목과 문항을 확인해 주십시오.' USING ERRCODE='22023';
 END IF;
 IF _id IS NULL THEN
  INSERT INTO public.mygrowth_survey_templates(tenant_id,title,description,questions,created_by)
  VALUES(t,btrim(_title),nullif(btrim(coalesce(_description,'')),''),_questions,auth.uid()) RETURNING id INTO r;
 ELSE
  UPDATE public.mygrowth_survey_templates SET title=btrim(_title),description=nullif(btrim(coalesce(_description,'')),''),questions=_questions,updated_at=now()
  WHERE id=_id AND tenant_id=t AND archived_at IS NULL RETURNING id INTO r;
  IF r IS NULL THEN RAISE EXCEPTION '템플릿을 찾을 수 없습니다.' USING ERRCODE='42501'; END IF;
 END IF;
 RETURN r;
END $function$;

CREATE FUNCTION public.mygrowth_survey_template_copy(_id uuid)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_edu_tenant(); r uuid;
BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '본사 교육팀만 관리할 수 있습니다.' USING ERRCODE='42501'; END IF;
 INSERT INTO public.mygrowth_survey_templates(tenant_id,title,description,questions,created_by)
 SELECT t,left(title,190)||' (복사본)',description,questions,auth.uid() FROM public.mygrowth_survey_templates WHERE id=_id AND tenant_id=t AND archived_at IS NULL RETURNING id INTO r;
 IF r IS NULL THEN RAISE EXCEPTION '템플릿을 찾을 수 없습니다.' USING ERRCODE='42501'; END IF;
 RETURN r;
END $function$;

CREATE FUNCTION public.mygrowth_survey_list()
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_edu_tenant();
BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '본사 교육팀만 조회할 수 있습니다.' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',s.id,'title',s.title,'description',s.description,'questions',s.questions,'anonymous',s.anonymous,'status',s.status,
   'training_id',tr.id,'training_title',tr.title,'training_date',tr.training_date,'branch_name',d.name,
   'response_count',(SELECT count(*) FROM public.mygrowth_survey_responses r WHERE r.survey_id=s.id),
   'target_count',(SELECT count(*) FROM public.mygrowth_training_targets x WHERE x.training_id=tr.id AND x.attendance_status='attended'),
   'created_at',s.created_at) ORDER BY tr.training_date DESC,s.created_at DESC)
  FROM public.mygrowth_surveys s JOIN public.mygrowth_trainings tr ON tr.id=s.training_id JOIN public.departments d ON d.id=tr.branch_id
  WHERE s.tenant_id=t),'[]'::jsonb);
END $function$;

CREATE FUNCTION public.mygrowth_survey_save(_id uuid, _training uuid, _template uuid, _title text, _description text, _questions jsonb, _anonymous boolean, _status text)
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

CREATE FUNCTION public.mygrowth_survey_results(_survey uuid)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_edu_tenant(); s record;
BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '본사 교육팀만 조회할 수 있습니다.' USING ERRCODE='42501'; END IF;
 SELECT sv.*,tr.title AS training_title,tr.training_date,d.name AS branch_name INTO s FROM public.mygrowth_surveys sv JOIN public.mygrowth_trainings tr ON tr.id=sv.training_id JOIN public.departments d ON d.id=tr.branch_id WHERE sv.id=_survey AND sv.tenant_id=t;
 IF NOT FOUND THEN RAISE EXCEPTION '설문을 찾을 수 없습니다.' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object(
  'survey',jsonb_build_object('id',s.id,'title',s.title,'description',s.description,'questions',s.questions,'anonymous',s.anonymous,'status',s.status,'training_id',s.training_id,'training_title',s.training_title,'training_date',s.training_date,'branch_name',s.branch_name),
  'target_count',(SELECT count(*) FROM public.mygrowth_training_targets x WHERE x.training_id=s.training_id AND x.attendance_status='attended'),
  'responses',coalesce((SELECT jsonb_agg(jsonb_build_object(
     'respondent',CASE WHEN s.anonymous THEN NULL ELSE coalesce(p.full_name,'이름 미등록') END,
     'submitted_at',CASE WHEN s.anonymous THEN NULL ELSE r.submitted_at END,
     'answers',r.answers) ORDER BY CASE WHEN s.anonymous THEN md5(r.id::text) ELSE to_char(r.submitted_at,'YYYYMMDDHH24MISSUS') END)
    FROM public.mygrowth_survey_responses r LEFT JOIN public.profiles p ON p.user_id=r.user_id WHERE r.survey_id=s.id),'[]'::jsonb));
END $function$;

CREATE FUNCTION public.mygrowth_survey_for_training(_training uuid)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE s record;
BEGIN
 IF NOT public.is_mygrowth_reviewer() OR NOT public.mygrowth_owner_read_target(_training) THEN RETURN NULL; END IF;
 SELECT * INTO s FROM public.mygrowth_surveys WHERE training_id=_training;
 IF NOT FOUND THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('id',s.id,'title',s.title,'description',s.description,'questions',s.questions,'anonymous',s.anonymous,'status',s.status,
  'my_response',(SELECT jsonb_build_object('answers',r.answers,'submitted_at',r.submitted_at) FROM public.mygrowth_survey_responses r WHERE r.survey_id=s.id AND r.user_id=auth.uid()));
END $function$;

CREATE FUNCTION public.mygrowth_survey_submit(_survey uuid, _answers jsonb)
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

REVOKE ALL ON FUNCTION public.mygrowth_survey_questions_valid(jsonb), public.mygrowth_survey_answers_valid(jsonb,jsonb), public.mygrowth_survey_template_list(), public.mygrowth_survey_template_save(uuid,text,text,jsonb), public.mygrowth_survey_template_copy(uuid), public.mygrowth_survey_list(), public.mygrowth_survey_save(uuid,uuid,uuid,text,text,jsonb,boolean,text), public.mygrowth_survey_results(uuid), public.mygrowth_survey_for_training(uuid), public.mygrowth_survey_submit(uuid,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_survey_template_list(), public.mygrowth_survey_template_save(uuid,text,text,jsonb), public.mygrowth_survey_template_copy(uuid), public.mygrowth_survey_list(), public.mygrowth_survey_save(uuid,uuid,uuid,text,text,jsonb,boolean,text), public.mygrowth_survey_results(uuid), public.mygrowth_survey_for_training(uuid), public.mygrowth_survey_submit(uuid,jsonb) TO authenticated, service_role;