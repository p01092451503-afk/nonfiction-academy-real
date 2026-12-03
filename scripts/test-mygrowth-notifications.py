"""회의 결정에 따라 마이그로스 알림을 보내지 않는지 검사합니다."""
import unittest
from pathlib import Path
from importlib.util import spec_from_file_location, module_from_spec
spec=spec_from_file_location('training',Path(__file__).with_name('test-mygrowth-training.py'))
m=module_from_spec(spec);spec.loader.exec_module(m)
T=f"(SELECT id FROM public.mygrowth_trainings WHERE request_id='{m.KEY}')"
class NotificationRules(unittest.TestCase):
 def sql(self,b):return m.TrainingRules().sql(b)
 def test_result_registration_sends_no_notifications(self):
  r=self.sql(m.session(m.HQ)+f"SELECT {m.create()}; RESET ROLE; SELECT count(*) FROM public.notifications WHERE mygrowth_training_id={T};")
  self.assertEqual(r[-1],'0')
 def test_plan_save_sends_no_manager_notifications(self):
  r=self.sql(m.session(m.HQ)+f"SELECT {m.create()}; RESET ROLE; SELECT set_config('n.training',{T}::text,true);"+m.session(m.STAFF)+"SELECT public.mygrowth_save_action_plan(current_setting('n.training')::uuid,'현장 실천','ko'); RESET ROLE; SELECT count(*) FROM public.notifications WHERE mygrowth_training_id=current_setting('n.training')::uuid;")
  self.assertEqual(r[-1],'0')
 def test_old_growth_notifications_hidden(self):
  r=self.sql(m.session(m.STAFF)+"SELECT count(*) FROM public.notifications WHERE mygrowth_training_id IS NOT NULL;")
  self.assertEqual(r,['0'])
 def test_lms_notification_visible(self):
  r=self.sql(f"INSERT INTO public.notifications(user_id,type,title,message) VALUES('{m.STAFF}','info','이러닝 검사 알림','기존 이러닝');"+m.session(m.STAFF)+"SELECT count(*) FROM public.notifications WHERE title='이러닝 검사 알림';")
  self.assertEqual(r,['1'])
if __name__=='__main__':unittest.main()
