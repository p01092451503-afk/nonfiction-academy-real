export type FeatureStatus = 'done' | 'partial' | 'waiting' | 'excluded';
export type Feature = { no: string; name: string; status: FeatureStatus; note: string; needsDecision: boolean };

/** 2026-11-21 역할 구분 변경 검수 초안 기준 기능 평가 */
export const FEATURES: Feature[] = [
  { no: '01', name: '격리 검수·접근 차단', status: 'done', note: '작업 전후 운영 차단 점검을 반복 확인했습니다.', needsDecision: false },
  { no: '02', name: '역할·담당 조직 관리', status: 'done', note: '본사·매장 직원, 스토어매니저, 기존 러닝 리더, 본사 트레이너, 관리자의 다섯 역할을 구분합니다. 러닝 리더 기존 권한을 유지하고 지정 관리자만 소속 회사 교육·코칭·담당자·자료 전체를 관리합니다. 본사 트레이너·지정 관리자가 일반 직원을 매장 책임자로 등록하고 매장을 변경합니다. 변경 즉시 이전 매장 권한을 회수하고 새 매장 권한을 부여하며 지정 이력과 기존 학습·코칭 기록을 보존합니다.', needsDecision: false },
  { no: '03', name: '공통 성장 기록·이러닝 조회', status: 'done', note: '복습 시간을 포함하고 수료 연도로 집계합니다. 직원 본인·현재 스토어매니저·본사 교육팀은 이전 지점 기록을 열람합니다.', needsDecision: false },
  { no: '04', name: '본사 집합 교육 결과 등록', status: 'done', note: '본사 트레이너가 교육 실시 후 실제 일자·시간·내용·참석자를 한 번에 저장합니다. 사전 계획 시간과 별도 최초 출석 등록은 요구하지 않으며 미래 일자는 차단합니다. 교육 상세에서 관련 온라인 강의를 검색·선택·연결·해제하고 저장 후 새로고침해도 연결이 유지됩니다. 본사 트레이너와 직원의 휴대전화 화면을 재검수했습니다. 직원은 기존 수강 권한이 있는 강의만 열며 수강·진도·수료 원본은 변경하지 않습니다.', needsDecision: false },
  { no: '05', name: '참석 관리·교육자료', status: 'done', note: '결과 저장 시 참석자를 확정하고 정정 이력을 유지합니다. 워드·문서·표·발표 자료 네 형식의 실제 파일 등록과 내려받기 원본 일치, 자료 보호 검사 24개를 확인했습니다. 한국어 파일 선택·등록 후 선택 초기화와 관리자/직원 복귀를 검수했습니다. 고객 실제 자료 확인은 최종 검수 항목에서 진행합니다.', needsDecision: false },
  { no: '06', name: '본사 방문 코칭 기록', status: 'done', note: '본사 트레이너가 소속 회사 매장 방문 후 실제 일자·시간·관찰·피드백·다음 실행·참석 직원을 한 번에 기록합니다. 본사 집합 교육·스토어매니저 코칭과 구분하고 기존 현장 기록을 보존합니다. 직원 코칭 상세·실행 계획·시간 보고로 연결합니다.', needsDecision: false },
  { no: '07', name: '매장 코칭 기록', status: 'done', note: '스토어매니저가 코칭 실시 후 실제 시간·피드백·참석 직원을 한 번에 저장합니다. 본인 작성·매장 범위와 코칭 이후 직원 실행 계획·후속 확인을 유지합니다.', needsDecision: false },
  { no: '08', name: '직원 실행 계획', status: 'done', note: '후속 확인이 기록된 실행 계획은 직원 수정이 차단됩니다. 판정 당시 계획과 변경 이력을 보존합니다.', needsDecision: false },
  { no: '09', name: '후속 확인·이력', status: 'done', note: '이행 완료·진행 중·미이행은 스토어매니저가 판정합니다. 확인 기간·예정일·미작성·점검 알림은 두지 않습니다.', needsDecision: false },
  { no: '10', name: '성장 홈·연간 표시', status: 'done', note: '성장 홈과 월별 기록을 유지합니다. 스탬프·미활동 경고·사전 교육 일정은 이번 범위에서 제외합니다.', needsDecision: false },
  { no: '11', name: '월별 성장 이력', status: 'done', note: '월별 여정과 기록 상세 연결을 확인했습니다.', needsDecision: false },
  { no: '12', name: '학습 목록·상세', status: 'done', note: '복습 합산·수료 연도·이전 지점 기록 조회를 반영했습니다. 휴대전화·작은 화면·컴퓨터 세 크기에서 온라인 기록 상세와 기존 강의 연결, 교육자료 조회, 연도·종류·상태·검색을 유지한 목록 복귀를 확인했습니다. 고객 실제 기기 확인은 최종 검수 항목에서 진행합니다.', needsDecision: false },
  { no: '13', name: '코칭 목록·상세', status: 'done', note: '날짜별 코칭 목록에서 별도 상세 화면으로 이동하고, 실행 계획·판정 이력을 확인한 뒤 선택 조건을 유지하며 목록으로 복귀합니다.', needsDecision: false },
  { no: '14', name: '트레이너 업무 공간', status: 'done', note: '정식 지정된 본사 트레이너는 로그인 후 본사 교육 화면으로 바로 이동하고 역할 전환에서 트레이너를 선택합니다. 본사 방문 코칭 메뉴와 결과 입력을 제공하며 집합 교육·교육자료를 담당합니다. 휴대전화에서 집합 교육·방문 코칭·매장 코칭 작성 중 자동 확인으로 입력이 중단되지 않도록 보완했습니다. 저장 실패 후 긴 글·참석자 유지, 재시도 중복 방지와 직원 상세 재조회를 확인했습니다. 외부 강사 배정은 하지 않습니다. 고객 실제 기기 확인은 최종 검수에서 진행합니다.', needsDecision: false },
  { no: '15', name: '팀 성장 화면', status: 'done', note: '본사 교육팀의 코칭 원문·시간 공개와 현재 매니저의 이전 지점 기록 조회를 반영했습니다. 주의 표시·평균은 제외합니다.', needsDecision: false },
  { no: '16', name: '시간 보고·내려받기', status: 'done', note: '복습 시간·세션당 30분·수료 일자 귀속을 적용하고 본사·현재 매니저의 허용된 코칭 시간을 보고서에 합산합니다.', needsDecision: false },
  { no: '17', name: '외부 직원 성과 연결', status: 'excluded', note: '외부 성과 연결 여부는 미확정이며 당장은 개발하지 않습니다. 현재 완료율 계산에서 제외합니다.', needsDecision: false },
  { no: '18', name: '과거 코칭 자료 이관', status: 'excluded', note: '외부의 과거 코칭 자료를 가져오지 않습니다. 앱에 이미 저장된 이전 지점 기록의 보존·열람과는 구분합니다.', needsDecision: false },
  { no: '19', name: '번역·추가 피드백', status: 'excluded', note: '우선 한국 직원만 적용합니다. 해외 적용·번역·추가 피드백은 현재 개발 범위와 완료율에서 제외합니다.', needsDecision: false },
  { no: '20', name: '완전 통합·최종 검수·공개', status: 'partial', note: '기존 홈·학습·관리자 직원 상세에 통합하고 회의 결정 사항을 반영했습니다. 기능별 개발 검수는 완료했습니다. 로그인 화면의 시연 계정·비밀번호 자동 입력을 제거했고, 검수 명단 계정에만 마이그로스가 열리는지 확인하는 「검수 계정 공개 현황」 화면을 추가했습니다. 고객 실제 문서·기기 확인, 지정 계정만 노출되는 운영 반영과 기존 학습·수료 보호 확인, 고객 최종 검수는 남았습니다. 초안 적용·게시는 별도 승인 전 진행하지 않습니다.', needsDecision: false },
];

export type Decision = { no: number; title: string; why: string; options: string[]; features: string[]; result: string; disposition: '반영' | '제외' | '보류' };

/** 고객이 작성한 11월 18일 회의 답변 */
export const DECISIONS: Decision[] = [
  { no: 1, title: '매장 코칭의 본사 공개', why: '본사 교육팀 트레이너에게 소속 회사의 코칭 시간과 원문 전체를 공개합니다.', options: [], features: ['15','16'], result: '본사 직원 상세에서 원문과 시간 확인', disposition: '반영' },
  { no: 2, title: '후속 확인 이후 실행 계획 잠금', why: '후속 확인이 끝난 계획은 직원이 수정하지 못합니다.', options: [], features: ['08'], result: '수정 버튼 제한과 저장 요청 차단', disposition: '반영' },
  { no: 3, title: '후속 확인 단계·기간', why: '이행 완료·진행 중·미이행을 유지하고 스토어매니저가 판단합니다.', options: [], features: ['09'], result: '기간·예정일을 두지 않음', disposition: '반영' },
  { no: 4, title: '미작성·점검 알림 제외', why: '직원 미작성 알림과 스토어매니저 점검 알림은 보내지 않습니다.', options: [], features: ['09'], result: '마이그로스 알림 중단 · 기존 이러닝 알림 유지', disposition: '반영' },
  { no: 5, title: '본사 교육팀 전담', why: '외부 강사를 집합 교육에 배정하지 않습니다.', options: [], features: ['14'], result: '본사 트레이너만 교육 운영', disposition: '반영' },
  { no: 6, title: '성장 홈 스탬프 제외', why: '스탬프 기능을 구현하지 않습니다.', options: [], features: ['10'], result: '월별 실제 기록 조회만 유지', disposition: '제외' },
  { no: 7, title: '복습·수료 연도·지점 이동 기록', why: '복습 시간을 포함하고 수료 연도로 집계합니다. 본인·현재 매니저·본사 교육팀이 이전 지점 기록을 봅니다.', options: [], features: ['03','12','16'], result: '조회와 시간 집계 반영 · 현재 지점별 직원 합산', disposition: '반영' },
  { no: 8, title: '팀 주의 표시·평균 제외', why: '팀 성장 주의 표시와 평균 기능을 구현하지 않습니다.', options: [], features: ['15'], result: '주의 경고 없이 실제 기록·건수 조회 · 평균 표시/계산 제거', disposition: '제외' },
  { no: 9, title: '외부 성과·과거 코칭 이관', why: '외부 성과는 당장 연결하지 않고 과거 코칭 자료는 가져오지 않습니다.', options: [], features: ['17','18'], result: '외부 성과는 보류 · 과거 자료 이관은 제외', disposition: '보류' },
  { no: 10, title: '국내 직원 우선 적용', why: '우선 한국 직원만 적용하고 해외·번역·추가 피드백은 개발하지 않습니다.', options: [], features: ['19'], result: '국내 지정 계정 확인 · 번역/추가 피드백 제외', disposition: '제외' },
];

export const STATUS_LABEL: Record<FeatureStatus, string> = { done: '완료', partial: '일부 완료', waiting: '대기', excluded: '범위 제외' };

/** 완료 1점, 일부 완료 0.5점, 대기 0점으로 계산한 참고 완료율 */
export function summarize(list: Feature[] = FEATURES) {
  const active = list.filter(f => f.status !== 'excluded');
  const count = (s: FeatureStatus) => active.filter(f => f.status === s).length;
  const done = count('done'), partial = count('partial'), waiting = count('waiting');
  const rate = active.length ? Math.round(((done + partial * 0.5) / active.length) * 1000) / 10 : 0;
  return { total: active.length, originalTotal: list.length, excluded: list.length - active.length, done, partial, waiting, rate, remaining: Math.round((100 - rate) * 10) / 10, decisions: list.filter(f => f.needsDecision && f.status !== 'done').length };
}

export type FlowStep = { label: string; features: string[] };
export type RoleFlow = { role: string; desc: string; steps: FlowStep[] };

/** 역할별 교육 흐름 단계와 관련 기능 번호 */
export const ROLE_FLOWS: RoleFlow[] = [
  { role: '트레이너(본사 교육팀)', desc: '집합 교육·매장 방문 코칭 실시 후 결과·참석·자료 관리', steps: [
    { label: '담당자 지정', features: ['01', '02'] },
    { label: '집합 교육 실시', features: ['04', '14'] },
    { label: '교육 결과·참석 입력', features: ['04', '05'] },
    { label: '매장 방문 코칭·결과 입력', features: ['06', '05', '14'] },
    { label: '성장 현황 조회', features: ['15', '03'] },
    { label: '시간 보고서', features: ['16'] },
    { label: '최종 검수·공개', features: ['19', '20'] },
  ] },
  { role: '스토어매니저', desc: '본인 매장 직원 코칭과 실행 계획·후속 확인', steps: [
    { label: '지점 직원 확인', features: ['02', '15'] },
    { label: '매장 코칭 실시', features: ['07'] },
    { label: '코칭 결과·참석 입력', features: ['05', '07'] },
    { label: '실행 계획 확인', features: ['08'] },
    { label: '후속 판정', features: ['09'] },
    { label: '팀 보고서', features: ['16'] },
  ] },
  { role: '직원(본사·매장)', desc: '학습·교육 참석부터 계획·후속 확인까지', steps: [
    { label: '온라인 학습 기록 연결', features: ['03', '12'] },
    { label: '본사 집합 교육 참석', features: ['04', '05'] },
    { label: '코칭 받기', features: ['06', '07', '13'] },
    { label: '실행 계획 작성', features: ['08'] },
    { label: '후속 확인', features: ['09'] },
    { label: '성장 홈·이력', features: ['10', '11'] },
  ] },
  { role: '러닝 리더', desc: '기존 학습 운영 권한 유지 · 본사 트레이너와 별도 역할', steps: [
    { label: '기존 역할 확인', features: ['01','02'] },
    { label: '기존 학습 운영 유지', features: ['02'] },
    { label: '트레이너 권한 분리', features: ['02','14'] },
  ] },
  { role: '관리자', desc: '검수 지정 관리자 · 소속 회사 교육·코칭·담당자·자료 전체 관리', steps: [
    { label: '검수 지정·소속 확인', features: ['01','02'] },
    { label: '교육·코칭 결과 관리', features: ['04','07'] },
    { label: '직원 계획·판정 관리', features: ['08','09'] },
    { label: '교육자료 관리', features: ['05','14'] },
    { label: '회사 성장·보고', features: ['15','16'] },
    { label: '최종 검수·공개', features: ['20'] },
  ] },
];

export function flowSummary(flow: RoleFlow, list: Feature[] = FEATURES) {
  const byNo = new Map(list.map(f => [f.no, f]));
  const steps = flow.steps.map(st => ({ ...st, items: st.features.flatMap(n => { const f = byNo.get(n); return f && f.status !== 'excluded' ? [f] : []; }), ...summarize(st.features.flatMap(n => { const f = byNo.get(n); return f && f.status !== 'excluded' ? [f] : []; })) }));
  const all = [...new Set(flow.steps.flatMap(s => s.features))].flatMap(n => { const f = byNo.get(n); return f && f.status !== 'excluded' ? [f] : []; });
  return { steps, ...summarize(all) };
}
