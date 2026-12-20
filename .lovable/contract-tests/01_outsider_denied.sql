-- 계약 I1·I2·C8: 명단 밖 계정과 비로그인 호출자는 새 기능을 쓸 수 없다.
-- 저장하지 않는 시험: 끝에서 오류를 내어 전부 되돌리고, 결과는 오류 글로 돌려받는다.
DO $t$
DECLARE
  out text := ''; v text; q text; who record; qs text[];
  tr uuid := (SELECT id FROM public.mygrowth_trainings WHERE session_kind='education' ORDER BY training_date DESC LIMIT 1);
  emp uuid := '3f40adec-8cd0-412c-9423-eb8587751c63';
  br uuid := (SELECT department_id FROM public.profiles WHERE user_id='3f40adec-8cd0-412c-9423-eb8587751c63');
  qj text := $q$[{"id":"q1","type":"scale","text":"만족도","required":true}]$q$;
BEGIN
  qs := ARRAY[
   format('public.mygrowth_record_manager_coaching(gen_random_uuid(),%L,auth.uid(),''t'',current_date,''l'',10,''a'',''b'',''c'',''ko'',ARRAY[%L]::uuid[])',br,emp),
   'public.mygrowth_employee_feed()',
   format('public.mygrowth_staff_feed(%L)',emp),
   format('public.mygrowth_material_scope(%L)',tr),
   format('public.mygrowth_material_list(%L)',tr),
   format('public.mygrowth_material_reserve(%L,''a.pdf'',10)',tr),
   'public.mygrowth_branch_material_trainings()',
   'public.mygrowth_staff_growth_overview(NULL,NULL)',
   format('public.mygrowth_staff_academy(%L)',emp),
   'public.mygrowth_survey_template_list()',
   format('public.mygrowth_survey_template_save(NULL,''t'',NULL,%L::jsonb)',qj),
   'public.mygrowth_survey_template_copy(gen_random_uuid())',
   'public.mygrowth_survey_list()',
   format('public.mygrowth_survey_save(NULL,%L,NULL,''t'',NULL,%L::jsonb,false,''open'')',tr,qj),
   'public.mygrowth_survey_results(gen_random_uuid())',
   format('public.mygrowth_survey_for_training(%L)',tr),
   'public.mygrowth_survey_submit(gen_random_uuid(),''{}''::jsonb)',
   '(SELECT count(*) FROM public.mygrowth_surveys)',
   '(SELECT count(*) FROM public.mygrowth_survey_responses)',
   '(SELECT count(*) FROM public.mygrowth_materials)',
   '(SELECT count(*) FROM public.mygrowth_manager_coaching)',
   '(SELECT jsonb_array_length(public.dashboard_learner_details(''{}''::jsonb,NULL,''name'',10)))',
   '(SELECT jsonb_array_length(public.dashboard_learner_details(''{}''::jsonb,auth.uid(),''name'',10)))',
   'public.dashboard_metrics(''{}''::jsonb,NULL)',
   'public.dashboard_metrics(''{}''::jsonb,auth.uid())',
   '(SELECT count(*) FROM public.dashboard_filtered_user_ids(''{}''::jsonb,NULL))',
   'public.dashboard_weekly_summary(''{}''::jsonb,auth.uid())',
   'public.dashboard_access_heatmap(''{}''::jsonb,NULL)',
   'public.dashboard_dropoff_courses(''{}''::jsonb,auth.uid(),5)',
   'public.dashboard_sparklines(7)',
   'public.admin_dashboard_summary()',
   'public.admin_dashboard_insights()',
   'public.admin_course_stats()',
   'public.admin_site_summary_today()'
  ];
  FOR who IN SELECT * FROM (VALUES ('일반직원','154ab47f-33da-49b6-8167-77eecd46abc6','authenticated'),('일반관리자(명단 밖)','7f69eead-26cf-4912-9a31-7c472be64613','authenticated'),('일반러닝리더(명단 밖)','6645ec1e-97a9-43db-877d-5ea9e4b156d4','authenticated'),('비로그인',NULL,'anon')) x(label,uid,role) LOOP
    PERFORM set_config('request.jwt.claims', CASE WHEN who.uid IS NULL THEN json_build_object('role',who.role)::text ELSE json_build_object('sub',who.uid,'role','authenticated')::text END, true);
    EXECUTE 'SET LOCAL ROLE '||who.role;
    out := out || E'\n## '||who.label||E'\n';
    FOREACH q IN ARRAY qs LOOP
      BEGIN
        EXECUTE 'SELECT ('||q||')::text' INTO v;
        out := out || split_part(split_part(q,'public.',2),'(',1) || CASE WHEN q LIKE '%auth.uid()%' THEN '[본인범위]' ELSE '' END || '=통과(' || CASE WHEN length(coalesce(v,''))>8 THEN length(v)::text||'자' ELSE coalesce(v,'NULL') END || E')\n';
      EXCEPTION WHEN OTHERS THEN
        out := out || split_part(split_part(q,'public.',2),'(',1) || CASE WHEN q LIKE '%auth.uid()%' THEN '[본인범위]' ELSE '' END || '=거부(' || SQLSTATE || E')\n';
      END;
    END LOOP;
    EXECUTE 'RESET ROLE';
  END LOOP;
  RAISE EXCEPTION 'RESULT(전부 되돌림)%', out;
END $t$;
