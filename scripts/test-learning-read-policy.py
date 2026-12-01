"""Ensure the read-policy optimization does not change access expressions."""
import re
import unittest
from pathlib import Path

BASELINE = {
    "courses": "((status = 'published'::text) OR (instructor_id = auth.uid()) OR has_role(auth.uid(), 'admin'::app_role))",
    "course_contents": "((EXISTS (SELECT 1 FROM enrollments WHERE ((enrollments.user_id = auth.uid()) AND (enrollments.course_id = course_contents.course_id)))) OR (EXISTS (SELECT 1 FROM courses WHERE ((courses.id = course_contents.course_id) AND (courses.instructor_id = auth.uid())))) OR has_role(auth.uid(), 'admin'::app_role) OR (is_preview = true))",
    "enrollments": "((auth.uid() = user_id) OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role) OR (has_role(auth.uid(), 'teacher'::app_role) AND is_user_in_leader_scope(auth.uid(), user_id)))",
}

def unwrap(expression):
    expression = expression.replace('(SELECT auth.uid())', 'auth.uid()')
    expression = re.sub(r"\(SELECT public\.has_role\((auth\.uid\(\), '[^']+'::app_role)\)\)", r'has_role(\1)', expression)
    return re.sub(r'\s+', '', expression)

class ReadPolicies(unittest.TestCase):
    def test_all_three_existing_access_rules_are_unchanged(self):
        migrations = Path('drizzle/migrations').glob('*learning_read_initplans.sql')
        sql = '\n'.join(p.read_text() for p in migrations)
        self.assertTrue(sql, 'The applied migration must exist')
        for table, original in BASELINE.items():
            with self.subTest(table=table):
                match = re.search(rf'ON public\.{table}\s+USING\s*\((.*?)\);', sql, re.S)
                self.assertIsNotNone(match)
                if match is None:
                    continue
                self.assertEqual(unwrap(match.group(1)), unwrap(original))
                self.assertIn('(SELECT auth.uid())', match.group(1))
                self.assertIn('(SELECT public.has_role', match.group(1))

if __name__ == '__main__':
    unittest.main()