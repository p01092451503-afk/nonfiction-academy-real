CREATE OR REPLACE FUNCTION public.mygrowth_manager_registration_directory()
RETURNS TABLE(user_id uuid,full_name text,branch_id uuid,branch_name text,assignment_id uuid,assigned_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT s.user_id,coalesce(p.full_name,'이름 미등록'),s.branch_id,d.name,a.id,a.assigned_at
 FROM public.mygrowth_staff_registry s JOIN public.profiles p ON p.user_id=s.user_id
 JOIN public.departments d ON d.id=s.branch_id JOIN public.tenants t ON t.id=s.tenant_id
 LEFT JOIN public.mygrowth_assignments a ON a.user_id=s.user_id AND a.role='store_manager' AND a.active AND a.tenant_id=s.tenant_id AND a.branch_id=s.branch_id
 WHERE public.mygrowth_can_appoint() AND s.tenant_id=public.mygrowth_edu_tenant() AND s.active
 AND p.tenant_id=s.tenant_id AND p.department_id=s.branch_id AND d.is_active AND d.country='KR' AND t.is_active
 ORDER BY d.name,p.full_name,s.user_id
$$;
CREATE OR REPLACE FUNCTION public.mygrowth_save_store_manager(_user_id uuid,_branch_id uuid,_expected_branch_id uuid,_expected_assigned_at timestamptz)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.mygrowth_staff_registry%ROWTYPE; p public.profiles%ROWTYPE; a public.mygrowth_assignments%ROWTYPE; tenant uuid;
BEGIN
 IF NOT public.mygrowth_can_appoint() THEN RAISE EXCEPTION '매장 책임자 관리 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 tenant:=public.mygrowth_edu_tenant();
 SELECT * INTO s FROM public.mygrowth_staff_registry WHERE user_id=_user_id FOR UPDATE;
 IF NOT FOUND OR NOT s.active OR s.tenant_id IS DISTINCT FROM tenant THEN RAISE EXCEPTION '소속 회사의 재직 직원만 등록할 수 있습니다.' USING ERRCODE='42501'; END IF;
 SELECT * INTO p FROM public.profiles WHERE user_id=_user_id FOR UPDATE;
 IF NOT FOUND OR p.tenant_id IS DISTINCT FROM tenant OR p.department_id IS DISTINCT FROM s.branch_id THEN RAISE EXCEPTION '직원의 현재 소속을 확인해 주십시오.' USING ERRCODE='42501'; END IF;
 SELECT * INTO a FROM public.mygrowth_assignments WHERE user_id=_user_id AND role='store_manager' AND active FOR UPDATE;
 IF s.branch_id IS DISTINCT FROM _expected_branch_id OR (CASE WHEN a.id IS NOT NULL THEN a.assigned_at ELSE NULL END) IS DISTINCT FROM _expected_assigned_at THEN RAISE EXCEPTION '다른 담당자가 변경했습니다. 목록을 다시 확인해 주십시오.' USING ERRCODE='40001'; END IF;
 PERFORM 1 FROM public.departments d JOIN public.mygrowth_staff_registry x ON x.branch_id=d.id JOIN public.profiles xp ON xp.user_id=x.user_id JOIN public.tenants t ON t.id=x.tenant_id WHERE d.id=_branch_id AND d.is_active AND d.country='KR' AND x.tenant_id=tenant AND x.active AND xp.tenant_id=tenant AND xp.department_id=d.id AND t.is_active FOR SHARE OF d,t;
 IF NOT FOUND THEN RAISE EXCEPTION '소속 회사의 사용 중인 국내 매장만 선택할 수 있습니다.' USING ERRCODE='42501'; END IF;
 IF a.id IS NOT NULL AND a.branch_id=_branch_id AND s.is_senior THEN RETURN a.id; END IF;
 IF a.id IS NOT NULL THEN
   UPDATE public.mygrowth_assignments SET active=false,revoked_by=auth.uid(),revoked_at=now() WHERE id=a.id;
   INSERT INTO public.mygrowth_assignment_audit(assignment_id,actor_id,user_id,tenant_id,branch_id,role,action) VALUES(a.id,auth.uid(),a.user_id,a.tenant_id,a.branch_id,a.role,'revoke');
 END IF;
 UPDATE public.profiles SET department_id=_branch_id WHERE user_id=_user_id;
 UPDATE public.mygrowth_staff_registry SET branch_id=_branch_id,is_senior=true WHERE user_id=_user_id;
 RETURN public.mygrowth_set_assignment(_user_id,'store_manager',true);
END $$;
CREATE OR REPLACE FUNCTION public.mygrowth_manager_registration_history()
RETURNS TABLE(user_id uuid,full_name text,branch_name text,action text,occurred_at timestamptz,actor_name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT a.user_id,coalesce(p.full_name,'이름 미등록'),d.name,a.action,a.occurred_at,coalesce(actor.full_name,'이름 미등록')
 FROM public.mygrowth_assignment_audit a JOIN public.departments d ON d.id=a.branch_id
 LEFT JOIN public.profiles p ON p.user_id=a.user_id LEFT JOIN public.profiles actor ON actor.user_id=a.actor_id
 WHERE public.mygrowth_can_appoint() AND a.tenant_id=public.mygrowth_edu_tenant() AND a.role='store_manager'
 ORDER BY a.occurred_at DESC,a.id DESC LIMIT 100
$$;
REVOKE ALL ON FUNCTION public.mygrowth_manager_registration_directory(),public.mygrowth_save_store_manager(uuid,uuid,uuid,timestamptz),public.mygrowth_manager_registration_history() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_manager_registration_directory(),public.mygrowth_save_store_manager(uuid,uuid,uuid,timestamptz),public.mygrowth_manager_registration_history() TO authenticated,service_role;