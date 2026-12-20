-- 계약 C1·C2·C3·C6·C7의 ensures 확인. Step 3에서 검수 계정 권한으로 실제 저장한 시험 행을 대상으로 한다.
-- 저장하지 않는 시험: 끝에서 오류를 내어 전부 되돌린다.
DO $t$
DECLARE
  out text := ''; v text; c record;
  trainer text := 'cb9d9aad-97cd-4a2e-b70c-e0ab271cc634';
  manager text := 'a9b373bd-6534-4e33-afd5-f1da38bde80b';
  staff text := '3f40adec-8cd0-412c-9423-eb8587751c63';
  tr text := 'e1000000-0000-4000-8000-000000000001';
  sv text := (SELECT id::text FROM public.mygrowth_surveys WHERE title LIKE '[계약 시험 20261220]%');
  mc text := (SELECT id::text FROM public.mygrowth_trainings WHERE request_id='c0de1220-0000-4000-8000-000000000001');
  q1 text := (SELECT questions::text FROM public.mygrowth_surveys WHERE title LIKE '[계약 시험 20261220]%');
  q2 text := $q$[{"id":"q1","type":"scale","text":"바꾼 문항","required":true}]$q$;
BEGIN
  FOR c IN SELECT * FROM (VALUES
   (1,'직원',staff,'설문이 보이고 내 응답이 붙어 있다', format('(SELECT (j->>''id'')||'' 내응답=''||(j->''my_response''->''answers'')::text FROM public.mygrowth_survey_for_training(%L) j)',tr)),
   (2,'직원',staff,'준비 전 자료는 목록에 없다', format('public.mygrowth_material_list(%L)',tr)),
   (3,'직원',staff,'내 기록에 관련 자료가 보인다', format('(SELECT e->>''related_material'' FROM jsonb_array_elements(public.mygrowth_employee_feed()) e WHERE e->>''training_id''=%L)',mc)),
   (4,'직원',staff,'직원은 설문 결과를 볼 수 없다', format('public.mygrowth_survey_results(%L)',sv)),
   (5,'직원',staff,'직원은 자료를 등록할 수 없다', format('public.mygrowth_material_reserve(%L,''x.pdf'',10)',tr)),
   (6,'직원',staff,'잘못된 답변(범위 밖)은 거부', format('public.mygrowth_survey_submit(%L,''{"q1":9,"q2":1}''::jsonb)',sv)),
   (7,'트레이너',trainer,'결과에 응답 1건·응답자 이름(실명 설문)', format('(SELECT jsonb_array_length(j->''responses'')::text||''건 이름있음=''||((j->''responses''->0->>''respondent'') IS NOT NULL)::text||'' 대상=''||(j->>''target_count'') FROM public.mygrowth_survey_results(%L) j)',sv)),
   (8,'트레이너',trainer,'응답 뒤 문항 변경은 거부', format('public.mygrowth_survey_save(%L,NULL,NULL,''[계약 시험 20261220] 설문'',NULL,%L::jsonb,false,''open'')',sv,q2)),
   (9,'트레이너',trainer,'응답 뒤 익명 전환은 거부', format('public.mygrowth_survey_save(%L,NULL,NULL,''[계약 시험 20261220] 설문'',NULL,%L::jsonb,true,''open'')',sv,q1)),
   (10,'트레이너',trainer,'같은 교육에 다른 내용의 두 번째 설문은 거부', format('public.mygrowth_survey_save(NULL,%L,NULL,''다른 설문'',NULL,%L::jsonb,false,''open'')',tr,q2)),
   (11,'트레이너',trainer,'스토어매니저 코칭은 트레이너 범위 설정에 따름(참고)', format('(SELECT count(*) FROM jsonb_array_elements(public.mygrowth_staff_feed(%L)) e WHERE e->>''training_id''=%L)',staff,mc)),
   (12,'스토어매니저',manager,'담당 직원 기록에 관련 자료가 보인다', format('(SELECT e->>''related_material'' FROM jsonb_array_elements(public.mygrowth_staff_feed(%L)) e WHERE e->>''training_id''=%L)',staff,mc)),
   (13,'스토어매니저',manager,'스토어매니저는 설문을 만들 수 없다', format('public.mygrowth_survey_save(NULL,%L,NULL,''t'',NULL,%L::jsonb,false,''open'')',tr,q2)),
   (14,'스토어매니저',manager,'같은 요청·같은 내용 재전송은 기존 번호 반환', format('(SELECT (public.mygrowth_record_manager_coaching(''c0de1220-0000-4000-8000-000000000001'',''b0000000-0000-4000-8000-000000000011'',%L,''[계약 시험 20261220] 코칭'',(now() AT TIME ZONE ''Asia/Seoul'')::date,''매장'',15,''코칭 주제 시험'',''코칭 내용 시험'',''관련 자료 시험 https://example.com/a'',''ko'',ARRAY[%L]::uuid[])=%L)::text)',manager,staff,mc)),
   (15,'스토어매니저',manager,'같은 요청·다른 관련 자료는 거부(22023)', format('public.mygrowth_record_manager_coaching(''c0de1220-0000-4000-8000-000000000001'',''b0000000-0000-4000-8000-000000000011'',%L,''[계약 시험 20261220] 코칭'',(now() AT TIME ZONE ''Asia/Seoul'')::date,''매장'',15,''코칭 주제 시험'',''코칭 내용 시험'',''다른 자료'',''ko'',ARRAY[%L]::uuid[])',manager,staff)),
   (16,'스토어매니저',manager,'같은 요청·다른 코칭 내용은 거부(22023)', format('public.mygrowth_record_manager_coaching(''c0de1220-0000-4000-8000-000000000001'',''b0000000-0000-4000-8000-000000000011'',%L,''[계약 시험 20261220] 코칭'',(now() AT TIME ZONE ''Asia/Seoul'')::date,''매장'',15,''코칭 주제 시험'',''바뀐 내용'',''관련 자료 시험 https://example.com/a'',''ko'',ARRAY[%L]::uuid[])',manager,staff)),
   (17,'직원',staff,'같은 답변 재제출은 기존 응답 번호 반환', format('public.mygrowth_survey_submit(%L,''{"q1":4,"q2":1,"q3":[0,2],"q4":"계약 시험 응답"}''::jsonb)',sv)),
   (18,'직원',staff,'다른 답변 재제출은 거부(23505)', format('public.mygrowth_survey_submit(%L,''{"q1":1,"q2":0}''::jsonb)',sv))
  ) x(n,label,uid,expect,q) ORDER BY n LOOP
    PERFORM set_config('request.jwt.claims', json_build_object('sub',c.uid,'role','authenticated')::text, true);
    SET LOCAL ROLE authenticated;
    BEGIN
      EXECUTE 'SELECT ('||c.q||')::text' INTO v;
      out := out || c.n || '. [' || c.label || '] ' || c.expect || ' => 통과(' || left(coalesce(v,'NULL'),70) || E')\n';
    EXCEPTION WHEN OTHERS THEN
      out := out || c.n || '. [' || c.label || '] ' || c.expect || ' => 거부(' || SQLSTATE || ' ' || left(SQLERRM,40) || E')\n';
    END;
    RESET ROLE;
  END LOOP;
  out := out || '저장소 행 수(시험 뒤): 교육 ' || (SELECT count(*) FROM public.mygrowth_trainings) || ', 코칭 내용 ' || (SELECT count(*) FROM public.mygrowth_manager_coaching) || ', 설문 ' || (SELECT count(*) FROM public.mygrowth_surveys) || ', 응답 ' || (SELECT count(*) FROM public.mygrowth_survey_responses) || ', 관련 자료 값 ' || (SELECT coalesce(max(related_material),'') FROM public.mygrowth_manager_coaching WHERE training_id=mc::uuid);
  RAISE EXCEPTION E'RESULT(전부 되돌림)\n%', out;
END $t$;
