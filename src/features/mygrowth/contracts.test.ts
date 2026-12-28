import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MANAGER_COACHING_TITLES } from './resultEntry';

/**
 * .lovable/contracts.md 의 공통 조건(I1·I2·I3)을 저장 구조 변경 파일에서 직접 확인합니다.
 * 0067번 이후에 추가·변경되는 My Growth 서버 기능이 검수 명단·범위 검사 없이, 또는 비로그인 실행 권한을 남긴 채 들어오면 실패합니다.
 */
const dir = join(process.cwd(), 'drizzle/migrations');
const files = readdirSync(dir).filter((f) => /^\d{4}_.*\.sql$/.test(f) && Number(f.slice(0, 4)) >= 67).sort();
const sql = files.map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');

const GATES = /is_mygrowth_reviewer\(|mygrowth_edu_tenant\(|mygrowth_session_scope\(|mygrowth_owner_read_target\(|mygrowth_employee_read_scope\(|mygrowth_material_scope\(|mygrowth_create_manager_coaching\(|mygrowth_ll_viewer_tenant\(|mygrowth_ll_leader_branch\(/;

function definerFunctions() {
  const out: { name: string; body: string; created: boolean }[] = [];
  // 한 기능의 머리말이 다음 CREATE 까지 넘어가지 않게 합니다($$ 로 쓴 다른 기능을 잘못 묶지 않도록).
  const re = /CREATE (OR REPLACE )?FUNCTION public\.(mygrowth_[a-z_]+)\(((?:(?!CREATE )[\s\S])*?)\$function\$([\s\S]*?)\$function\$/g;
  for (let m = re.exec(sql); m; m = re.exec(sql)) {
    if (/SECURITY DEFINER/.test(m[3])) out.push({ name: m[2], body: m[4], created: !m[1] });
  }
  return out;
}

describe('My Growth 계약: 서버 기능의 공통 조건', () => {
  const fns = definerFunctions();

  it('검사 대상 기능을 찾습니다', () => {
    expect(files.length).toBeGreaterThanOrEqual(5);
    expect(new Set(fns.map((f) => f.name)).size).toBeGreaterThanOrEqual(16);
  });

  it('I1: 모든 My Growth 서버 기능은 검수 명단 또는 범위 검사를 거칩니다', () => {
    const ungated = fns.filter((f) => !GATES.test(f.body)).map((f) => f.name);
    expect(ungated).toEqual([]);
  });

  it('I2: 새로 만든 My Growth 서버 기능은 비로그인 실행 권한을 회수합니다', () => {
    // 기존 기능을 고쳐 쓴 경우(OR REPLACE)는 이전 변경에서 회수한 권한이 그대로 유지되므로 새로 만든 기능만 봅니다.
    const names = [...new Set(fns.filter((f) => f.created).map((f) => f.name))];
    expect(names.length).toBeGreaterThanOrEqual(13);
    const revoked = (name: string) => new RegExp(`REVOKE ALL ON FUNCTION[^;]*public\\.${name}\\([^;]*FROM PUBLIC, anon`).test(sql);
    expect(names.filter((n) => !revoked(n))).toEqual([]);
  });

  it('I3: 설문 표 3종은 RLS를 켜고 클라이언트 권한을 회수하며 정책을 만들지 않습니다', () => {
    for (const t of ['mygrowth_survey_templates', 'mygrowth_surveys', 'mygrowth_survey_responses']) {
      expect(sql).toMatch(new RegExp(`ALTER TABLE public\\.${t} ENABLE ROW LEVEL SECURITY`));
      expect(sql).not.toMatch(new RegExp(`CREATE POLICY[^;]*ON public\\.${t}\\b`));
      expect(sql).not.toMatch(new RegExp(`GRANT[^;]*ON[^;]*public\\.${t}\\b[^;]*TO[^;]*(anon|authenticated)`));
    }
    expect(sql).toMatch(/REVOKE ALL ON public\.mygrowth_survey_templates, public\.mygrowth_surveys, public\.mygrowth_survey_responses FROM PUBLIC, anon, authenticated/);
  });

  it('I6: 스토어매니저 코칭과 설문 응답은 같은 요청·다른 내용을 거부합니다', () => {
    const last = (name: string) => fns.filter((f) => f.name === name).at(-1)!.body;
    expect(last('mygrowth_record_manager_coaching')).toMatch(/_stored IS DISTINCT FROM _m[\s\S]*RAISE EXCEPTION/);
    expect(last('mygrowth_survey_submit')).toMatch(/prior\.answers = _answers THEN RETURN prior\.id[\s\S]*RAISE EXCEPTION/);
  });

  it('C8: 관리자 집계 조회는 호출자 검사를 거치고 비로그인 실행 권한을 회수합니다', () => {
    expect(sql).toMatch(/dashboard_caller_allowed\(/);
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.%I\(%s\) FROM PUBLIC, anon/);
  });

  it('C9: 러닝리더 부여·해제·이력은 관리자 검사를 거치고, 이력 표는 화면에서 직접 읽거나 쓸 수 없습니다', () => {
    for (const name of ['admin_set_learning_leader', 'admin_learning_leader_history']) {
      const body = sql.split(`FUNCTION public.${name}(`)[1].split('END $$')[0];
      expect(body).toMatch(/has_role\(auth\.uid\(\),'admin'\)[\s\S]*42501/);
      expect(sql).toMatch(new RegExp(`REVOKE EXECUTE ON FUNCTION public\\.${name}\\([^)]*\\) FROM PUBLIC, anon`));
    }
    expect(sql).toMatch(/REVOKE ALL ON public\.learning_leader_audit FROM PUBLIC, anon, authenticated/);
    expect(sql).not.toMatch(/CREATE POLICY[^;]*learning_leader_audit/);
  });

  it('C12: 러닝리더 일정·리포트는 본인 매장 러닝리더만 쓰고, 피드백은 교육팀만 씁니다', () => {
    const body = (name: string) => sql.split(`FUNCTION public.${name}(`)[1].split('END $function$')[0];
    for (const name of ['mygrowth_ll_schedule_save', 'mygrowth_ll_schedule_cancel', 'mygrowth_ll_report_save']) {
      expect(body(name)).toMatch(/mine uuid := public\.mygrowth_ll_leader_branch\(\)[\s\S]*IF mine IS NULL THEN RAISE EXCEPTION[\s\S]*42501/);
    }
    expect(body('mygrowth_ll_report_feedback_add')).toMatch(/mygrowth_edu_tenant\(\)[\s\S]*IF t IS NULL[\s\S]*42501/);
    expect(sql).toMatch(/REVOKE ALL ON public\.mygrowth_ll_schedules, public\.mygrowth_ll_reports, public\.mygrowth_ll_report_feedback FROM PUBLIC, anon, authenticated/);
    expect(sql).not.toMatch(/CREATE POLICY[^;]*mygrowth_ll_/);
  });

  it('C14: 새 설문은 익명만 받고, CXE 매장 설정은 교육팀만 다룹니다', () => {
    const trigger = sql.split('FUNCTION public.mygrowth_check_survey_anonymous()')[1].split('END $function$')[0];
    expect(trigger).toMatch(/TG_OP='INSERT' AND NEW\.anonymous IS DISTINCT FROM true/);
    expect(trigger).toMatch(/NEW\.anonymous IS DISTINCT FROM OLD\.anonymous/);
    for (const name of ['mygrowth_cxe_store_list', 'mygrowth_cxe_store_save']) {
      expect(sql.split(`FUNCTION public.${name}(`)[1].split('END $function$')[0]).toMatch(/mygrowth_edu_tenant\(\) IS NULL[\s\S]*42501/);
    }
    expect(sql).toMatch(/REVOKE ALL ON public\.mygrowth_cxe_stores FROM PUBLIC, anon, authenticated/);
  });

  it('C15: 주차별 콘텐츠·관련 자료는 교육팀만 쓰고, 조회는 국가 범위를 거칩니다', () => {
    // 마지막으로 정의한 본문(권한 문장이 아니라 CREATE 문)을 봅니다.
    const body = (name: string) => [...sql.matchAll(new RegExp(`CREATE (?:OR REPLACE )?FUNCTION public\\.${name}\\([\\s\\S]*?\\$function\\$([\\s\\S]*?)\\$function\\$`, 'g'))].at(-1)![1];
    for (const name of ['mygrowth_ll_guide_save', 'mygrowth_ll_file_reserve', 'mygrowth_ll_file_archive']) {
      expect(body(name)).toMatch(/mygrowth_edu_tenant\(\)[\s\S]*42501/);
    }
    for (const name of ['mygrowth_ll_guide_list', 'mygrowth_ll_content_list', 'mygrowth_ll_file_access', 'mygrowth_ll_schedule_save']) {
      expect(body(name)).toContain('mygrowth_ll_country_visible(');
    }
    expect(sql).toMatch(/REVOKE ALL ON public\.mygrowth_ll_files FROM PUBLIC, anon, authenticated/);
    expect(sql).toMatch(/ALTER TABLE public\.mygrowth_ll_files ENABLE ROW LEVEL SECURITY/);
    expect(sql).not.toMatch(/CREATE POLICY[^;]*mygrowth_ll_files/);
  });

  it('C9: 「러닝 매니저」 직책 구분은 관리자와 서버 작업만 바꿉니다', () => {
    const body = sql.split('FUNCTION public.guard_learning_manager_position()')[1].split('END $$')[0];
    expect(body).toMatch(/auth\.uid\(\) IS NOT NULL[\s\S]*is_learning_manager_position\(OLD\.position\) IS DISTINCT FROM[\s\S]*NOT \(public\.has_role\(auth\.uid\(\),'admin'\)[\s\S]*42501/);
    expect(sql).toMatch(/CREATE TRIGGER guard_learning_manager_position BEFORE UPDATE OF position ON public\.profiles/);
  });

  it('C11: 새 스토어매니저 코칭명은 화면과 저장소가 같은 3개만 받습니다', () => {
    const trigger = sql.split('FUNCTION public.mygrowth_check_manager_title()')[1].split('END $$')[0];
    const allowed = [...trigger.split('NEW.title NOT IN (')[1].split(')')[0].matchAll(/'([^']+)'/g)].map((m) => m[1]);
    expect(allowed).toEqual(['세일즈 및 고객응대', '직급별 역량 및 팀워크', '오퍼레이션']);
    expect([...MANAGER_COACHING_TITLES]).toEqual(allowed);
  });
});
