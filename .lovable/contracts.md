# My Growth 게시 전 계약서 (2026-12-20)

핵심 서버 기능마다 호출 전 조건(requires), 호출 후 보장(ensures), 항상 참인 조건(invariant)을 적었습니다.
조건은 화면이 아니라 저장소(CHECK·NOT NULL·FK·RLS)와 서버 기능 안의 검사로 지킵니다. 화면 숨김은 보조 수단입니다.
검증 방법: `.lovable/contract-tests/` 의 SQL 시험(끝에서 전부 되돌려 자료를 남기지 않음)과 `src/features/mygrowth/contracts.test.ts`.

## 공통 invariant

- I1. 검수 명단(`mygrowth_reviewers`)에 없는 계정은 관리자·러닝 리더 권한이 있어도 My Growth 기능을 읽거나 쓸 수 없습니다. 모든 `mygrowth_*` 기능은 `is_mygrowth_reviewer()` 또는 그 위에 선 범위 검사(`mygrowth_edu_tenant`, `mygrowth_session_scope`, `mygrowth_owner_read_target`, `mygrowth_employee_read_scope`)를 거칩니다.
- I2. 로그인하지 않은 호출자는 어떤 `mygrowth_*`·관리자 집계 기능도 실행할 수 없습니다(실행 권한 자체가 없음).
- I3. 새 표(설문 3종)는 RLS가 켜져 있고 정책이 없으며 클라이언트 권한이 없습니다. 읽기·쓰기는 서버 기능으로만 합니다.
- I4. 이번 변경은 기존 행을 지우거나 고치지 않습니다. 새 칸은 비어 있어도 되는 칸으로만 추가합니다.
- I5. 실패한 호출은 아무것도 저장하지 않습니다(한 호출 = 한 거래).
- I6. 같은 요청 키로 내용이 같은 요청이 다시 오면 처음 결과를 돌려주고, 내용이 다르면 오류(22023)로 거부합니다. 처음 저장된 내용은 바뀌지 않습니다.

## C1. 스토어매니저 코칭 저장 `mygrowth_record_manager_coaching`

- requires: 호출자는 검수 명단의 현재 스토어매니저이고 `_trainer_id`는 본인(관리자 대리 저장은 같은 회사 범위), `_branch_id`는 본인 소속·지정 지점. 대상은 그 지점의 재직 직원. 날짜는 오늘 이전, 시간은 1분 이상, 제목 1~200자, 장소 1~300자, 코칭 내용 1~5000자, 코칭 주제·관련 자료 5000자 이하, 요청 키 필수.
- ensures: 교육 1행 + 대상 행 + 코칭 내용 1행 + 참석 이력이 함께 저장되고 `related_material`에 입력값이 그대로 남습니다. 온라인 학습·수료 기록은 바뀌지 않습니다.
- ensures(중복): 같은 요청 키·같은 내용(관련 자료 포함) → 기존 기록 번호 반환, 새 행 없음. 같은 요청 키·다른 내용 → 22023, 기존 행 그대로.
- invariant: 스토어매니저 코칭은 작성자와 대상 직원만 읽습니다(트레이너 열람은 서버 전환 설정으로만).

## C2. 교육 자료 열람 `mygrowth_material_scope` · `mygrowth_material_list` · `mygrowth_branch_material_trainings`

- requires: 검수 명단 + (교육 담당 범위 | 참석자 | 그 교육이 열린 지점의 현재 재직 직원). 집합 교육에만 적용.
- ensures: 준비가 끝나고 보관 처리되지 않은 자료만 목록에 나옵니다. 조회는 아무것도 바꾸지 않습니다.
- invariant: 다른 지점 직원, 전출한 직원, 명단 밖 계정은 목록·내려받기 표를 받을 수 없습니다. 코칭 기록에는 자료를 붙일 수 없습니다.

## C3. 교육 자료 등록 `mygrowth_material_reserve` (+ 전송 기능)

- requires: 검수 명단 + 그 교육의 담당 범위(본사 교육팀·담당 트레이너). 파일 이름 1~200자, 경로 문자 없음, 확장자 doc/docx/pdf/xls/xlsx/ppt/pptx, 1바이트~50MB.
- ensures: 자료 1행이 `ready=false`로 생기고, 전송 기능이 파일 내용을 확인한 뒤에만 `ready=true`가 됩니다. 준비 전 자료는 누구의 목록에도 나오지 않습니다.
- invariant: 같은 지점 미참석자·참석자는 열람만 하고 등록·보관 처리는 할 수 없습니다.

## C4. 직원별 성장 현황 `mygrowth_staff_growth_overview` · `mygrowth_staff_academy`

- requires: 본사 교육팀(`mygrowth_edu_tenant()`). 기간은 시작 ≤ 끝. 아카데미 수치·강의 목록은 아카데미 관리자 권한까지 있어야 합니다.
- ensures: 읽기 전용. 본인을 뺀 범위 안 직원만 돌려줍니다. 국가 값이 비어 있으면 `country`는 null(화면에서 「미지정」).
- invariant: 스토어매니저·직원·명단 밖 계정은 42501. 코칭 글·실행 계획 본문은 돌려주지 않습니다.

## C5. 설문 템플릿 `mygrowth_survey_template_list` · `_save` · `_copy`

- requires: 본사 교육팀. 제목 1~200자, 설명 2000자 이하, 문항 1~30개(유형 single/multi/text/scale, 문항 번호 중복 없음, 선택지 2~10개).
- ensures: 저장 값은 표의 CHECK와 같은 검사 기능을 통과한 값뿐입니다. 복제는 새 행을 만들고 원본을 바꾸지 않습니다.
- invariant: 다른 회사 템플릿은 읽거나 고칠 수 없습니다.

## C6. 설문 `mygrowth_survey_save` · `_list` · `_results`

- requires: 본사 교육팀. 대상은 같은 회사의 집합 교육이고 교육 1건에 설문 1건(UNIQUE). 상태는 open/closed.
- ensures: 응답이 1건이라도 있으면 문항과 익명 설정은 바뀌지 않습니다(22023). 익명 설문의 결과에는 응답자·제출 시각이 없습니다.
- ensures(중복): 같은 교육에 같은 내용의 새 설문 요청이 다시 오면 기존 설문 번호 반환, 내용이 다르면 23505.
- invariant: 결과는 본사 교육팀만 읽습니다. 직원·스토어매니저는 다른 사람의 응답을 볼 수 없습니다.

## C7. 설문 응답 `mygrowth_survey_for_training` · `mygrowth_survey_submit`

- requires: 검수 명단 + 그 교육의 참석자(`attended`). 설문 상태 open. 답변은 문항 유형·필수 여부·선택지 범위에 맞아야 합니다.
- ensures: 응답 1행(설문·사람당 1건, UNIQUE). 제출 뒤 답변은 바뀌지 않습니다.
- ensures(중복): 같은 답변 재제출 → 기존 응답 번호 반환, 새 행 없음. 다른 답변 → 23505, 기존 답변 그대로.
- invariant: 참석하지 않은 사람·명단 밖 계정은 설문을 볼 수 없고(null) 제출할 수 없습니다(42501).

## C8. 관리자 집계 조회 `dashboard_*` · `admin_*` (이러닝 대시보드)

- requires: 아카데미 관리자·최고관리자, 또는 본인 담당 범위(`p_leader_id = 본인`)를 요청한 러닝 리더, 또는 서버 작업. 추이 조회(`dashboard_sparklines`)는 러닝 리더도 허용(출석 화면에서 사용).
- ensures: 읽기 전용. 러닝 리더는 본인 지점 범위의 수치만 받습니다.
- invariant: 일반 직원과 비로그인 호출자는 42501. 화면 주소를 직접 열어도 수치가 내려오지 않습니다.

## 이번에 손대지 않은 것

- 후속 판정 이력(추가만 가능), 참석 저장, 트레이너 코칭 저장, 집합 교육 등록의 계약은 `src/features/mygrowth/AGENTS.md`의 기존 규칙을 따르며 바꾸지 않았습니다.

---

# 2차 개발 계약 (2026-12-28, 고객 회신 2026-12-22 반영)

## C9. 러닝리더 역할 부여·해제 `admin_set_learning_leader` · `admin_learning_leader_history`

- 러닝리더 = 아카데미 「러닝 리더」 권한(`user_roles.role='teacher'`)이 있고, 관리자·최고관리자가 아니며, 직함이 「러닝매니저」가 아닌 사람(`is_learning_leader`).
- requires: 호출자는 관리자 또는 최고관리자. 대상은 등록된 회원이며 본인이 아님. 관리자·최고관리자에게는 부여하지 않음(22023).
- ensures(부여): teacher 권한 1행. 직함이 「러닝매니저」였으면 「러닝리더」로 바꿈. 이미 러닝리더면 아무것도 바뀌지 않음.
- ensures(해제): teacher 권한만 지움. 남는 권한이 없으면 student 를 넣음. 다른 권한·학습 기록은 그대로.
- invariant(이력): 어떤 경로로든 teacher 권한이 생기거나 없어지면 `learning_leader_audit`에 누가·언제·누구를·부여/해제가 남음. 이력은 화면에서 직접 읽거나 쓰거나 지울 수 없음.
- invariant: 일반 직원·러닝리더·비로그인은 42501.

## C10. 트레이너 코칭 Keep / Problem / Try

- 대상: `mygrowth_coaching_items`(RLS 켜짐, 정책·클라이언트 권한 없음).
- `mygrowth_record_field_coaching_items` requires: C1과 같은 트레이너 코칭 저장 권한(기존 `mygrowth_record_field_coaching`의 검사를 그대로 거침). 항목은 0~30개, 종류 keep/problem/try, 단계 L/I/G/H/T, 관찰(실천) 행동 1~2000자. keep/problem 은 코칭 피드백 1~2000자 필수, try 는 피드백 없음.
- ensures: 코칭 기록과 항목이 한 번에 저장(하나라도 틀리면 아무것도 저장 안 됨). 기존 코칭 내용·결과 칸은 그대로 저장. 같은 요청 키 + 같은 항목 → 기존 번호, 다른 항목 → 22023.
- `mygrowth_coaching_items_for`: 참석한 본인, 또는 그 코칭을 볼 수 있는 담당자만. `mygrowth_light_history(연도)`: 호출자 본인의 참석 코칭만, 단계별 keep·problem 건수. `mygrowth_coaching_focus`: 코칭 목록 범위의 problem 단계만.
- invariant: 기존 코칭 기록은 지우거나 옮기지 않음. 명단 밖·비로그인은 42501. 저장한 항목은 화면에서 고치거나 지울 수 없음.

## C11. 스토어매니저 코칭명 (회신 6번)

- requires: 로그인한 호출(모든 저장 기능)로 새 스토어매니저 코칭을 만들 때 코칭명은 「세일즈 및 고객응대」「직급별 역량 및 팀워크」「오퍼레이션」 중 하나(22023).
- ensures: 저장 구조의 트리거가 모든 저장 경로를 검사. 기존에 자유 입력으로 저장한 코칭명은 그대로이며 참석 수정 등 다른 변경에도 영향 없음.

## C12. Learning Leader (회신 1·2번)

공통: 새 표(`mygrowth_ll_weekly_contents`, `mygrowth_ll_schedules`, `mygrowth_ll_reports`, `mygrowth_ll_report_feedback`)는 RLS 켜짐, 정책·클라이언트 권한 없음. 읽기·쓰기는 서버 기능으로만.
- 러닝리더 매장 = 검수 명단 ∩ `is_learning_leader` ∩ 현재 소속과 일치하는 재직 등록(`mygrowth_ll_leader_branch`). 매장은 호출자에게서 서버가 정하며 화면이 보내지 않습니다.
- 주차별 콘텐츠: requires 작성·보관은 본사 교육팀. 제목 1~200자, 연·월·주차(1~6), 신규/복습, 항목 1~20개(공개된 온라인 강의 또는 직접 입력 1~500자). ensures 읽기는 같은 회사의 교육팀·러닝리더·스토어매니저. 보관은 지우지 않고 감춤.
- 전파교육 일정: requires 작성·취소는 러닝리더 본인 매장만. 하루 1건, 전파교육/휴무. 참석자는 그 매장의 현재 직원·스토어매니저(휴무에는 참석자·콘텐츠 없음). ensures 조회는 본인 매장 러닝리더·그 매장 스토어매니저·본사 교육팀에는 참석자 이름까지, 다른 매장 러닝리더에게는 참석 인원 수만. 취소는 지우지 않고 취소 표시.
- 먼슬리 리포트: requires 작성·수정은 러닝리더 본인 매장만(매장·연·월당 1건, 1~5000자). 트레이너 피드백은 본사 교육팀만, 추가만 가능(고치거나 지울 수 없음). ensures 피드백은 그 매장 러닝리더·스토어매니저·교육팀에만 보이고 다른 매장 러닝리더에게는 보이지 않음.
- invariant: 스토어매니저는 조회만. 일반 직원·명단 밖·비로그인은 42501. 다른 회사 매장은 어떤 조회도 되지 않음.

## C13. Learning Leader 화면 (6-2·6-3)

- 새 서버 기능은 6-2(C12)의 일정·리포트 기능뿐이며, 매니저 팔로업은 같은 조회 기능을 `detail`(본인 매장) 범위로만 보여 줍니다.
- Team Learning 은 새 저장·조회 기능이 없고 기존 `dashboard_metrics`·`dashboard_learner_details`(본인 지점 범위, C8 호출자 검사)를 그대로 씁니다.
- invariant: 매니저 화면에는 작성·취소·피드백 입력이 없고, 서버도 거부합니다(시험 `contract-tests/08_ll_schedule_report.result.txt`).

## C14. 설문 익명 고정 · CXE 매장 설정 (회신 10·8번)

- 설문: ensures 새 설문은 `anonymous=true` 로만 저장(22023), 이미 만든 설문의 익명 설정은 바꿀 수 없음(22023). 저장 구조의 트리거가 모든 저장 경로를 검사. invariant: 기존 설문·응답은 바꾸지 않음.
- CXE 설정 표 `mygrowth_cxe_stores`: RLS 켜짐, 정책·클라이언트 권한 없음. 지점 자료(`departments`)는 수정하지 않음.
- `mygrowth_cxe_store_list` / `mygrowth_cxe_store_save` requires: 검수 명단의 본사 교육팀(그 밖은 42501). 저장은 활성 매장(상위 지점)만, CXE 매장명 100자 이내이며 한 이름은 한 매장에만(23505).

## C9 보강. 「러닝 매니저」 직책 (2026-12-28 검토 반영)

- 러닝리더 판정은 직책이 「러닝 매니저」인지에 달려 있으므로, 그 구분을 바꾸는 직책 수정은 관리자와 서버 작업만 가능합니다(그 밖은 42501). 저장 구조의 트리거가 모든 저장 경로를 검사합니다.
- invariant: 본인의 다른 직책·이름·연락처 수정은 지금처럼 가능. 시험 `contract-tests/10_position_guard.result.txt`.

## C15. 주차별 콘텐츠 검수본 42쪽 구성 (0082)

- 저장(`mygrowth_ll_guide_save`): requires 본사 교육팀. 연·월, 대상 국가(비움=전체, 아니면 사용 중 지점의 국가), Product 1~200자, Main Topic 1~500자, Monthly meeting 200자 이하, 행 1~20개. 행마다 주차 1~5 중 1개 이상(중복 없음), Comments 2000자 이하, 과제(이러닝·롤플레잉·퀴즈·복습·기타), 「기타」를 고르면 기타 과제 1~200자, 신규/복습, 연결 강의 10개 이하(공개 강의, 이미 연결돼 있던 강의는 유지 가능). 행 형식은 저장 구조의 CHECK 로도 강제. ensures 「공통 적용」이면 모든 행의 과제·E-learning 이 첫 행과 같게 저장됨. 옛 칸(week·title·content_type·items)은 새 값에서 채워 이전 조회·일정이 계속 동작. invariant 새 구조 행은 옛 저장 기능으로 덮어쓸 수 없음.
- 조회(`mygrowth_ll_guide_list`, 옛 `mygrowth_ll_content_list` 포함): ensures 교육팀은 전체, 러닝리더·스토어매니저는 「전체 국가」 또는 본인 매장 국가 대상만. 일정의 콘텐츠 선택도 같은 범위.
- 관련 자료: 비공개 저장소 `mygrowth-materials`의 `ll/` 경로, 표 `mygrowth_ll_files`(클라이언트 권한·정책 없음). 올리기·감추기는 교육팀만, 콘텐츠당 10개·파일당 50MB, 형식과 실제 내용 확인 뒤에만 공개. 내려받기는 함수 `mygrowth-ll-files`가 요청마다 `mygrowth_ll_file_access`로 범위를 전후 두 번 확인. 감춰도 파일은 지우지 않음.
- invariant: 일반 직원·명단 밖·비로그인은 42501. 러닝리더·스토어매니저는 저장·올리기·감추기 불가.
