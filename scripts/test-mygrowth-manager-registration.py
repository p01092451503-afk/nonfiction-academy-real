"""매장 책임자 등록·이동 규칙을 초안에서 검사하고 모든 변경을 되돌립니다."""
import unittest
from pathlib import Path
from importlib.util import spec_from_file_location, module_from_spec
spec = spec_from_file_location('assignments', Path(__file__).with_name('test-mygrowth-assignments.py'))
m = module_from_spec(spec)
spec.loader.exec_module(m)

class ManagerRegistration(unittest.TestCase):
    def sql(self, body):
        return m.AssignmentRules().run_sql(body)

    def save(self, user, branch, expected=None):
        expected = expected or m.BRANCH
        return f"SELECT public.mygrowth_save_store_manager('{user}','{branch}','{expected}',(SELECT assigned_at FROM public.mygrowth_manager_registration_directory() WHERE user_id='{user}'));"

    def test_register_regular_employee(self):
        r = self.sql(m.session(m.HQ) + self.save(m.REGULAR, m.BRANCH) + m.session(m.REGULAR) + f"SELECT public.mygrowth_has_branch_role('{m.BRANCH}','store_manager');")
        self.assertEqual(r[-1], 't')

    def test_transfer_replaces_branch_authority(self):
        r = self.sql(m.session(m.HQ) + self.save(m.SENIOR, m.OTHER) + m.session(m.SENIOR) + f"SELECT public.mygrowth_has_branch_role('{m.BRANCH}','store_manager'),public.mygrowth_has_branch_role('{m.OTHER}','store_manager');")
        self.assertEqual(r[-1], 'f|t')

    def test_profile_and_registry_move_together(self):
        r = self.sql(m.session(m.HQ) + self.save(m.SENIOR, m.OTHER) + "RESET ROLE;" + f"SELECT p.department_id=s.branch_id,p.department_id='{m.OTHER}' FROM public.profiles p JOIN public.mygrowth_staff_registry s USING(user_id) WHERE p.user_id='{m.SENIOR}';")
        self.assertEqual(r[-1], 't|t')

    def test_original_record_unchanged(self):
        r = self.sql("CREATE TEMP TABLE originals AS SELECT md5(coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.id)::text,'')) fingerprint FROM public.mygrowth_trainings t;" + m.session(m.HQ) + self.save(m.SENIOR, m.OTHER) + "RESET ROLE; SELECT o.fingerprint=md5(coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.id)::text,'')) FROM originals o CROSS JOIN public.mygrowth_trainings t GROUP BY o.fingerprint;")
        self.assertEqual(r[-1], 't')

    def test_old_branch_revocation_and_new_assignment_audited(self):
        r = self.sql("CREATE TEMP TABLE baseline AS SELECT id FROM public.mygrowth_assignment_audit;" + m.session(m.HQ) + self.save(m.SENIOR, m.OTHER) + "RESET ROLE;" + f"SELECT string_agg(action||':'||branch_id::text,',' ORDER BY action) FROM public.mygrowth_assignment_audit WHERE user_id='{m.SENIOR}' AND id NOT IN (SELECT id FROM baseline);")
        self.assertEqual(r[-1], f'assign:{m.OTHER},revoke:{m.BRANCH}')

    def test_regular_employee_cannot_manage(self):
        self.sql(m.session(m.REGULAR) + f"DO $$ BEGIN PERFORM public.mygrowth_save_store_manager('{m.SENIOR}','{m.OTHER}','{m.BRANCH}',NULL); RAISE EXCEPTION '차단 실패'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;")

    def test_other_company_branch_denied(self):
        self.sql(f"INSERT INTO public.tenants(id,name) VALUES('eeeeeeee-0000-4000-8000-000000000099','타사'); UPDATE public.mygrowth_staff_registry SET tenant_id='eeeeeeee-0000-4000-8000-000000000099' WHERE branch_id='{m.OTHER}';" + m.session(m.HQ) + f"DO $$ BEGIN PERFORM public.mygrowth_save_store_manager('{m.REGULAR}','{m.OTHER}','{m.BRANCH}',NULL); RAISE EXCEPTION '차단 실패'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;")

    def test_stale_branch_denied(self):
        self.sql(m.session(m.HQ) + f"DO $$ BEGIN PERFORM public.mygrowth_save_store_manager('{m.REGULAR}','{m.BRANCH}','{m.OTHER}',NULL); RAISE EXCEPTION '차단 실패'; EXCEPTION WHEN serialization_failure THEN NULL; END $$;")

    def test_overseas_branch_denied(self):
        self.sql(f"UPDATE public.departments SET country='JP' WHERE id='{m.OTHER}';" + m.session(m.HQ) + f"DO $$ BEGIN PERFORM public.mygrowth_save_store_manager('{m.REGULAR}','{m.OTHER}','{m.BRANCH}',NULL); RAISE EXCEPTION '차단 실패'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;")

    def test_reviewer_not_auto_granted(self):
        r = self.sql(f"DELETE FROM public.mygrowth_reviewers WHERE user_id='{m.REGULAR}';" + m.session(m.HQ) + self.save(m.REGULAR,m.BRANCH) + m.session(m.REGULAR) + f"SELECT public.is_mygrowth_reviewer(),public.mygrowth_has_branch_role('{m.BRANCH}','store_manager');")
        self.assertEqual(r[-1], 'f|f')

    def test_revoke_removes_manager_authority(self):
        r = self.sql(m.session(m.HQ) + self.save(m.REGULAR,m.BRANCH) + f"SELECT public.mygrowth_set_assignment('{m.REGULAR}','store_manager',false);" + m.session(m.REGULAR) + f"SELECT public.mygrowth_has_branch_role('{m.BRANCH}','store_manager');")
        self.assertEqual(r[-1], 'f')

if __name__ == '__main__':
    unittest.main()
