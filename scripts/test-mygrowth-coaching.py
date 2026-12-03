"""초안 전용 역할 구분 및 이전 현장 코칭 보존 검사입니다."""
import unittest, subprocess
from pathlib import Path
from importlib.util import spec_from_file_location, module_from_spec
spec=spec_from_file_location('training',Path(__file__).with_name('test-mygrowth-training.py'))
m=module_from_spec(spec);spec.loader.exec_module(m)
FIELD='f1000000-0000-4000-8000-000000000001'
def create():
    return f"public.mygrowth_create_field_coaching('{m.KEY}','{m.BRANCH}','{m.A}','검수 필드 코칭','2026-11-07','성수',30,NULL,'관찰','피드백','실행',ARRAY['{m.STAFF}'::uuid])"
class CoachingRules(unittest.TestCase):
    def sql(self,s):return m.TrainingRules().sql(s)
    def denied(self,c):return m.TrainingRules().denied(c)
    def test_employee_has_no_work_authority(self):
        self.assertEqual(self.sql(m.session(m.STAFF)+"SELECT public.mygrowth_screen_capabilities()->>'manager',public.mygrowth_screen_capabilities()->>'trainer',public.mygrowth_screen_capabilities()->>'can_educate';"),['false|false|false'])
    def test_store_manager_is_not_hq_trainer(self):
        self.assertEqual(self.sql(m.session(m.A)+"SELECT public.mygrowth_screen_capabilities()->>'manager',public.mygrowth_screen_capabilities()->>'trainer',public.mygrowth_screen_capabilities()->>'can_educate';"),['true|false|false'])
    def test_hq_trainer_is_not_store_manager(self):
        self.assertEqual(self.sql(m.session(m.HQ)+"SELECT public.mygrowth_screen_capabilities()->>'manager',public.mygrowth_screen_capabilities()->>'trainer',public.mygrowth_screen_capabilities()->>'can_educate';"),['false|true|true'])
    def test_old_trainer_assignment_never_grants_training(self):
        self.sql(m.session(m.A)+self.denied(m.create()))
        self.assertEqual(self.sql(m.session(m.A)+f"SELECT public.mygrowth_has_branch_role('{m.BRANCH}','trainer');"),['f'])
    def test_new_field_coaching_disabled_for_every_role(self):
        for uid in [m.HQ,m.A,m.B,m.STAFF]:
            self.sql(m.session(uid)+self.denied(create()))
    def test_hq_only_instructor_directory(self):
        self.assertEqual(self.sql(m.session(m.HQ)+f"SELECT count(*) FROM public.mygrowth_training_directory() WHERE is_trainer AND user_id<>'{m.HQ}'; SELECT count(*) FROM public.mygrowth_training_directory() WHERE is_trainer AND user_id='{m.HQ}';"),['0','2'])
    def test_previous_field_record_author_can_read(self):
        self.assertEqual(self.sql(m.session(m.A)+f"SELECT count(*) FROM public.mygrowth_field_coaching_list() WHERE id='{FIELD}';"),['1'])
    def test_hq_other_branch_and_employee_cannot_read_field_notes(self):
        for uid in [m.HQ,m.B,m.STAFF]:
            self.assertEqual(self.sql(m.session(uid)+f"SELECT count(*) FROM public.mygrowth_field_coaching WHERE training_id='{FIELD}'; SELECT count(*) FROM public.mygrowth_field_coaching_list() WHERE id='{FIELD}';"),['0','0'])
    def test_manager_can_read_own_branch_education_but_not_edit_attendance(self):
        t=f"(SELECT id FROM public.mygrowth_trainings WHERE request_id='{m.KEY}')"
        r=self.sql(m.session(m.HQ)+f"SELECT {m.create()}; RESET ROLE; SELECT set_config('role.training',{t}::text,true) IS NOT NULL;"+m.session(m.A)+f"SELECT public.mygrowth_staff_record_scope('{m.STAFF}',current_setting('role.training')::uuid);"+self.denied("public.mygrowth_attendance_save(current_setting('role.training')::uuid,ARRAY[]::uuid[],0)"))
        self.assertEqual(r[-1],'t')
    def test_other_branch_cannot_read_education_staff_records(self):
        t=f"(SELECT id FROM public.mygrowth_trainings WHERE request_id='{m.KEY}')"
        r=self.sql(m.session(m.HQ)+f"SELECT {m.create()}; RESET ROLE; SELECT set_config('role.training',{t}::text,true) IS NOT NULL;"+m.session(m.B)+f"SELECT public.mygrowth_staff_record_scope('{m.STAFF}',current_setting('role.training')::uuid);")
        self.assertEqual(r[-1],'f')
    def test_hq_can_neither_appoint_branch_trainer_nor_edit_coaching(self):
        self.sql(m.session(m.HQ)+f"DO $$ BEGIN PERFORM public.mygrowth_set_assignment('{m.A}','trainer',true); RAISE EXCEPTION '차단 실패'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END $$;"+self.denied(f"public.mygrowth_attendance_save('{FIELD}',ARRAY[]::uuid[],0)"))
    def test_revoked_manager_loses_historical_read(self):
        self.assertEqual(self.sql(f"UPDATE public.mygrowth_assignments SET active=false WHERE user_id='{m.A}' AND role='store_manager';"+m.session(m.A)+f"SELECT count(*) FROM public.mygrowth_field_coaching_list() WHERE id='{FIELD}';"),['0'])
if __name__=='__main__':
    subprocess.run(['bash','scripts/mygrowth-draft-isolation.sh','verify'],check=True,stdout=subprocess.DEVNULL)
    unittest.main()
