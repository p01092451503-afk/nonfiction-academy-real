"""교육별 강의 연결과 기존 학습 기록 보존을 초안에서 검사하고 되돌립니다."""
import unittest
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
spec=spec_from_file_location('training',Path(__file__).with_name('test-mygrowth-training.py'))
m=module_from_spec(spec);spec.loader.exec_module(m)
COURSE='c0000000-0000-4000-8000-000000000001'
T=f"(SELECT id FROM public.mygrowth_trainings WHERE request_id='{m.KEY}')"
def link(ids=None,version=0):
 ids=[COURSE] if ids is None else ids
 arr='ARRAY['+','.join(f"'{x}'::uuid" for x in ids)+']::uuid[]'
 return f"public.mygrowth_save_related_courses({T},{arr},{version})"
class RelatedCourses(unittest.TestCase):
 def sql(self,q):return m.TrainingRules().sql(q)
 def setup(self):return m.session(m.HQ)+f"SELECT {m.create()};"
 def test_hq_link_readback(self):
  r=self.sql(self.setup()+f"SELECT {link()}; SELECT public.mygrowth_related_courses_detail({T})->'courses'->0->>'course_id';")
  self.assertEqual(r[-2:],['1',COURSE])
 def test_employee_reads_and_opens_approved_course(self):
  r=self.sql(self.setup()+f"SELECT {link()}; RESET ROLE; SELECT set_config('related.id',{T}::text,true) IS NOT NULL;"+m.session(m.STAFF)+"SELECT public.mygrowth_related_courses_detail(current_setting('related.id')::uuid)->'courses'->0->>'can_open';")
  self.assertEqual(r[-1],'true')
 def test_employee_without_course_enrollment_cannot_open(self):
  r=self.sql(self.setup()+f"SELECT {link()}; RESET ROLE; DELETE FROM public.enrollments WHERE user_id='{m.STAFF}' AND course_id='{COURSE}'; SELECT set_config('related.id',{T}::text,true) IS NOT NULL;"+m.session(m.STAFF)+"SELECT public.mygrowth_related_courses_detail(current_setting('related.id')::uuid)->'courses'->0->>'can_open';")
  self.assertEqual(r[-1],'false')
 def test_nonattendee_denied(self):self.sql(self.setup()+f"RESET ROLE; SELECT set_config('related.id',{T}::text,true) IS NOT NULL;"+m.session(m.B)+m.TrainingRules().denied("public.mygrowth_related_courses_detail(current_setting('related.id')::uuid)"))
 def test_manager_cannot_link(self):self.sql(self.setup()+f"RESET ROLE; SELECT set_config('related.id',{T}::text,true) IS NOT NULL;"+m.session(m.A)+m.TrainingRules().denied("public.mygrowth_save_related_courses(current_setting('related.id')::uuid,ARRAY[]::uuid[],0)"))
 def test_employee_cannot_write(self):self.sql(self.setup()+f"RESET ROLE; SELECT set_config('related.id',{T}::text,true) IS NOT NULL;"+m.session(m.STAFF)+m.TrainingRules().denied("public.mygrowth_save_related_courses(current_setting('related.id')::uuid,ARRAY[]::uuid[],0)"))
 def test_unlink(self):
  r=self.sql(self.setup()+f"SELECT {link()}; SELECT {link([],1)}; SELECT jsonb_array_length(public.mygrowth_related_courses_detail({T})->'courses');")
  self.assertEqual(r[-2:],['2','0'])
 def test_duplicate_choices_one_link(self):
  r=self.sql(self.setup()+f"SELECT {link([COURSE,COURSE])}; SELECT jsonb_array_length(public.mygrowth_related_courses_detail({T})->'courses');")
  self.assertEqual(r[-1],'1')
 def test_version_conflict_denied(self):self.sql(self.setup()+f"SELECT {link()}; DO $$ BEGIN PERFORM {link([],0)}; RAISE EXCEPTION '차단 실패'; EXCEPTION WHEN serialization_failure THEN NULL; END $$;")
 def test_draft_course_denied(self):self.sql(f"UPDATE public.courses SET status='draft' WHERE id='{COURSE}';"+self.setup()+m.TrainingRules().denied(link()))
 def test_other_company_course_denied(self):
  other='eeeeeeee-0000-4000-8000-000000000088'
  self.sql(f"INSERT INTO public.courses(id,title,status,instructor_id) VALUES('{other}','다른 회사 강의','published',NULL);"+self.setup()+m.TrainingRules().denied(link([other])))
 def test_revoked_reviewer_denied(self):self.sql(self.setup()+f"RESET ROLE; DELETE FROM public.mygrowth_reviewers WHERE user_id='{m.HQ}';"+m.session(m.HQ)+m.TrainingRules().denied(link()))
 def test_original_enrollments_and_attendance_unchanged(self):
  q="SELECT md5(coalesce(jsonb_agg(to_jsonb(e) ORDER BY e.id)::text,'')) FROM public.enrollments e;"
  r=self.sql(self.setup()+q+f"SELECT {link()}; SELECT attendance_version FROM public.mygrowth_trainings WHERE id={T};"+q)
  self.assertEqual(r[-4],r[-1]);self.assertEqual(r[-2],'1')
 def test_client_direct_writes_denied(self):self.sql(self.setup()+f"DO $$ BEGIN INSERT INTO public.mygrowth_related_courses(training_id,course_id,linked_by) VALUES({T},'{COURSE}',auth.uid()); RAISE EXCEPTION '차단 실패'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;")
 def test_coaching_cannot_link(self):
  self.sql(m.session(m.HQ)+m.TrainingRules().denied("public.mygrowth_save_related_courses('f1000000-0000-4000-8000-000000000002',ARRAY[]::uuid[],0)"))
if __name__=='__main__':unittest.main()
