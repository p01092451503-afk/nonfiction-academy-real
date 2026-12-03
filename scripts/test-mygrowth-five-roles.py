"""다섯 역할과 지정 관리자 소속 권한을 검사하고 변경 자료를 되돌립니다."""
import unittest
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
spec=spec_from_file_location('training',Path(__file__).with_name('test-mygrowth-training.py'));m=module_from_spec(spec);spec.loader.exec_module(m)
class FiveRoles(unittest.TestCase):
 def sql(self,s):return m.TrainingRules().sql(s)
 def admin(self):return f"INSERT INTO public.user_roles(user_id,role) VALUES('{m.STAFF}','admin') ON CONFLICT DO NOTHING;"
 def test_employee_has_no_admin(self):self.assertEqual(self.sql(m.session(m.STAFF)+"SELECT public.mygrowth_screen_capabilities()->>'administrator';"),['false'])
 def test_learning_leader_not_trainer(self):
  self.assertEqual(self.sql(f"INSERT INTO public.user_roles(user_id,role) VALUES('{m.STAFF}','teacher') ON CONFLICT DO NOTHING;"+m.session(m.STAFF)+"SELECT public.mygrowth_screen_capabilities()->>'learning_leader',public.mygrowth_screen_capabilities()->>'trainer';"),['true|false'])
 def test_designated_admin_manages_coaching(self):
  self.assertEqual(self.sql(self.admin()+m.session(m.STAFF)+"SELECT public.mygrowth_screen_capabilities()->>'administrator'; SELECT public.mygrowth_session_scope('f1000000-0000-4000-8000-000000000002');"),['true','t'])
 def test_undesignated_admin_denied(self):
  self.assertEqual(self.sql(self.admin()+f"DELETE FROM public.mygrowth_reviewers WHERE user_id='{m.STAFF}';"+m.session(m.STAFF)+"SELECT public.is_mygrowth_reviewer(),public.mygrowth_admin_tenant() IS NULL;"),['f|t'])
 def test_admin_without_staff_registry(self):
  self.assertEqual(self.sql(self.admin()+f"UPDATE public.mygrowth_staff_registry SET active=false WHERE user_id='{m.STAFF}';"+m.session(m.STAFF)+"SELECT public.is_mygrowth_reviewer(),public.mygrowth_admin_tenant() IS NOT NULL;"),['t|t'])
 def test_admin_other_company_denied(self):
  self.assertEqual(self.sql(self.admin()+f"INSERT INTO public.tenants(id,name) VALUES('eeeeeeee-0000-4000-8000-000000000099','다른 회사'); UPDATE public.mygrowth_trainings SET tenant_id='eeeeeeee-0000-4000-8000-000000000099' WHERE id='f1000000-0000-4000-8000-000000000002';"+m.session(m.STAFF)+"SELECT public.mygrowth_session_scope('f1000000-0000-4000-8000-000000000002');"),['f'])
 def test_admin_coaching_creation_preserves_manager(self):
  call=f"public.mygrowth_create_manager_coaching('{m.KEY}','{m.BRANCH}','{m.A}','관리자 검수','2026-11-18','매장',23,23,'관찰','피드백','다음','ko',ARRAY['{m.A}'::uuid])"
  r=self.sql(self.admin()+m.session(m.STAFF)+f"SELECT {call}; SELECT trainer_id,actual_minutes FROM public.mygrowth_trainings WHERE request_id='{m.KEY}';")
  self.assertEqual(r[-1],m.A+'|23')
if __name__=='__main__':unittest.main()
