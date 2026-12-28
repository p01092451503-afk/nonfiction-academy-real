-- 계약 C9: 러닝리더 부여·해제·이력, 권한 밖 호출 거부. 끝에서 오류를 내어 전부 되돌립니다(자료를 남기지 않음).
DO $t$
DECLARE out text := ''; admin_id uuid := 'cb9d9aad-97cd-4a2e-b70c-e0ab271cc634'; mgr uuid := 'a9b373bd-6534-4e33-afd5-f1da38bde80b'; who record; q text; v boolean;
BEGIN
  out := out || E'러닝리더 수=' || (SELECT count(*) FROM public.profiles p WHERE public.is_learning_leader(p.user_id)) || E'\n';
  PERFORM set_config('request.jwt.claims', json_build_object('sub',admin_id,'role','authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  out := out || '부여=' || public.admin_set_learning_leader(mgr,true) || E'\n';
  v := public.admin_set_learning_leader(mgr,true);
  out := out || '다시 부여 뒤 이력=' || (SELECT string_agg(h.action,',') FROM public.admin_learning_leader_history(mgr) h) || E'\n';
  BEGIN PERFORM public.admin_set_learning_leader(admin_id,true); out := out || E'본인 부여=통과(오류)\n'; EXCEPTION WHEN OTHERS THEN out := out || '본인 부여=거부(' || SQLSTATE || E')\n'; END;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub',mgr,'role','authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  out := out || '겸직자 권한=' || public.mygrowth_screen_capabilities()::text || E'\n';
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub',admin_id,'role','authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  v := public.admin_set_learning_leader(mgr,false);
  out := out || '해제 뒤 이력=' || (SELECT string_agg(h.action,',' ORDER BY h.action) FROM public.admin_learning_leader_history(mgr) h) || E'\n';
  RESET ROLE;
  out := out || '남은 권한=' || (SELECT string_agg(role::text,',') FROM public.user_roles WHERE user_id=mgr) || E'\n';
  FOR who IN SELECT * FROM (VALUES ('일반직원','154ab47f-33da-49b6-8167-77eecd46abc6','authenticated'),('러닝리더','6645ec1e-97a9-43db-877d-5ea9e4b156d4','authenticated'),('비로그인',NULL,'anon')) x(label,uid,role) LOOP
    PERFORM set_config('request.jwt.claims', CASE WHEN who.uid IS NULL THEN json_build_object('role','anon')::text ELSE json_build_object('sub',who.uid,'role','authenticated')::text END, true);
    EXECUTE 'SET LOCAL ROLE '||who.role;
    FOREACH q IN ARRAY ARRAY[format('public.admin_set_learning_leader(%L,true)',mgr), format('(SELECT count(*) FROM public.admin_learning_leader_history(%L))',mgr), '(SELECT count(*) FROM public.learning_leader_audit)', 'public.is_learning_leader(gen_random_uuid())'] LOOP
      BEGIN EXECUTE 'SELECT ('||q||')::text'; out := out || who.label || ' ' || split_part(split_part(q,'public.',2),'(',1) || E'=통과(오류)\n';
      EXCEPTION WHEN OTHERS THEN out := out || who.label || ' ' || split_part(split_part(q,'public.',2),'(',1) || '=거부(' || SQLSTATE || E')\n'; END;
    END LOOP;
    RESET ROLE;
  END LOOP;
  RAISE EXCEPTION 'RESULT(전부 되돌림)%', E'\n'||out;
END $t$;
