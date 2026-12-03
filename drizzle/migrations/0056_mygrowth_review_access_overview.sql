CREATE FUNCTION public.mygrowth_review_access_overview() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE tenant uuid;
BEGIN
 IF NOT public.is_mygrowth_reviewer() OR NOT public.mygrowth_can_appoint() THEN RAISE EXCEPTION '검수 계정 현황 조회 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 tenant := public.mygrowth_edu_tenant();
 IF tenant IS NULL THEN RAISE EXCEPTION '검수 계정 현황 조회 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 RETURN (
  WITH acc AS (
   SELECT coalesce(p.full_name,'이름 미등록') AS full_name, u.email::text AS email, d.name AS branch_name, r.created_at AS registered_at,
    EXISTS(SELECT 1 FROM public.mygrowth_staff_registry s JOIN public.departments sd ON sd.id=s.branch_id WHERE s.user_id=p.user_id AND s.active AND s.tenant_id=p.tenant_id AND s.branch_id=p.department_id AND sd.is_active AND sd.country='KR') AS employee,
    EXISTS(SELECT 1 FROM public.mygrowth_assignments a JOIN public.mygrowth_staff_registry s ON s.user_id=a.user_id AND s.branch_id=a.branch_id AND s.tenant_id=a.tenant_id AND s.active WHERE a.user_id=p.user_id AND a.active AND a.role='store_manager' AND a.tenant_id=p.tenant_id AND a.branch_id=p.department_id) AS manager,
    EXISTS(SELECT 1 FROM public.mygrowth_education_team e WHERE e.user_id=p.user_id AND e.tenant_id=p.tenant_id AND e.active AND e.country='KR') AS trainer,
    (public.has_role(p.user_id,'admin') OR public.has_role(p.user_id,'super_admin')) AS admin_role,
    coalesce(d.is_active AND d.country='KR',false) AS kr_branch
   FROM public.mygrowth_reviewers r JOIN public.profiles p ON p.user_id=r.user_id JOIN auth.users u ON u.id=r.user_id LEFT JOIN public.departments d ON d.id=p.department_id
   WHERE p.tenant_id=tenant)
  SELECT jsonb_build_object(
   'company_members',(SELECT count(*) FROM public.profiles p WHERE p.tenant_id=tenant),
   'accounts',coalesce((SELECT jsonb_agg(jsonb_build_object('full_name',full_name,'email',email,'branch_name',branch_name,'registered_at',registered_at,
     'employee',employee,'manager',manager,'trainer',trainer,'administrator',admin_role AND (kr_branch OR trainer),
     'open',employee OR trainer OR (admin_role AND kr_branch)) ORDER BY trainer DESC, manager DESC, full_name, email) FROM acc),'[]'::jsonb)));
END $$;
REVOKE ALL ON FUNCTION public.mygrowth_review_access_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_review_access_overview() TO authenticated, service_role;