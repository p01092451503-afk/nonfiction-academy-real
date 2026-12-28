-- 계약 C10: Keep/Problem/Try 저장·중복 요청·조회 범위·연도 점 개수. 끝에서 오류를 내어 전부 되돌립니다.
DO $t$
DECLARE out text := ''; hq uuid := 'cb9d9aad-97cd-4a2e-b70c-e0ab271cc634'; emp uuid := '3f40adec-8cd0-412c-9423-eb8587751c63'; mgr uuid := 'a9b373bd-6534-4e33-afd5-f1da38bde80b';
  br uuid := 'b0000000-0000-4000-8000-000000000011'; req uuid := gen_random_uuid(); id1 uuid; id2 uuid; who record; q text; v text;
  items jsonb := '[{"kind":"keep","step":"L","observed":"인사","feedback":"좋음"},{"kind":"problem","step":"T","observed":"마무리","feedback":"배웅"},{"kind":"problem","step":"G","observed":"탐색","feedback":"질문"},{"kind":"try","step":"I","observed":"열린 질문"}]';
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object('sub',hq,'role','authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  id1 := public.mygrowth_record_field_coaching_items(req,br,hq,'시험 코칭',current_date - 1,'10:00','매장',20,'내용','결과',ARRAY[emp],items);
  id2 := public.mygrowth_record_field_coaching_items(req,br,hq,'시험 코칭',current_date - 1,'10:00','매장',20,'내용','결과',ARRAY[emp],items);
  out := out || '저장·같은 요청 재전송=' || (id1=id2) || E'\n';
  BEGIN PERFORM public.mygrowth_record_field_coaching_items(req,br,hq,'시험 코칭',current_date - 1,'10:00','매장',20,'내용','결과',ARRAY[emp],'[]'); out := out || E'다른 항목 재전송=통과(오류)\n'; EXCEPTION WHEN OTHERS THEN out := out || '다른 항목 재전송=거부(' || SQLSTATE || E')\n'; END;
  BEGIN PERFORM public.mygrowth_record_field_coaching_items(gen_random_uuid(),br,hq,'시험',current_date - 1,'11:00','매장',20,'내용','결과',ARRAY[emp],'[{"kind":"keep","step":"X","observed":"a","feedback":"b"}]'); out := out || E'잘못된 단계=통과(오류)\n'; EXCEPTION WHEN OTHERS THEN out := out || '잘못된 단계=거부(' || SQLSTATE || E')\n'; END;
  BEGIN PERFORM public.mygrowth_record_field_coaching_items(gen_random_uuid(),br,hq,'시험',current_date - 1,'11:00','매장',20,'내용','결과',ARRAY[emp],'[{"kind":"keep","step":"L","observed":"a"}]'); out := out || E'피드백 없는 Keep=통과(오류)\n'; EXCEPTION WHEN OTHERS THEN out := out || '피드백 없는 Keep=거부(' || SQLSTATE || E')\n'; END;
  out := out || '트레이너 집중 성장 영역=' || (SELECT array_to_string(steps,'/') FROM public.mygrowth_coaching_focus() WHERE training_id=id1) || E'\n';
  out := out || '트레이너 조회 항목=' || (SELECT count(*) FROM public.mygrowth_coaching_items_for(id1)) || E'\n';
  RESET ROLE;
  FOR who IN SELECT * FROM (VALUES ('직원 본인',emp::text,'authenticated'),('스토어매니저',mgr::text,'authenticated'),('일반직원(명단 밖)','154ab47f-33da-49b6-8167-77eecd46abc6','authenticated'),('비로그인',NULL,'anon')) x(label,uid,role) LOOP
    PERFORM set_config('request.jwt.claims', CASE WHEN who.uid IS NULL THEN json_build_object('role','anon')::text ELSE json_build_object('sub',who.uid,'role','authenticated')::text END, true);
    EXECUTE 'SET LOCAL ROLE '||who.role;
    FOREACH q IN ARRAY ARRAY[format('(SELECT count(*) FROM public.mygrowth_coaching_items_for(%L))',id1), format('(SELECT string_agg(step||'':''||keep_count||''/''||problem_count,'' '' ORDER BY step) FROM public.mygrowth_light_history(%s))',extract(year FROM current_date - 1)::int), '(SELECT count(*) FROM public.mygrowth_coaching_focus())', format('public.mygrowth_record_field_coaching_items(gen_random_uuid(),%L,auth.uid(),''t'',current_date - 1,''10:00'',''l'',10,''a'',''b'',ARRAY[%L]::uuid[],''[]'')',br,emp), '(SELECT count(*) FROM public.mygrowth_coaching_items)'] LOOP
      BEGIN EXECUTE 'SELECT ('||q||')::text' INTO v; out := out || who.label || ' ' || split_part(split_part(q,'public.',2),'(',1) || '=' || coalesce(v,'없음') || E'\n';
      EXCEPTION WHEN OTHERS THEN out := out || who.label || ' ' || split_part(split_part(q,'public.',2),'(',1) || '=거부(' || SQLSTATE || E')\n'; END;
    END LOOP;
    RESET ROLE;
  END LOOP;
  RAISE EXCEPTION 'RESULT(전부 되돌림)%', E'\n'||out;
END $t$;
