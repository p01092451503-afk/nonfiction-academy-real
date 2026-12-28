CREATE TABLE public.learning_leader_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('grant','revoke')),
  actor_id uuid,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX learning_leader_audit_user_idx ON public.learning_leader_audit (user_id, occurred_at DESC);
REVOKE ALL ON public.learning_leader_audit FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.learning_leader_audit TO service_role;
ALTER TABLE public.learning_leader_audit ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.is_learning_manager_position(_position text) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT lower(replace(coalesce(_position,''),' ','')) IN ('러닝매니저','learningmanager')
$$;

CREATE FUNCTION public.is_learning_leader(_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=_user_id AND r.role='teacher')
    AND NOT EXISTS(SELECT 1 FROM public.user_roles a WHERE a.user_id=_user_id AND a.role IN ('admin','super_admin'))
    AND NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=_user_id AND public.is_learning_manager_position(p.position))
$$;
REVOKE EXECUTE ON FUNCTION public.is_learning_leader(uuid) FROM PUBLIC, anon, authenticated;

-- 어떤 경로로 권한이 바뀌어도 이력이 남습니다.
CREATE FUNCTION public.log_learning_leader_role() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP <> 'INSERT' AND OLD.role = 'teacher' AND (TG_OP = 'DELETE' OR NEW.role <> 'teacher' OR NEW.user_id <> OLD.user_id) THEN
    INSERT INTO public.learning_leader_audit(user_id, action, actor_id) VALUES (OLD.user_id, 'revoke', auth.uid());
  END IF;
  IF TG_OP <> 'DELETE' AND NEW.role = 'teacher' AND (TG_OP = 'INSERT' OR OLD.role <> 'teacher' OR NEW.user_id <> OLD.user_id) THEN
    INSERT INTO public.learning_leader_audit(user_id, action, actor_id) VALUES (NEW.user_id, 'grant', auth.uid());
  END IF;
  RETURN NULL;
END $$;
REVOKE EXECUTE ON FUNCTION public.log_learning_leader_role() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER learning_leader_role_history AFTER INSERT OR UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.log_learning_leader_role();

CREATE FUNCTION public.admin_set_learning_leader(_user_id uuid, _grant boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')) THEN
    RAISE EXCEPTION '관리자만 러닝리더를 지정할 수 있습니다.' USING ERRCODE='42501';
  END IF;
  IF _grant IS NULL OR _user_id IS NULL OR _user_id = auth.uid()
     OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE user_id=_user_id) THEN
    RAISE EXCEPTION '대상 직원을 확인해 주십시오.' USING ERRCODE='22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('learning_leader:'||_user_id::text, 0));
  IF _grant THEN
    IF EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role IN ('admin','super_admin')) THEN
      RAISE EXCEPTION '관리자 계정은 러닝리더로 지정하지 않습니다.' USING ERRCODE='22023';
    END IF;
    UPDATE public.profiles SET position='러닝리더' WHERE user_id=_user_id AND public.is_learning_manager_position(position);
    INSERT INTO public.user_roles(user_id, role) VALUES (_user_id, 'teacher') ON CONFLICT (user_id, role) DO NOTHING;
  ELSE
    DELETE FROM public.user_roles WHERE user_id=_user_id AND role='teacher';
    IF NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id) THEN
      INSERT INTO public.user_roles(user_id, role) VALUES (_user_id, 'student');
    END IF;
  END IF;
  RETURN public.is_learning_leader(_user_id);
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_set_learning_leader(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_learning_leader(uuid, boolean) TO authenticated, service_role;

CREATE FUNCTION public.admin_learning_leader_history(_user_id uuid)
RETURNS TABLE(action text, actor_name text, occurred_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')) THEN
    RAISE EXCEPTION '관리자만 볼 수 있습니다.' USING ERRCODE='42501';
  END IF;
  RETURN QUERY SELECT a.action, p.full_name, a.occurred_at FROM public.learning_leader_audit a
    LEFT JOIN public.profiles p ON p.user_id=a.actor_id WHERE a.user_id=_user_id ORDER BY a.occurred_at DESC LIMIT 50;
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_learning_leader_history(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_learning_leader_history(uuid) TO authenticated, service_role;

-- 화면 구성에 쓰는 러닝리더 여부를 새 기준(권한 + 매장 소속)으로 바꿉니다. 다른 값은 그대로입니다.
CREATE OR REPLACE FUNCTION public.mygrowth_screen_capabilities()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE hq boolean; manager boolean; administrator boolean; BEGIN IF NOT public.is_mygrowth_reviewer() THEN RAISE EXCEPTION '접근 권한이 없습니다.' USING ERRCODE='42501'; END IF; administrator:=public.mygrowth_admin_tenant() IS NOT NULL; hq:=EXISTS(SELECT 1 FROM public.mygrowth_education_team e JOIN public.profiles p ON p.user_id=e.user_id AND p.tenant_id=e.tenant_id JOIN public.tenants t ON t.id=e.tenant_id WHERE e.user_id=auth.uid() AND e.active AND e.country='KR' AND t.is_active); SELECT coalesce(bool_or(public.mygrowth_has_branch_role(s.branch_id,'store_manager')),false) INTO manager FROM public.mygrowth_staff_registry s WHERE s.user_id=auth.uid() AND s.active; RETURN jsonb_build_object('can_appoint',hq OR administrator,'trainer',hq,'manager',manager,'can_educate',hq OR administrator,'administrator',administrator,'learning_leader',public.is_learning_leader(auth.uid()) AND EXISTS(SELECT 1 FROM public.mygrowth_staff_registry s JOIN public.profiles p ON p.user_id=s.user_id AND p.tenant_id=s.tenant_id AND p.department_id=s.branch_id WHERE s.user_id=auth.uid() AND s.active),'employee',EXISTS(SELECT 1 FROM public.mygrowth_staff_registry WHERE user_id=auth.uid() AND active)); END $function$;