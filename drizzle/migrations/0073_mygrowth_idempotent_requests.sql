CREATE OR REPLACE FUNCTION public.mygrowth_record_manager_coaching(_request_id uuid, _branch_id uuid, _trainer_id uuid, _title text, _training_date date, _location text, _actual_minutes integer, _topic text, _content text, _related_material text, _original_language text, _target_ids uuid[])
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _id uuid; _m text := nullif(btrim(coalesce(_related_material,'')),''); _prior uuid; _stored text;
BEGIN
 IF length(coalesce(_m,'')) > 5000 THEN RAISE EXCEPTION '필수 입력을 확인해 주십시오.' USING ERRCODE='22023'; END IF;
 -- 기존 저장 기능과 같은 잠금을 먼저 잡아, 같은 요청이 동시에 들어와도 한 번만 저장되게 한다.
 IF auth.uid() IS NOT NULL AND _request_id IS NOT NULL THEN
  PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text||_request_id::text,0));
  SELECT id INTO _prior FROM public.mygrowth_trainings WHERE created_by=auth.uid() AND request_id=_request_id;
 END IF;
 -- 권한·지점·대상 검사와 기록·참석 저장은 기존 기능이 그대로 수행한다(같은 요청·다른 내용이면 여기서 거부).
 _id := public.mygrowth_create_manager_coaching(_request_id,_branch_id,_trainer_id,_title,_training_date,_location,_actual_minutes,_actual_minutes,_topic,_content,NULL,_original_language,_target_ids);
 IF _prior IS NOT NULL THEN
  SELECT related_material INTO _stored FROM public.mygrowth_manager_coaching WHERE training_id=_id;
  IF _stored IS DISTINCT FROM _m THEN
   RAISE EXCEPTION '같은 요청으로 다른 기록을 저장할 수 없습니다.' USING ERRCODE='22023';
  END IF;
  RETURN _id;
 END IF;
 IF _m IS NOT NULL THEN
  UPDATE public.mygrowth_manager_coaching SET related_material=_m WHERE training_id=_id AND related_material IS NULL AND public.mygrowth_session_scope(_id);
  IF NOT FOUND THEN RAISE EXCEPTION '관련 자료를 저장하지 못했습니다.' USING ERRCODE='42501'; END IF;
  UPDATE public.mygrowth_trainings SET summary=concat_ws(E'\n',nullif(summary,''),'관련 자료: '||_m) WHERE id=_id AND session_kind='manager_coaching';
 END IF;
 RETURN _id;
END $function$;

CREATE OR REPLACE FUNCTION public.mygrowth_survey_submit(_survey uuid, _answers jsonb)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE s record; r uuid; prior record;
BEGIN
 SELECT * INTO s FROM public.mygrowth_surveys WHERE id=_survey FOR SHARE;
 IF NOT FOUND OR NOT public.is_mygrowth_reviewer() OR NOT public.mygrowth_owner_read_target(s.training_id) THEN
  RAISE EXCEPTION '설문에 응답할 수 있는 대상이 아닙니다.' USING ERRCODE='42501';
 END IF;
 -- 같은 답변이 다시 오면 처음 응답을 돌려주고, 다른 답변이면 거부한다(제출한 답변은 바뀌지 않는다).
 SELECT id,answers INTO prior FROM public.mygrowth_survey_responses WHERE survey_id=_survey AND user_id=auth.uid();
 IF FOUND THEN
  IF prior.answers = _answers THEN RETURN prior.id; END IF;
  RAISE EXCEPTION '이미 제출한 설문입니다. 제출한 답변은 바꿀 수 없습니다.' USING ERRCODE='23505';
 END IF;
 IF s.status<>'open' THEN RAISE EXCEPTION '마감된 설문입니다.' USING ERRCODE='22023'; END IF;
 IF NOT coalesce(public.mygrowth_survey_answers_valid(s.questions,_answers),false) THEN RAISE EXCEPTION '필수 문항과 답변을 확인해 주십시오.' USING ERRCODE='22023'; END IF;
 BEGIN
  INSERT INTO public.mygrowth_survey_responses(survey_id,user_id,answers) VALUES(_survey,auth.uid(),_answers) RETURNING id INTO r;
 EXCEPTION WHEN unique_violation THEN
  SELECT id,answers INTO prior FROM public.mygrowth_survey_responses WHERE survey_id=_survey AND user_id=auth.uid();
  IF FOUND AND prior.answers = _answers THEN RETURN prior.id; END IF;
  RAISE EXCEPTION '이미 제출한 설문입니다. 제출한 답변은 바꿀 수 없습니다.' USING ERRCODE='23505';
 END;
 RETURN r;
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
  -- 같은 교육에 같은 내용의 생성 요청이 다시 오면 처음 설문을 돌려주고, 내용이 다르면 거부한다.
  PERFORM pg_advisory_xact_lock(hashtextextended('mygrowth_survey:'||_training::text,0));
  SELECT * INTO cur FROM public.mygrowth_surveys WHERE training_id=_training;
  IF FOUND THEN
   IF cur.tenant_id=t AND cur.created_by=auth.uid() AND cur.title=btrim(_title) AND cur.description IS NOT DISTINCT FROM nullif(btrim(coalesce(_description,'')),'')
    AND cur.questions=_questions AND cur.anonymous=_anonymous AND cur.status=_status AND cur.template_id IS NOT DISTINCT FROM _template THEN
    RETURN cur.id;
   END IF;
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