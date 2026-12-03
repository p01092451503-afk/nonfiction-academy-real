"""본사 방문 코칭의 결과·참석·권한을 검사하고 모든 검사 자료를 되돌립니다."""
import unittest
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
spec=spec_from_file_location('training',Path(__file__).with_name('test-mygrowth-training.py'))
m=module_from_spec(spec);spec.loader.exec_module(m)
T=f"(SELECT id FROM public.mygrowth_trainings WHERE request_id='{m.KEY}')"
def call(minutes='31',date="'2026-11-18'",target=m.STAFF,trainer=m.HQ,feedback="'트레이너 결과'"):
 return f"public.mygrowth_record_visit_coaching_result('{m.KEY}','{m.BRANCH}','{trainer}','본사 방문 코칭 검사',{date},'방문 매장',{minutes},'현장 관찰',{feedback},'다음 행동',ARRAY['{target}'::uuid])"
class VisitCoaching(unittest.TestCase):
 def sql(self,q):return m.TrainingRules().sql(q)
 def invalid(self,c):return f"DO $$ BEGIN PERFORM {c}; RAISE EXCEPTION '차단 실패'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END $$;"
 def test_result_attendance_and_notes_atomic(self):
  r=self.sql(m.session(m.HQ)+f"SELECT {call()}; SELECT session_kind,actual_minutes,attendance_version FROM public.mygrowth_trainings WHERE id={T}; SELECT attendance_status FROM public.mygrowth_training_targets WHERE training_id={T}; SELECT feedback,hq_visit FROM public.mygrowth_field_coaching WHERE training_id={T}; SELECT count(*) FROM public.mygrowth_training_attendance_audit WHERE training_id={T};")
  self.assertEqual(r[1:],['field_coaching|31|1','attended','트레이너 결과|t','1'])
 def test_required_actual_time(self):self.assertEqual(self.sql(m.session(m.HQ)+self.invalid(call('NULL'))+f"SELECT count(*) FROM public.mygrowth_trainings WHERE request_id='{m.KEY}';"),['0'])
 def test_future_date_denied(self):self.sql(m.session(m.HQ)+self.invalid(call(date="(now() AT TIME ZONE 'Asia/Seoul')::date+1")))
 def test_feedback_required(self):self.sql(m.session(m.HQ)+self.invalid(call(feedback="' '")))
 def test_retry_idempotent(self):self.assertEqual(self.sql(m.session(m.HQ)+f"SELECT {call()}={call()}; SELECT count(*) FROM public.mygrowth_training_attendance_audit WHERE training_id={T};"),['t','1'])
 def test_conflicting_retry_denied(self):self.sql(m.session(m.HQ)+f"SELECT {call()};"+self.invalid(call('32')))
 def test_manager_and_employee_cannot_register(self):
  for uid in [m.A,m.B,m.STAFF]:self.sql(m.session(uid)+m.TrainingRules().denied(call()))
 def test_manager_cannot_be_selected_as_trainer(self):self.sql(m.session(m.HQ)+m.TrainingRules().denied(call(trainer=m.A)))
 def test_cross_branch_attendee_denied(self):self.sql(m.session(m.HQ)+m.TrainingRules().denied(call(target=m.B)))
 def test_other_company_attendee_denied(self):self.sql(f"INSERT INTO public.tenants(id,name) VALUES('eeeeeeee-0000-4000-8000-000000000099','다른 회사'); UPDATE public.profiles SET tenant_id='eeeeeeee-0000-4000-8000-000000000099' WHERE user_id='{m.STAFF}';"+m.session(m.HQ)+m.TrainingRules().denied(call()))
 def test_revoked_reviewer_denied(self):self.sql(f"DELETE FROM public.mygrowth_reviewers WHERE user_id='{m.HQ}';"+m.session(m.HQ)+m.TrainingRules().denied(call()))
 def test_revoked_trainer_without_admin_denied(self):self.sql(f"DELETE FROM public.user_roles WHERE user_id='{m.HQ}' AND role IN ('admin','super_admin'); UPDATE public.mygrowth_education_team SET active=false WHERE user_id='{m.HQ}';"+m.session(m.HQ)+m.TrainingRules().denied(call()))
 def test_hq_role_without_lms_admin_can_register(self):self.assertEqual(self.sql(f"DELETE FROM public.user_roles WHERE user_id='{m.HQ}' AND role IN ('admin','super_admin');"+m.session(m.HQ)+f"SELECT {call()} IS NOT NULL;"),['t'])
 def test_admin_delegation_preserves_trainer(self):
  r=self.sql(f"INSERT INTO public.user_roles(user_id,role) VALUES('{m.STAFF}','admin') ON CONFLICT DO NOTHING;"+m.session(m.STAFF)+f"SELECT {call()}; SELECT trainer_id,created_by FROM public.mygrowth_trainings WHERE id={T};")
  self.assertEqual(r[-1],m.HQ+'|'+m.STAFF)
 def test_employee_read_and_post_coaching_plan(self):
  r=self.sql(m.session(m.HQ)+f"SELECT {call()}; RESET ROLE; SELECT set_config('visit.id',{T}::text,true) IS NOT NULL;"+m.session(m.STAFF)+"SELECT r->>'record_type',r->>'actual_minutes',r->>'feedback' FROM jsonb_array_elements(public.mygrowth_employee_feed()) r WHERE r->>'training_id'=current_setting('visit.id'); SELECT public.mygrowth_save_action_plan(current_setting('visit.id')::uuid,'코칭 후 실천','ko') IS NOT NULL;")
  self.assertEqual(r[-2:],['field_coaching|31|트레이너 결과','t'])
 def test_not_in_education_or_manager_list(self):
  r=self.sql(m.session(m.HQ)+f"SELECT {call()}; SELECT count(*) FROM public.mygrowth_training_list() WHERE id={T}; SELECT count(*) FROM public.mygrowth_manager_coaching_list() WHERE id={T}; SELECT count(*) FROM public.mygrowth_field_coaching_list() WHERE id={T};")
  self.assertEqual(r[-3:],['0','0','1'])
 def test_audit_failure_rolls_back_everything(self):
  trigger="CREATE FUNCTION pg_temp.fail_visit_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION '검사 실패' USING ERRCODE='23514'; END $$; CREATE TRIGGER fail_visit_audit BEFORE INSERT ON public.mygrowth_training_attendance_audit FOR EACH ROW EXECUTE FUNCTION pg_temp.fail_visit_audit();"
  r=self.sql(trigger+m.session(m.HQ)+f"DO $$ BEGIN PERFORM {call()}; RAISE EXCEPTION '부분 저장'; EXCEPTION WHEN check_violation THEN NULL; END $$; RESET ROLE; SELECT count(*) FROM public.mygrowth_trainings WHERE request_id='{m.KEY}';")
  self.assertEqual(r,['0'])
 def test_lms_progress_unchanged(self):
  q="SELECT md5(coalesce(jsonb_agg(to_jsonb(e) ORDER BY id)::text,'')) FROM public.enrollments e;"
  r=self.sql(q+m.session(m.HQ)+f"SELECT {call()}; RESET ROLE;"+q)
  self.assertEqual(r[0],r[-1])
 def test_manager_cannot_edit_hq_attendance(self):
  self.sql(m.session(m.HQ)+f"SELECT {call()}; RESET ROLE; SELECT set_config('visit.id',{T}::text,true) IS NOT NULL;"+m.session(m.A)+m.TrainingRules().denied("public.mygrowth_attendance_save(current_setting('visit.id')::uuid,ARRAY[]::uuid[],1)"))
 def test_corrected_attendance_removes_employee_projection(self):
  r=self.sql(m.session(m.HQ)+f"SELECT {call()}; SELECT public.mygrowth_attendance_save({T},ARRAY[]::uuid[],1); RESET ROLE; SELECT set_config('visit.id',{T}::text,true) IS NOT NULL;"+m.session(m.STAFF)+"SELECT count(*) FROM jsonb_array_elements(public.mygrowth_employee_feed()) r WHERE r->>'training_id'=current_setting('visit.id');")
  self.assertEqual(r[-1],'0')
if __name__=='__main__':unittest.main()
