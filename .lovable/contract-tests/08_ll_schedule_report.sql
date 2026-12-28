-- 계약 C12(일정·리포트·피드백). 다른 매장 러닝리더는 시험 안에서만 검수 명단에 올립니다. 끝에서 전부 되돌립니다.
DO $t$
DECLARE out text := ''; hq uuid := 'cb9d9aad-97cd-4a2e-b70c-e0ab271cc634'; emp uuid := '3f40adec-8cd0-412c-9423-eb8587751c63'; mgr uuid := 'a9b373bd-6534-4e33-afd5-f1da38bde80b';
  other uuid := '0b7775df-2bb6-4c26-9cdf-e85b3e518911'; br uuid := 'b0000000-0000-4000-8000-000000000011'; rid uuid; who record; q text; v text;
BEGIN
  INSERT INTO public.mygrowth_reviewers(user_id, note) VALUES (other, 'contract test') ON CONFLICT DO NOTHING;
  PERFORM set_config('request.jwt.claims', json_build_object('sub',hq,'role','authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  PERFORM public.admin_set_learning_leader(emp,true);
  PERFORM public.admin_set_learning_leader(other,true);
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub',emp,'role','authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  out := out || '참석 후보=' || (SELECT string_agg(full_name || CASE WHEN is_manager THEN '(매니저)' ELSE '' END, ',') FROM public.mygrowth_ll_staff()) || E'\n';
  PERFORM public.mygrowth_ll_schedule_save('2026-12-28','relay',NULL,ARRAY[mgr],'전파교육');
  PERFORM public.mygrowth_ll_schedule_save('2026-12-29','off',NULL,NULL,NULL);
  PERFORM public.mygrowth_ll_schedule_save('2026-12-28','relay',NULL,ARRAY[mgr],'수정');
  out := out || '본인 매장 일정(같은 날 다시 저장은 수정)=' || (SELECT count(*) FROM public.mygrowth_ll_schedule_month(br,2026,12)) || E'건\n';
  BEGIN PERFORM public.mygrowth_ll_schedule_save('2026-12-30','relay',NULL,ARRAY[other],NULL); out := out || E'다른 매장 직원 참석=통과(오류)\n'; EXCEPTION WHEN OTHERS THEN out := out || '다른 매장 직원 참석=거부(' || SQLSTATE || E')\n'; END;
  BEGIN PERFORM public.mygrowth_ll_schedule_save('2026-12-30','off',NULL,ARRAY[mgr],NULL); out := out || E'휴무에 참석자=통과(오류)\n'; EXCEPTION WHEN OTHERS THEN out := out || '휴무에 참석자=거부(' || SQLSTATE || E')\n'; END;
  rid := public.mygrowth_ll_report_save(2026,12,'12월 전파교육 리포트','ko');
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub',hq,'role','authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  PERFORM public.mygrowth_ll_report_feedback_add(rid,'잘 진행했습니다');
  out := out || '트레이너 매장 목록=' || (SELECT count(*) FROM public.mygrowth_ll_branches(2026,12)) || '곳, 일정 참석자 이름=' || (SELECT attendees->0->>'full_name' FROM public.mygrowth_ll_schedule_month(br,2026,12) WHERE kind='relay') || E'\n';
  BEGIN PERFORM public.mygrowth_ll_schedule_save('2026-12-31','off',NULL,NULL,NULL); out := out || E'트레이너 일정 작성=통과(오류)\n'; EXCEPTION WHEN OTHERS THEN out := out || '트레이너 일정 작성=거부(' || SQLSTATE || E')\n'; END;
  BEGIN PERFORM public.mygrowth_ll_report_save(2026,12,'x','ko'); out := out || E'트레이너 리포트 작성=통과(오류)\n'; EXCEPTION WHEN OTHERS THEN out := out || '트레이너 리포트 작성=거부(' || SQLSTATE || E')\n'; END;
  RESET ROLE;
  FOR who IN SELECT * FROM (VALUES ('스토어매니저',mgr::text,'authenticated'),('다른 매장 러닝리더',other::text,'authenticated'),('일반직원(명단 밖)','154ab47f-33da-49b6-8167-77eecd46abc6','authenticated'),('비로그인',NULL,'anon')) x(label,uid,role) LOOP
    PERFORM set_config('request.jwt.claims', CASE WHEN who.uid IS NULL THEN json_build_object('role','anon')::text ELSE json_build_object('sub',who.uid,'role','authenticated')::text END, true);
    EXECUTE 'SET LOCAL ROLE '||who.role;
    FOREACH q IN ARRAY ARRAY[format('(SELECT coalesce(string_agg(kind||'':''||attendee_count||'':''||CASE WHEN attendees IS NULL THEN ''이름없음'' ELSE ''이름있음'' END,'',''),''0'') FROM public.mygrowth_ll_schedule_month(%L,2026,12))',br), '(SELECT coalesce(string_agg(CASE WHEN feedback IS NULL THEN ''피드백숨김'' ELSE ''피드백''||jsonb_array_length(feedback) END,'',''),''0'') FROM public.mygrowth_ll_report_list(2026,12))', 'public.mygrowth_ll_schedule_cancel(''2026-12-28'')', format('public.mygrowth_ll_report_feedback_add(%L,''x'')',rid), '(SELECT count(*) FROM public.mygrowth_ll_schedules)', '(SELECT count(*) FROM public.mygrowth_ll_reports)'] LOOP
      BEGIN EXECUTE 'SELECT ('||q||')::text' INTO v; out := out || who.label || ' ' || split_part(split_part(q,'public.',2),'(',1) || '=' || coalesce(v,'통과') || E'\n';
      EXCEPTION WHEN OTHERS THEN out := out || who.label || ' ' || split_part(split_part(q,'public.',2),'(',1) || '=거부(' || SQLSTATE || E')\n'; END;
    END LOOP;
    RESET ROLE;
  END LOOP;
  RAISE EXCEPTION 'RESULT(전부 되돌림)%', E'\n'||out;
END $t$;
