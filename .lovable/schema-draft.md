# 저장 구조 설계 초안 — 고객 답변 대기 항목

작성일: 2026-12-19 · 상태: 초안(적용하지 않았습니다). 고객 답변을 받은 뒤 확정하고, 그때 저장 구조 변경을 만들겠습니다.

## 공통 원칙

- 새 저장 공간은 모두 화면에서 직접 읽고 쓸 수 없게 합니다. RLS를 켜고 정책은 두지 않으며, anon·authenticated의 권한을 모두 회수합니다.
- 읽기·쓰기는 권한을 검사하는 서버 기능(RPC, SECURITY DEFINER, `search_path=public`)으로만 합니다. 실행 권한은 authenticated에만 주고 PUBLIC·anon에서는 회수합니다.
- 모든 서버 기능은 `is_mygrowth_reviewer()`를 먼저 확인합니다. 전 지점 공개 때에도 이 문 하나만 바꾸면 되도록 유지합니다.
- 기존 칸은 지우거나 이름을 바꾸지 않습니다. 새 칸은 비워 둘 수 있게(nullable 또는 기본값) 추가하고, 쓰지 않게 되는 칸은 DEPRECATED 주석만 답니다.
- 회사 구분은 `tenant_id`, 매장은 `departments.id`를 씁니다. 국가는 `departments.country`가 기준입니다.

## 1. 러닝리더 지정 · 매장당 1명

현재: `mygrowth_assignments.role`은 `trainer`·`store_manager`만 받습니다. 기존 아카데미 러닝 리더(`user_roles.role='teacher'`, 25명)와는 별개입니다.

변경안
- `mygrowth_assignments.role` 허용값에 `learning_leader` 추가(CHECK 교체: 새 CHECK를 NOT VALID로 추가 → 검증 → 옛 CHECK 제거).
- 매장당 1명: 부분 고유 색인 `UNIQUE (tenant_id, branch_id) WHERE role='learning_leader' AND active`. 스토어매니저에도 같은 색인을 둘지는 답변에 따릅니다(지금은 서버 기능이 검사).
- 겸직 금지로 정해지면: 지정 서버 기능에서 같은 사람의 활성 `store_manager` 지정이 있으면 거절합니다.
- 서버 기능: 기존 `mygrowth_manager_register`와 같은 방식의 `mygrowth_learning_leader_assign(_branch, _user)` / `_revoke`. 본사 교육팀만 실행, `mygrowth_assignment_audit`에 지정·해제 이력을 남깁니다.
- `mygrowth_screen_capabilities()`의 `learning_leader`는 이 지정에서만 나오게 바꿉니다(지금은 LMS 권한을 참고).
- 범위 함수 `mygrowth_learning_leader_scope(_tenant, _branch)` 신설: 검수 명단 ∩ 활성 지정 ∩ 현재 소속 일치.

확인 필요: 기존 러닝 리더 25명과 같은 사람인지, 스토어매니저 겸직 가능 여부, 국가 제한(KR만인지).

## 2. 집합 교육 구분 · 국가 · 복수 대상 매장

현재: `mygrowth_trainings`는 교육 1건 = 지점 1곳(`branch_id`), `training_type`은 자유 글, 국가 칸 없음.

변경안
- `mygrowth_trainings.training_category text NULL CHECK (training_category IN ('npd','competency'))` — 신제품(NPD)/역량. 기존 기록은 NULL(미분류)로 두고 화면에서 「미분류」로 보여 줍니다. 일괄 분류는 고객이 기준을 주면 따로 실행합니다.
- `mygrowth_trainings.country text NULL` — 교육의 국가. 비어 있으면 주관 지점의 국가를 씁니다.
- 새 표 `mygrowth_training_branches (training_id → mygrowth_trainings, branch_id → departments, tenant_id, PRIMARY KEY (training_id, branch_id))` — 대상 매장 목록. 기존 교육은 `branch_id` 1건을 그대로 옮겨 채웁니다. `mygrowth_trainings.branch_id`는 「주관 지점」으로 남깁니다.
- `mygrowth_training_targets.branch_id`는 지금처럼 참석자의 당시 소속 지점을 담습니다(이미 있음).
- 서버 기능: `mygrowth_record_training_result`에 `_category`, `_country`, `_branch_ids uuid[]`를 받는 새 이름의 기능을 추가(기존 기능은 그대로 두고 내부에서 새 기능을 부름).
- 범위 함수 수정이 필요한 곳: `mygrowth_training_scope`, `mygrowth_session_scope`, `mygrowth_owner_read_target`, `mygrowth_material_branch_member`(대상 매장 전체로), 참석 저장·명단 내려받기. 권한 시험을 다시 해야 합니다.
- 참석률: 분모·분자를 서버 집계 기능 하나(`mygrowth_attendance_rate(_from,_to,_scope)`)로 통일하고 `training_category='npd'`만 셉니다.

확인 필요: 참석률의 분모(대상 매장 전 직원인지, 지정한 대상자인지), 「미참석」의 기준, 기존 교육의 분류 방법.

## 3. Keep / Problem

현재: `mygrowth_field_coaching`에는 `coaching_content`, `coaching_result`, `observation`, `feedback`, `next_action`만 있습니다.

변경안(둘 중 답변에 따라 선택)
- A. 글 2칸: `keep_text text NULL`, `problem_text text NULL`(각 5,000자). 집계는 「칸이 채워진 코칭 수」.
- B. 항목 표: `mygrowth_coaching_points (id, training_id → mygrowth_trainings, kind CHECK ('keep','problem'), body text 1~500자, position int, tenant_id)`. 집계는 항목 수. 직원 화면의 연간 Keep(초록)/Problem(빨강) 숫자는 이 표의 건수입니다.
- 서버 기능: `mygrowth_record_visit_coaching_result`와 같은 권한 검사를 거치는 새 기능에 `_keep`, `_problem`(B안은 `jsonb` 배열)을 추가. 직원·담당자 조회 기능(`mygrowth_employee_feed`, `mygrowth_staff_feed`)에 같은 값을 더합니다.
- 연간 집계: `mygrowth_coaching_point_stats(_year)` — 본인 것만, 참석한 코칭만.

확인 필요: 한 코칭에 Keep·Problem이 여러 개인지, 집계 단위(코칭 수/항목 수), 기존 코칭 10건의 처리.

## 4. 매니저 팔로업 글 (Manager Follow-up)

현재: `mygrowth_followup_audit`은 이행완료/진행 중/미이행 판정과 의견을 고칠 수 없는 이력으로 쌓습니다. 이번 작업에서 화면 이름만 「Manager Follow-up」으로 바꾸고 자료는 그대로 두었습니다.

변경안
- 새 표 `mygrowth_manager_followups (id, training_id → mygrowth_trainings, employee_id, tenant_id, branch_id, body text 1~5,000자, original_language, author_id, version int, created_at, UNIQUE (training_id, employee_id, version))` — 트레이너 코칭 1건 × 직원 1명에 대한 매니저 피드백. 고침은 새 version을 쌓는 방식(이력 보존).
- 작성 조건: 검수 명단 ∩ 그 직원의 현재 지점 스토어매니저 ∩ 대상 코칭이 `field_coaching`이고 직원이 참석.
- 「팔로업 필요」 정의 후보: (가) 직원 액션플랜 미작성 코칭(직원 화면), (나) 매니저 피드백 미작성 코칭(매니저 화면). 두 뜻을 다른 이름으로 나누길 권합니다.
- 서버 기능: `mygrowth_manager_followup_save(_training,_employee,_body,_language,_request_id)`, `mygrowth_manager_followup_list()`(매니저: 담당 직원의 미작성/작성 목록), 직원·트레이너 조회 기능에 최신 글 포함.
- 기존 판정 이력은 지우지 않습니다. 판정을 글로 대체하기로 하면 판정 입력 화면만 닫고 `mygrowth_followup_audit`에는 DEPRECATED 주석을 답니다.

확인 필요: 판정(3단계)을 없앨지 함께 둘지, 액션플랜 잠금 규칙(지금은 판정 뒤 잠금)을 어떻게 할지.

## 5. 러닝리더 콘텐츠 · 스케줄 · 리포트

새 표 3종(모두 `tenant_id` 포함)
- `mygrowth_ll_weekly_contents (id, year int, week int 1~53, country text NULL, title, kind CHECK ('new','review'), items jsonb, note text, created_by, updated_at, archived_at)` — 트레이너가 작성하는 주차별 콘텐츠. `items`는 `[{type:'course', course_id} | {type:'text', body}]`. 온라인 강의 연결은 기존 `mygrowth_course_company_scope`로 검사합니다.
- `mygrowth_ll_schedules (id, branch_id, leader_id, schedule_date date, kind CHECK ('relay','off'), content_id → weekly_contents NULL, attendee_ids uuid[], note, updated_at, UNIQUE (branch_id, schedule_date, kind))` — 러닝리더의 월별 일정. 전파교육이면 매장 직원·매니저 중 참석자를 고릅니다.
- `mygrowth_ll_monthly_reports (id, branch_id, leader_id, year int, month int, body text, original_language, submitted_at, UNIQUE (branch_id, year, month))`와 `mygrowth_ll_report_feedback (id, report_id, author_id, author_role CHECK ('trainer','store_manager'), body, created_at)`.

권한
- 주차별 콘텐츠: 본사 교육팀이 작성·수정, 러닝리더·스토어매니저는 읽기(같은 회사, 국가가 지정되면 같은 국가만).
- 스케줄·리포트: 그 매장의 러닝리더만 작성. 같은 매장 스토어매니저와 본사 교육팀은 읽기와 피드백. 「전체 스토어」 열람은 러닝리더끼리 읽기 전용(같은 회사, 범위는 답변에 따라 같은 국가로 제한).
- 전파교육 일정은 학습 기록·참석률에 넣지 않습니다(넣기로 정해지면 `mygrowth_trainings`와 연결하는 칸을 추가).

서버 기능: `mygrowth_ll_content_save/list`, `mygrowth_ll_schedule_save/delete/month(_branch,_year,_month)`, `mygrowth_ll_report_save/list`, `mygrowth_ll_report_feedback_save`.

확인 필요: 자동 번역 범위(주차별 콘텐츠 본문만인지), 타 매장 열람 범위, 전파교육을 직원 학습 기록에 넣을지.

## 6. CXE 리포트 · 점수 · 액션플랜

새 표 3종(모두 `tenant_id` 포함)
- `mygrowth_cxe_reports (id, branch_id NULL(전사 일괄이면 NULL), period_year int, period_kind CHECK ('quarter','half','year'), period_no int, visit_round int NULL, file_path text(비공개 저장소), filename, uploaded_by, created_at, archived_at)` — 트레이너가 올리는 PDF 리포트. 파일은 교육 자료와 같은 비공개 저장소·만료 티켓 방식으로 내려받습니다.
- `mygrowth_cxe_scores (id, report_id → cxe_reports, branch_id, period_year, period_kind, period_no, category text, score numeric(5,2), max_score numeric(5,2), UNIQUE (branch_id, period_year, period_kind, period_no, category))` — 비교 계산에 쓰는 수치. PDF에서 자동으로 읽지 않고 엑셀 양식 올리기 또는 수치 입력으로 넣는 것을 권합니다.
- `mygrowth_cxe_action_plans (id, branch_id, period_year, period_kind, period_no, body text, original_language, author_id, version int, updated_at, UNIQUE (branch_id, period_year, period_kind, period_no, version))`와 트레이너 코칭 글 `mygrowth_cxe_plan_comments (id, plan_id, author_id, body, created_at)`.

권한
- 리포트·점수 등록: 본사 교육팀만.
- 매장 리포트·점수 읽기: 그 매장 스토어매니저와 본사 교육팀. 다른 매장의 점수는 매니저에게 보이지 않습니다(전사 평균만 숫자로 제공).
- 액션플랜: 그 매장 스토어매니저만 작성, 본사 교육팀은 읽기와 코칭 글.
- 「성장 매장의 액션플랜 이행」 표시는 점수 차이(전 분기 대비)와 액션플랜 존재 여부로 서버에서 계산합니다.

서버 기능: `mygrowth_cxe_report_reserve/list/archive`, `mygrowth_cxe_scores_import(_report, _rows jsonb)`, `mygrowth_cxe_branch_compare(_branch, _from, _to)`, `mygrowth_cxe_overview(_period)`, `mygrowth_cxe_plan_save/list`, `mygrowth_cxe_plan_comment_save`.

선행 정리: 매장 목록 맞추기(고객 15곳 ↔ 등록 지점 25곳), 지점에 매장 유형 칸 `departments.store_type CHECK ('DR','TR','GLOBAL') NULL` 추가, 국가가 비어 있는 지점 「Store」(16명) 정리.

확인 필요: 평가 항목(카테고리) 목록과 배점, 분기당 방문 3~4회의 합산 방식, 수치 입력 방식.

## 적용 순서(답변을 받은 뒤)

1. 지점 정리(국가·매장 유형) → 2. 러닝리더 지정 → 3. 집합 교육 구분·국가·복수 매장(권한 재시험 포함) → 4. Keep/Problem → 5. 매니저 팔로업 글 → 6. 러닝리더 3종 → 7. CXE 3종.
각 단계는 저장 구조 변경 1건 + 서버 기능 + 권한 확인(로그인 안 한 방문자, 일반 직원, 다른 매장, 다른 회사)을 한 묶음으로 진행하겠습니다.
