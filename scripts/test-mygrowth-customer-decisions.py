"""초안 전용: 2026-12-03 고객사 결정 반영 규칙 검사입니다. 모든 변경은 함께 되돌립니다."""
import subprocess, unittest
from pathlib import Path
from importlib.util import spec_from_file_location, module_from_spec
spec=spec_from_file_location('training',Path(__file__).with_name('test-mygrowth-training.py'))
m=module_from_spec(spec);spec.loader.exec_module(m)
BRANCH_B='b0000000-0000-4000-8000-000000000012'
FIELD='f1000000-0000-4000-8000-000000000001'
MANAGER='f1000000-0000-4000-8000-000000000002'
OTHER_MANAGER='b0000000-0000-4000-8000-000000000024'
def assign(user=m.HQ,branch=m.BRANCH,active='true'):return f"public.mygrowth_set_trainer_branch('{user}','{branch}',{active})"
def coach(branch=m.BRANCH,target=m.STAFF,key='eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01'):
    return f"public.mygrowth_record_field_coaching('{key}','{branch}','{m.HQ}','여러 지점 검수 코칭','2026-12-01','10:00','매장',30,'응대 순서를 함께 연습했습니다','질문을 먼저 하도록 안내했습니다',ARRAY['{target}'::uuid])"
def invalid(call):return f"DO $$ BEGIN PERFORM {call}; RAISE EXCEPTION '차단 실패'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END $$;"
PLAN=f"RESET ROLE; SELECT id AS pid,updated_at AS pat FROM public.mygrowth_action_plans WHERE training_id=:'tid' AND user_id='{m.STAFF}' \\gset\nSELECT set_config('t.pid',:'pid',true) IS NOT NULL,set_config('t.pat',:'pat',true) IS NOT NULL;"
def judge(status='completed',version=0,key='eeeeeeee-eeee-4eee-8eee-eeeeeeeeee11'):return f"public.mygrowth_save_followup(current_setting('t.pid')::uuid,'{status}','현장에서 확인했습니다',{version},current_setting('t.pat')::timestamptz,'{key}')"
class CustomerDecisions(unittest.TestCase):
    # 예시 자료에 이미 있는 트레이너 담당 지점을 비운 상태에서 시작합니다(검사 뒤 되돌림).
    def sql(self,s):return m.TrainingRules().sql(f"UPDATE public.mygrowth_assignments SET active=false WHERE user_id='{m.HQ}'; DELETE FROM public.mygrowth_assignment_audit WHERE user_id='{m.HQ}'; DELETE FROM public.user_roles WHERE user_id='{m.HQ}' AND role IN ('admin','super_admin');"+s)
    def denied(self,call):return m.TrainingRules().denied(call)
    # 3. 트레이너 한 사람이 여러 지점을 맡습니다
    def test_trainer_covers_two_branches(self):
        r=self.sql(m.session(m.HQ)+f"SELECT {assign()} IS NOT NULL; SELECT {assign(branch=BRANCH_B)} IS NOT NULL; SELECT count(*) FROM public.mygrowth_trainer_options() WHERE user_id='{m.HQ}'; SELECT {coach()} IS NOT NULL; SELECT {coach(BRANCH_B,m.B,'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee02')} IS NOT NULL; RESET ROLE; SELECT count(DISTINCT branch_id) FROM public.mygrowth_trainings WHERE trainer_id='{m.HQ}' AND title='여러 지점 검수 코칭'; SELECT count(*) FROM public.mygrowth_assignment_audit WHERE user_id='{m.HQ}' AND action='assign';")
        self.assertEqual(r,['t','t','2','t','t','2','2'])
    def test_unassigned_branch_denied_and_revoke_closes(self):
        self.sql(m.session(m.HQ)+self.denied(coach())+f"SELECT {assign()}; SELECT {coach()}; SELECT {assign(active='false')};"+self.denied(coach(key='eeeeeeee-eeee-4eee-8eee-eeeeeeeeee03')))
    def test_only_trainers_appoint_and_only_trainers_appointed(self):
        for uid in [m.A,m.STAFF,'33333333-3333-4333-8333-333333333333']:self.sql(m.session(uid)+self.denied(assign()))
        self.sql(m.session(m.HQ)+self.denied(assign(user=m.STAFF))+self.denied(assign(branch='00000000-0000-4000-8000-000000000000')))
    def test_home_move_keeps_other_branches_but_company_move_clears(self):
        r=self.sql(m.session(m.HQ)+f"SELECT {assign()} IS NOT NULL; SELECT {assign(branch=BRANCH_B)} IS NOT NULL; RESET ROLE; UPDATE public.profiles SET department_id='{BRANCH_B}' WHERE user_id='{m.HQ}'; SELECT count(*) FROM public.mygrowth_assignments WHERE user_id='{m.HQ}' AND active; INSERT INTO public.tenants(id,name) VALUES('eeeeeeee-0000-4000-8000-000000000001','검수 타 회사'); UPDATE public.profiles SET tenant_id='eeeeeeee-0000-4000-8000-000000000001' WHERE user_id='{m.HQ}'; SELECT count(*) FROM public.mygrowth_assignments WHERE user_id='{m.HQ}' AND active;")
        self.assertEqual(r[2:],['2','0'])
    def test_store_manager_still_one_branch(self):
        self.assertEqual(self.sql(m.session(m.A)+f"SELECT public.mygrowth_has_branch_role('{m.BRANCH}','store_manager'),public.mygrowth_has_branch_role('{BRANCH_B}','store_manager'),public.mygrowth_has_branch_role('{BRANCH_B}','trainer');"),['t|f|f'])
    # 1·5. 판정은 맡은 지점의 트레이너가 두 단계로만 합니다
    def test_assigned_trainer_judges_two_outcomes_only(self):
        base=m.session(m.HQ)+f"SELECT {assign()} IS NOT NULL; SELECT {coach()} AS tid \\gset\n"+m.session(m.STAFF)+"SELECT public.mygrowth_save_action_plan(:'tid','첫 인사 뒤 질문부터 합니다','ko') IS NOT NULL;"+PLAN
        r=self.sql(base+m.session(m.HQ)+invalid(judge('in_progress'))+f"SELECT {judge('not_completed')}; SELECT {judge('completed',1,'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee12')};")
        self.assertEqual(r[-2:],['1','2'])
        self.sql(base+m.session(m.HQ)+f"SELECT {assign(active='false')};"+self.denied(judge()))
    def test_trainer_reads_but_never_judges_manager_coaching(self):
        r=self.sql(m.session(m.HQ)+f"SELECT {assign()} IS NOT NULL; SELECT public.mygrowth_staff_detail('{m.STAFF}','{MANAGER}') IS NOT NULL; SELECT public.mygrowth_has_branch_role('{m.BRANCH}','store_manager');")
        self.assertEqual(r,['t','t','f'])
        # 본사 트레이너 조회는 설정과 무관하게 항상 열려 있습니다(회의 결정으로 조회 범위가 바뀐 뒤 기준).
        self.assertEqual(self.sql("UPDATE public.mygrowth_hq_visibility SET enabled=false;"+m.session(m.HQ)+f"SELECT public.mygrowth_staff_detail('{m.STAFF}','{MANAGER}') IS NOT NULL;"),['t'])
    def test_legacy_judgments_preserved(self):
        self.assertEqual(self.sql("SELECT count(*) FROM public.mygrowth_followup_audit WHERE status='in_progress';"),['3'])
    # 4. 판정 뒤에도 실행 계획을 고칩니다
    def test_plan_editable_after_judgment_and_history_kept(self):
        r=self.sql(m.session(m.HQ)+f"SELECT {assign()} IS NOT NULL; SELECT {coach()} AS tid \\gset\n"+m.session(m.STAFF)+"SELECT public.mygrowth_save_action_plan(:'tid','처음 계획','ko') IS NOT NULL;"+PLAN+m.session(m.HQ)+f"SELECT {judge()};"+m.session(m.STAFF)+"SELECT public.mygrowth_save_action_plan(:'tid','판정 뒤 고친 계획','ko') IS NOT NULL; SELECT r->>'plan_body' FROM jsonb_array_elements(public.mygrowth_employee_feed()) r WHERE r->>'training_id'=:'tid'; SELECT public.mygrowth_followup_detail(:'pid')->'history'->0->>'plan_body';")
        self.assertEqual(r[-3:],['t','판정 뒤 고친 계획','처음 계획'])
    # 2. 보고서에 스토어매니저와 트레이너 코칭 시간이 모두 들어갑니다
    def test_report_shows_manager_coaching_to_trainer(self):
        q=f"SELECT field_minutes,manager_minutes,manager_hidden FROM public.mygrowth_time_report('2026-10-01','2026-11-30','person') WHERE scope_key='{m.STAFF}';"
        self.assertEqual(self.sql(m.session(m.HQ)+q+m.session(m.STAFF)+q+m.session(m.A)+q),['50|30|f','50|30|f','50|30|f'])
        self.sql(m.session(OTHER_MANAGER)+self.denied("public.mygrowth_time_report('2026-10-01','2026-11-30','person')"))
        self.assertEqual(self.sql(m.session(m.B)+q),[])
    def test_outsiders_get_nothing(self):
        for uid in ['22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333']:
            self.sql(m.session(uid)+self.denied(assign())+self.denied(coach())+self.denied("public.mygrowth_time_report('2026-10-01','2026-11-30','person')")+"SELECT count(*) FROM public.mygrowth_trainer_branch_directory();")
if __name__=='__main__':
    subprocess.run(['bash','scripts/mygrowth-draft-isolation.sh','verify'],check=True,stdout=subprocess.DEVNULL)
    unittest.main()
