"""초안에서 실시 후 결과 등록 규칙을 검사하고 검사 자료를 되돌립니다."""
import unittest
from pathlib import Path
from importlib.util import spec_from_file_location, module_from_spec

spec = spec_from_file_location('training', Path(__file__).with_name('test-mygrowth-training.py'))
m = module_from_spec(spec)
spec.loader.exec_module(m)
T = f"(SELECT id FROM public.mygrowth_trainings WHERE request_id='{m.KEY}')"

def result(kind, minutes='47', date="'2026-11-18'", target=m.STAFF):
    common = f"'{m.KEY}','{m.BRANCH}','{m.HQ if kind == 'education' else m.A}','사후 결과 검사'"
    if kind == 'education':
        return f"public.mygrowth_record_training_result({common},'집합 교육',{date},'실시 장소',{minutes},'실시한 교육 내용',ARRAY['{target}'::uuid])"
    return f"public.mygrowth_record_coaching_result({common},{date},'실시 장소',{minutes},'관찰','직원 피드백','사후 실천','ko',ARRAY['{target}'::uuid])"

class ResultRules(unittest.TestCase):
    def sql(self, body):
        return m.TrainingRules().sql(body)

    def each(self):
        return [('education', m.HQ), ('coaching', m.A)]

    def rejected(self, call):
        return f"DO $$ BEGIN PERFORM {call}; RAISE EXCEPTION '사전 입력 차단 실패'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END $$;"

    def test_results_and_attendance_saved_together(self):
        for kind, actor in self.each():
            with self.subTest(kind=kind):
                rows = self.sql(m.session(actor)+f"SELECT {result(kind)}; SELECT actual_minutes,attendance_version FROM public.mygrowth_trainings WHERE id={T}; SELECT attendance_status FROM public.mygrowth_training_targets WHERE training_id={T}; SELECT count(*) FROM public.mygrowth_training_attendance_audit WHERE training_id={T};")
                self.assertEqual(rows[1:], ['47|1', 'attended', '1'])

    def test_actual_time_required(self):
        for kind, actor in self.each():
            self.assertEqual(self.sql(m.session(actor)+self.rejected(result(kind, 'NULL'))+f"SELECT count(*) FROM public.mygrowth_trainings WHERE request_id='{m.KEY}';"), ['0'])

    def test_future_execution_rejected(self):
        for kind, actor in self.each():
            self.assertEqual(self.sql(m.session(actor)+self.rejected(result(kind, date="(now() AT TIME ZONE 'Asia/Seoul')::date+1"))+f"SELECT count(*) FROM public.mygrowth_trainings WHERE request_id='{m.KEY}';"), ['0'])

    def test_today_execution_allowed(self):
        for kind, actor in self.each():
            call = result(kind, date="(now() AT TIME ZONE 'Asia/Seoul')::date")
            self.assertEqual(self.sql(m.session(actor)+f"SELECT {call} IS NOT NULL;"), ['t'])

    def test_retry_does_not_duplicate_records_or_audit(self):
        for kind, actor in self.each():
            self.assertEqual(self.sql(m.session(actor)+f"SELECT {result(kind)}={result(kind)}; SELECT count(*) FROM public.mygrowth_training_attendance_audit WHERE training_id={T};"), ['t', '1'])

    def test_retry_does_not_reset_corrected_attendance(self):
        for kind, actor in self.each():
            rows = self.sql(m.session(actor)+f"SELECT {result(kind)}; SELECT public.mygrowth_attendance_save({T},ARRAY[]::uuid[],1); SELECT {result(kind)}; SELECT attendance_status FROM public.mygrowth_training_targets WHERE training_id={T}; SELECT attendance_version FROM public.mygrowth_trainings WHERE id={T};")
            self.assertEqual(rows[-2:], ['absent', '2'])

    def test_attendance_audit_failure_rolls_back_everything(self):
        trigger = "CREATE FUNCTION pg_temp.fail_result_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION '결과 이력 저장 실패' USING ERRCODE='23514'; END $$; CREATE TRIGGER result_audit_failure BEFORE INSERT ON public.mygrowth_training_attendance_audit FOR EACH ROW EXECUTE FUNCTION pg_temp.fail_result_audit();"
        for kind, actor in self.each():
            call = result(kind)
            rows = self.sql(trigger+m.session(actor)+f"DO $$ BEGIN PERFORM {call}; RAISE EXCEPTION '부분 저장 실패'; EXCEPTION WHEN check_violation THEN NULL; END $$; RESET ROLE; SELECT count(*) FROM public.mygrowth_trainings WHERE request_id='{m.KEY}'; SELECT count(*) FROM public.mygrowth_manager_coaching c JOIN public.mygrowth_trainings t ON t.id=c.training_id WHERE t.request_id='{m.KEY}';")
            self.assertEqual(rows, ['0', '0'])

    def test_employee_can_immediately_write_post_execution_plan(self):
        for kind, actor in self.each():
            rows = self.sql(m.session(actor)+f"SELECT {result(kind)}; RESET ROLE; SELECT set_config('result.training',{T}::text,true) IS NOT NULL;"+m.session(m.STAFF)+"SELECT public.mygrowth_save_action_plan(current_setting('result.training')::uuid,'교육 이후 실천할 내용','ko') IS NOT NULL;")
            self.assertEqual(rows[-1], 't')

    def test_cross_branch_targets_fail_atomically(self):
        for kind, actor in self.each():
            self.assertEqual(self.sql(m.session(actor)+m.TrainingRules().denied(result(kind, target=m.B))+f"SELECT count(*) FROM public.mygrowth_trainings WHERE request_id='{m.KEY}';"), ['0'])

    def test_employee_cannot_register_results(self):
        for kind, _ in self.each():
            self.sql(m.session(m.STAFF)+m.TrainingRules().denied(result(kind)))

    def test_legacy_entry_cannot_bypass_result_rules(self):
        self.sql(m.session(m.HQ)+self.rejected(m.create().replace('60,60,', '60,NULL,')))
        self.sql(m.session(m.HQ)+self.rejected(m.create().replace("'2026-11-18'", "(now() AT TIME ZONE 'Asia/Seoul')::date+1")))

    def test_historical_times_and_lms_records_unchanged(self):
        query = "SELECT md5(coalesce(jsonb_agg(to_jsonb(x) ORDER BY id)::text,'')) FROM public.enrollments x; SELECT md5(coalesce(jsonb_agg(to_jsonb(x) ORDER BY id)::text,'')) FROM public.mygrowth_trainings x WHERE request_id IS DISTINCT FROM '"+m.KEY+"'::uuid;"
        for kind, actor in self.each():
            rows = self.sql(query+m.session(actor)+f"SELECT {result(kind)}; RESET ROLE;"+query)
            self.assertEqual(rows[:2], rows[-2:])

if __name__ == '__main__':
    unittest.main()