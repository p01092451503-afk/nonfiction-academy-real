-- 계약 C12(주차별 콘텐츠). 끝에서 오류를 내어 전부 되돌립니다.
DO $t$
DECLARE out text := ''; hq uuid := 'cb9d9aad-97cd-4a2e-b70c-e0ab271cc634'; emp uuid := '3f40adec-8cd0-412c-9423-eb8587751c63'; mgr uuid := 'a9b373bd-6534-4e33-afd5-f1da38bde80b';
  who record; q text; v text; cid uuid; course uuid := (SELECT id FROM public.courses WHERE status='published' ORDER BY title LIMIT 1);
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object('sub',hq,'role','authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  cid := public.mygrowth_ll_content_save(NULL,2026,12,5,'시험 콘텐츠','new',jsonb_build_array(jsonb_build_object('type','course','course_id',course),jsonb_build_object('type','text','body','기타 입력')));
  out := out || '트레이너 저장·조회=' || (SELECT jsonb_array_length(items) FROM public.mygrowth_ll_content_list(2026,12) WHERE id=cid) || E'항목\n';
  BEGIN PERFORM public.mygrowth_ll_content_save(NULL,2026,12,5,'x','new','[]'); out := out || E'빈 항목=통과(오류)\n'; EXCEPTION WHEN OTHERS THEN out := out || '빈 항목=거부(' || SQLSTATE || E')\n'; END;
  RESET ROLE;
  FOR who IN SELECT * FROM (VALUES ('직원',emp::text,'authenticated'),('스토어매니저',mgr::text,'authenticated'),('일반직원(명단 밖)','154ab47f-33da-49b6-8167-77eecd46abc6','authenticated'),('비로그인',NULL,'anon')) x(label,uid,role) LOOP
    PERFORM set_config('request.jwt.claims', CASE WHEN who.uid IS NULL THEN json_build_object('role','anon')::text ELSE json_build_object('sub',who.uid,'role','authenticated')::text END, true);
    EXECUTE 'SET LOCAL ROLE '||who.role;
    FOREACH q IN ARRAY ARRAY['(SELECT count(*) FROM public.mygrowth_ll_content_list(2026,12))', 'public.mygrowth_ll_content_save(NULL,2026,12,1,''t'',''new'',''[{"type":"text","body":"a"}]'')', format('public.mygrowth_ll_content_archive(%L)',cid), '(SELECT count(*) FROM public.mygrowth_ll_weekly_contents)'] LOOP
      BEGIN EXECUTE 'SELECT ('||q||')::text' INTO v; out := out || who.label || ' ' || split_part(split_part(q,'public.',2),'(',1) || '=' || coalesce(v,'통과') || E'\n';
      EXCEPTION WHEN OTHERS THEN out := out || who.label || ' ' || split_part(split_part(q,'public.',2),'(',1) || '=거부(' || SQLSTATE || E')\n'; END;
    END LOOP;
    RESET ROLE;
  END LOOP;
  PERFORM set_config('request.jwt.claims', json_build_object('sub',hq,'role','authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  PERFORM public.admin_set_learning_leader(emp,true);
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub',emp,'role','authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  out := out || '러닝리더 조회=' || (SELECT count(*) FROM public.mygrowth_ll_content_list(2026,12)) || E'건\n';
  BEGIN PERFORM public.mygrowth_ll_content_save(NULL,2026,12,1,'t','new','[{"type":"text","body":"a"}]'); out := out || E'러닝리더 저장=통과(오류)\n'; EXCEPTION WHEN OTHERS THEN out := out || '러닝리더 저장=거부(' || SQLSTATE || E')\n'; END;
  RAISE EXCEPTION 'RESULT(전부 되돌림)%', E'\n'||out;
END $t$;
