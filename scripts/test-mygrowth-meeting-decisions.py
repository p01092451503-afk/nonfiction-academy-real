"""회의 확정 규칙을 분리된 초안에서 검사하며 변경 자료는 모두 되돌립니다."""
import unittest
from pathlib import Path
from importlib.util import spec_from_file_location, module_from_spec

def load(name, filename):
    spec = spec_from_file_location(name, Path(__file__).with_name(filename))
    module = module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

m = load('training', 'test-mygrowth-training.py')
f = load('followup', 'test-mygrowth-10-followup.py')
FIELD = 'f1000000-0000-4000-8000-000000000001'
COACH = 'f1000000-0000-4000-8000-000000000002'
BRANCH_B = 'b0000000-0000-4000-8000-000000000012'
COURSE = 'c0000000-0000-4000-8000-000000000001'
ENROLLMENT = 'f1000000-0000-4000-8000-000000000021'

def transfer():
    return f"UPDATE public.mygrowth_staff_registry SET branch_id='{BRANCH_B}' WHERE user_id='{m.STAFF}'; UPDATE public.profiles SET department_id='{BRANCH_B}' WHERE user_id='{m.STAFF}';"

class MeetingDecisionRules(unittest.TestCase):
    def sql(self, body):
        return m.TrainingRules().sql(body)

    def test_hq_reads_coaching_original_and_time(self):
        rows = self.sql(m.session(m.HQ)+f"SELECT public.mygrowth_staff_detail('{m.STAFF}','{COACH}')->>'feedback'; SELECT manager_minutes>0,manager_hidden FROM public.mygrowth_time_report('2026-01-01','2026-12-31','person') WHERE scope_key='{m.STAFF}';")
        self.assertTrue(rows[0])
        self.assertEqual(rows[1], 't|f')

    def test_hq_cannot_change_coaching_attendance(self):
        self.sql(m.session(m.HQ)+m.TrainingRules().denied(f"public.mygrowth_attendance_save('{COACH}',ARRAY[]::uuid[],1)"))

    def test_current_manager_reads_previous_branch_original(self):
        rows = self.sql(transfer()+m.session(m.B)+f"SELECT public.mygrowth_staff_detail('{m.STAFF}','{COACH}')->>'training_id'; SELECT count(*) FROM public.mygrowth_staff_directory() WHERE user_id='{m.STAFF}';")
        self.assertEqual(rows, [COACH, '1'])

    def test_previous_manager_loses_transferred_employee(self):
        rows = self.sql(transfer()+m.session(m.A)+f"SELECT count(*) FROM public.mygrowth_staff_directory() WHERE user_id='{m.STAFF}';"+m.TrainingRules().denied(f"public.mygrowth_staff_detail('{m.STAFF}','{COACH}')"))
        self.assertEqual(rows, ['0'])

    def test_prior_minutes_follow_current_branch(self):
        rows = self.sql(m.session(m.HQ)+f"SELECT manager_minutes FROM public.mygrowth_time_report('2026-01-01','2026-12-31','person') WHERE scope_key='{m.STAFF}'; RESET ROLE; "+transfer()+m.session(m.HQ)+f"SELECT manager_minutes FROM public.mygrowth_time_report('2026-01-01','2026-12-31','person') WHERE scope_key='{m.STAFF}'; SELECT scope_label LIKE '%한남%' FROM public.mygrowth_time_report('2026-01-01','2026-12-31','person') WHERE scope_key='{m.STAFF}';")
        self.assertGreater(int(rows[0]), 0)
        self.assertEqual(rows[1], rows[0])
        self.assertEqual(rows[2], 't')

    def test_employee_owns_prior_branch_records(self):
        rows = self.sql(transfer()+m.session(m.STAFF)+f"SELECT count(*) FROM jsonb_array_elements(public.mygrowth_employee_feed()) r WHERE r->>'training_id'='{COACH}'; SELECT count(*) FROM jsonb_array_elements(public.mygrowth_employee_feed()) r WHERE r->>'training_id'='{FIELD}';")
        self.assertEqual(rows, ['1', '1'])

    def test_cross_company_hq_cannot_read(self):
        setup = f"INSERT INTO public.tenants(id,name) VALUES('eeeeeeee-0000-4000-8000-000000000099','범위 검사 회사'); UPDATE public.mygrowth_staff_registry SET tenant_id='eeeeeeee-0000-4000-8000-000000000099' WHERE user_id='{m.STAFF}'; UPDATE public.profiles SET tenant_id='eeeeeeee-0000-4000-8000-000000000099' WHERE user_id='{m.STAFF}';"
        rows = self.sql(setup+m.session(m.HQ)+f"SELECT count(*) FROM public.mygrowth_time_report('2026-01-01','2026-12-31','person') WHERE scope_key='{m.STAFF}';"+m.TrainingRules().denied(f"public.mygrowth_staff_detail('{m.STAFF}','{COACH}')"))
        self.assertEqual(rows, ['0'])

    def test_korean_employees_only(self):
        rows = self.sql(f"UPDATE public.departments SET country='JP' WHERE id='{m.BRANCH}';"+m.session(m.STAFF)+"SELECT public.is_mygrowth_reviewer();"+m.session(m.HQ)+f"SELECT count(*) FROM public.mygrowth_staff_directory() WHERE user_id='{m.STAFF}';")
        self.assertEqual(rows, ['f', '0'])

    # 2026-12-03 고객사 결정: 판정 뒤에도 직원이 실행 계획을 고칠 수 있고, 판정은 이행완료·미이행 두 가지입니다.
    def test_assessed_plan_stays_editable(self):
        for status in ['completed', 'not_completed']:
            rows = self.sql(f.setup()+m.session(m.A)+f"SELECT {f.save(status)};"+m.session(m.STAFF)+f"SELECT public.mygrowth_plan_locked({f.P}); SELECT {f.plans.SAVE('판정 뒤 고친 계획')} IS NOT NULL; SELECT body FROM public.mygrowth_my_action_plans() WHERE plan_id={f.P};")
            self.assertEqual(rows[-3:], ['f', 't', '판정 뒤 고친 계획'])

    def test_manager_decides_two_outcomes(self):
        for status in ['completed', 'not_completed']:
            rows = self.sql(f.setup()+m.session(m.A)+f"SELECT {f.save(status)}; SELECT {f.detail()}->'history'->0->>'status';")
            self.assertEqual(rows[-1], status)

    def test_no_growth_notifications_for_plan_or_followup(self):
        rows = self.sql(f.setup()+m.session(m.A)+f"SELECT {f.save()}; RESET ROLE; SELECT count(*) FROM public.notifications WHERE mygrowth_training_id=(SELECT training_id FROM public.mygrowth_action_plans WHERE id={f.P});")
        self.assertEqual(rows[-1], '0')

    def test_review_time_in_completion_year_with_session_cap(self):
        setup = f"DELETE FROM public.course_learning_sessions WHERE user_id='{m.STAFF}'; UPDATE public.enrollments SET completed_at='2026-01-05 00:00:00+00' WHERE id='{ENROLLMENT}'; INSERT INTO public.course_learning_sessions(user_id,course_id,tenant_id,started_at,last_heartbeat_at) SELECT '{m.STAFF}','{COURSE}',tenant_id,'2025-12-20 00:00:00+00','2025-12-20 00:50:00+00' FROM public.mygrowth_staff_registry WHERE user_id='{m.STAFF}'; INSERT INTO public.course_learning_sessions(user_id,course_id,tenant_id,started_at,last_heartbeat_at) SELECT '{m.STAFF}','{COURSE}',tenant_id,'2026-02-01 00:00:00+00','2026-02-01 00:12:00+00' FROM public.mygrowth_staff_registry WHERE user_id='{m.STAFF}';"
        rows = self.sql(setup+m.session(m.STAFF)+"SELECT online_minutes FROM public.mygrowth_time_report('2025-01-01','2025-12-31','person'); SELECT online_minutes FROM public.mygrowth_time_report('2026-01-01','2026-12-31','person');"+f"SELECT actual_minutes FROM public.mygrowth_learning_list() WHERE feed_key='elearning:{ENROLLMENT}';")
        self.assertEqual(rows, ['0', '42', '42'])

    def test_team_does_not_calculate_average(self):
        rows = self.sql(m.session(m.HQ)+"SELECT bool_and(avg_progress=0) FROM public.mygrowth_team_summary();")
        self.assertEqual(rows, ['t'])

if __name__ == '__main__':
    unittest.main()