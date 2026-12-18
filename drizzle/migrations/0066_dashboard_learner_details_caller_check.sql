DO $mig$
DECLARE
  d text := pg_get_functiondef('public.dashboard_learner_details(jsonb,uuid,text,integer)'::regprocedure);
  n text;
BEGIN
  n := regexp_replace(d,
    'SELECT \* FROM combined\s+ORDER BY',
    E'SELECT * FROM combined\n    WHERE public.has_role(auth.uid(), ''admin''::public.app_role)\n       OR public.has_role(auth.uid(), ''super_admin''::public.app_role)\n       OR (p_leader_id IS NOT NULL AND p_leader_id = auth.uid())\n    ORDER BY');
  IF n = d THEN
    RAISE EXCEPTION 'dashboard_learner_details did not match the expected definition';
  END IF;
  EXECUTE n;
END
$mig$;
REVOKE ALL ON FUNCTION public.dashboard_learner_details(jsonb, uuid, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dashboard_learner_details(jsonb, uuid, text, integer) TO authenticated, service_role;