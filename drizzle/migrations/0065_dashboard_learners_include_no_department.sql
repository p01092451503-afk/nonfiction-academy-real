DO $mig$
DECLARE
  d1 text := pg_get_functiondef('public.dashboard_filtered_user_ids(jsonb,uuid)'::regprocedure);
  d2 text := pg_get_functiondef('public.dashboard_learner_details(jsonb,uuid,text,integer)'::regprocedure);
  n1 text;
  n2 text;
BEGIN
  n1 := regexp_replace(d1,
    'JOIN public\.departments d ON d\.id = p\.department_id\s+JOIN scope_depts sd ON sd\.dept_id = d\.id\s+WHERE ',
    E'LEFT JOIN public.departments d ON d.id = p.department_id\n  LEFT JOIN scope_depts sd ON sd.dept_id = d.id\n  WHERE (sd.dept_id IS NOT NULL OR (p.department_id IS NULL AND p_leader_id IS NULL))\n    AND ');
  n2 := regexp_replace(d2,
    'JOIN public\.departments d ON d\.id = p\.department_id\s+JOIN users u',
    E'LEFT JOIN public.departments d ON d.id = p.department_id\n    JOIN users u');
  IF n1 = d1 OR n2 = d2 THEN
    RAISE EXCEPTION 'dashboard learner functions did not match the expected definition';
  END IF;
  EXECUTE n1;
  EXECUTE n2;
END
$mig$;