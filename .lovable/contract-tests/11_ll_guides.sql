-- 계약 C15(주차별 콘텐츠·관련 자료). 트레이너 등록 → 러닝리더 조회 흐름. 끝에서 오류를 내어 전부 되돌립니다.
DO $t$
DECLARE out text := ''; hq uuid := 'cb9d9aad-97cd-4a2e-b70c-e0ab271cc634'; emp uuid := '3f40adec-8cd0-412c-9423-eb8587751c63'; mgr uuid := 'a9b373bd-6534-4e33-afd5-f1da38bde80b';
  who record; q text; v text; kr uuid; jp uuid; al uuid; fkr uuid; fjp uuid; res jsonb;
  course uuid := (SELECT id FROM public.courses WHERE status='published' ORDER BY title LIMIT 1); rows jsonb;
BEGIN
  rows := jsonb_build_array(
    jsonb_build_object('weeks',jsonb_build_array(3,2),'comments',' 롤플레잉 ','tasks',jsonb_build_array('roleplay','other'),'other_task','매장 실습','learning_type','new','course_ids',jsonb_build_array(course)),
    jsonb_build_object('weeks',jsonb_build_array(4,5),'comments','복습','tasks','[]'::jsonb,'other_task','','learning_type','review','course_ids','[]'::jsonb));
  PERFORM set_config('request.jwt.claims', json_build_object('sub',hq,'role','authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  kr := public.mygrowth_ll_guide_save(NULL,2026,12,'KR','향수 소개','12월 핵심 주제','12월 10일 12:00',rows,true);
  jp := public.mygrowth_ll_guide_save(NULL,2026,12,'JP','JP 전용','주제',NULL,rows,false);
  al := public.mygrowth_ll_guide_save(NULL,2026,12,NULL,'전체 대상','주제',NULL,rows,false);
  SELECT format('트레이너 저장 행=%s, 첫 행 주차=%s, 공통 적용 2행 과제=%s, 연결 강의=%s', jsonb_array_length(guide_rows), guide_rows->0->'weeks', guide_rows->1->'tasks', jsonb_array_length(guide_rows->1->'courses')) INTO v FROM public.mygrowth_ll_guide_list(2026,12,NULL) WHERE id=kr;
  out := out || v || E'\n';
  out := out || '트레이너 목록 전체=' || (SELECT count(*) FROM public.mygrowth_ll_guide_list(NULL,NULL,NULL) g WHERE g.id IN (kr,jp,al)) || ', 국가 필터 KR=' || (SELECT count(*) FROM public.mygrowth_ll_guide_list(NULL,NULL,'KR') g WHERE g.id IN (kr,jp,al)) || E'\n';
  FOREACH q IN ARRAY ARRAY[
    jsonb_set(rows,'{0,weeks}','[]')::text, jsonb_set(rows,'{0,weeks}','[6]')::text, jsonb_set(rows,'{0,other_task}','""')::text, jsonb_set(rows,'{0,tasks}','["x"]')::text, '[]'] LOOP
    BEGIN PERFORM public.mygrowth_ll_guide_save(NULL,2026,12,NULL,'p','m',NULL,q::jsonb,false); out := out || E'잘못된 행=통과(오류)\n'; EXCEPTION WHEN OTHERS THEN out := out || '잘못된 행=거부(' || SQLSTATE || ') '; END;
  END LOOP;
  BEGIN PERFORM public.mygrowth_ll_guide_save(NULL,2026,12,'ZZ','p','m',NULL,rows,false); out := out || E'없는 국가=통과(오류)\n'; EXCEPTION WHEN OTHERS THEN out := out || E'\n없는 국가=거부(' || SQLSTATE || E')\n'; END;
  BEGIN PERFORM public.mygrowth_ll_content_save(kr,2026,12,1,'t','new','[{"type":"text","body":"a"}]'); out := out || E'옛 저장으로 덮어쓰기=통과(오류)\n'; EXCEPTION WHEN OTHERS THEN out := out || '옛 저장으로 덮어쓰기=거부(' || SQLSTATE || E')\n'; END;
  res := public.mygrowth_ll_file_reserve(kr,'교육자료.pdf',100); fkr := (res->>'id')::uuid;
  res := public.mygrowth_ll_file_reserve(jp,'jp.png',100); fjp := (res->>'id')::uuid;
  BEGIN PERFORM public.mygrowth_ll_file_reserve(kr,'run.exe',100); out := out || E'허용 밖 파일=통과(오류)\n'; EXCEPTION WHEN OTHERS THEN out := out || '허용 밖 파일=거부(' || SQLSTATE || E')\n'; END;
  BEGIN PERFORM public.mygrowth_ll_file_access(fkr); out := out || E'올리기 전 파일=통과(오류)\n'; EXCEPTION WHEN OTHERS THEN out := out || '올리기 전 파일 내려받기=거부(' || SQLSTATE || E')\n'; END;
  RESET ROLE;
  UPDATE public.mygrowth_ll_files SET ready=true WHERE id IN (fkr,fjp);
  SET LOCAL ROLE authenticated;
  PERFORM public.admin_set_learning_leader(emp,true);
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub',emp,'role','authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  out := out || '러닝리더(KR) 조회=' || (SELECT string_agg(product||'('||coalesce(target_country,'전체')||',파일'||jsonb_array_length(files)||')', ', ' ORDER BY product) FROM public.mygrowth_ll_guide_list(2026,12,NULL) g WHERE g.id IN (kr,jp,al)) || E'\n';
  out := out || '러닝리더 국가 필터 JP로 요청=' || (SELECT count(*) FROM public.mygrowth_ll_guide_list(2026,12,'JP') g WHERE g.id=jp) || E'건, 옛 조회의 JP=' || (SELECT count(*) FROM public.mygrowth_ll_content_list(2026,12) c WHERE c.id=jp) || E'건\n';
  out := out || '러닝리더 KR 파일=' || (public.mygrowth_ll_file_access(fkr)->>'filename') || E'\n';
  BEGIN PERFORM public.mygrowth_ll_file_access(fjp); out := out || E'러닝리더 JP 파일=통과(오류)\n'; EXCEPTION WHEN OTHERS THEN out := out || '러닝리더 JP 파일=거부(' || SQLSTATE || E')\n'; END;
  PERFORM public.mygrowth_ll_schedule_save('2026-12-28','relay',kr,'{}',NULL);
  out := out || '일정에 KR 콘텐츠 선택=' || (SELECT content_title FROM public.mygrowth_ll_schedule_month('b0000000-0000-4000-8000-000000000011',2026,12) WHERE schedule_date='2026-12-28') || E'\n';
  BEGIN PERFORM public.mygrowth_ll_schedule_save('2026-12-29','relay',jp,'{}',NULL); out := out || E'일정에 JP 콘텐츠=통과(오류)\n'; EXCEPTION WHEN OTHERS THEN out := out || '일정에 JP 콘텐츠=거부(' || SQLSTATE || E')\n'; END;
  RESET ROLE;
  FOR who IN SELECT * FROM (VALUES ('러닝리더',emp::text,'authenticated'),('스토어매니저',mgr::text,'authenticated'),('일반직원(명단 밖)','154ab47f-33da-49b6-8167-77eecd46abc6','authenticated'),('비로그인',NULL,'anon')) x(label,uid,role) LOOP
    PERFORM set_config('request.jwt.claims', CASE WHEN who.uid IS NULL THEN json_build_object('role','anon')::text ELSE json_build_object('sub',who.uid,'role','authenticated')::text END, true);
    EXECUTE 'SET LOCAL ROLE '||who.role;
    FOREACH q IN ARRAY ARRAY[
      format('(SELECT count(*) FROM public.mygrowth_ll_guide_list(2026,12,NULL) g WHERE g.id IN (%L,%L,%L))',kr,jp,al),
      format('public.mygrowth_ll_guide_save(NULL,2026,12,NULL,''p'',''m'',NULL,%L::jsonb,false)',rows),
      format('public.mygrowth_ll_file_reserve(%L,''a.pdf'',10)',kr),
      format('public.mygrowth_ll_file_archive(%L)',fkr),
      format('public.mygrowth_ll_file_access(%L)->>''filename''',fkr),
      format('public.mygrowth_ll_can_edit(%L)',kr),
      '(SELECT count(*) FROM public.mygrowth_ll_files)', '(SELECT count(*) FROM public.mygrowth_ll_weekly_contents)'] LOOP
      BEGIN EXECUTE 'SELECT ('||q||')::text' INTO v; out := out || who.label || ' ' || split_part(split_part(q,'public.',2),'(',1) || '=' || coalesce(v,'통과') || E'\n';
      EXCEPTION WHEN OTHERS THEN out := out || who.label || ' ' || split_part(split_part(q,'public.',2),'(',1) || '=거부(' || SQLSTATE || E')\n'; END;
    END LOOP;
    RESET ROLE;
  END LOOP;
  PERFORM set_config('request.jwt.claims', json_build_object('sub',hq,'role','authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  PERFORM public.mygrowth_ll_file_archive(fkr);
  BEGIN PERFORM public.mygrowth_ll_file_access(fkr); out := out || E'감춘 파일=통과(오류)\n'; EXCEPTION WHEN OTHERS THEN out := out || '감춘 파일 내려받기=거부(' || SQLSTATE || E')\n'; END;
  RAISE EXCEPTION 'RESULT(전부 되돌림)%', E'\n'||out;
END $t$;
