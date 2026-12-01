CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON public.notifications (user_id, created_at DESC);

ALTER POLICY "Users can view own notifications" ON public.notifications
  USING ((select auth.uid()) = user_id);
ALTER POLICY "Users can update own notifications" ON public.notifications
  USING ((select auth.uid()) = user_id);

ALTER POLICY "Admins can view all traffic logs" ON public.traffic_logs
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
ALTER POLICY "Super admins can view all traffic" ON public.traffic_logs
  USING ((select public.has_role((select auth.uid()), 'super_admin'::public.app_role)));
ALTER POLICY "Authenticated users can insert traffic logs" ON public.traffic_logs
  WITH CHECK ((select auth.uid()) = user_id);