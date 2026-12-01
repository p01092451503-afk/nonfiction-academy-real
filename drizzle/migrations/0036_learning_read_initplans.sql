ALTER POLICY "Anyone can view published courses" ON public.courses
USING (((status = 'published'::text) OR (instructor_id = (SELECT auth.uid())) OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::app_role))));

ALTER POLICY "Enrolled users can view contents" ON public.course_contents
USING (((EXISTS (SELECT 1 FROM enrollments WHERE ((enrollments.user_id = (SELECT auth.uid())) AND (enrollments.course_id = course_contents.course_id)))) OR (EXISTS (SELECT 1 FROM courses WHERE ((courses.id = course_contents.course_id) AND (courses.instructor_id = (SELECT auth.uid()))))) OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::app_role)) OR (is_preview = true)));

ALTER POLICY "Users own, admins all, teachers scoped view enrollments" ON public.enrollments
USING ((((SELECT auth.uid()) = user_id) OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::app_role)) OR (SELECT public.has_role((SELECT auth.uid()), 'super_admin'::app_role)) OR ((SELECT public.has_role((SELECT auth.uid()), 'teacher'::app_role)) AND is_user_in_leader_scope((SELECT auth.uid()), user_id))));