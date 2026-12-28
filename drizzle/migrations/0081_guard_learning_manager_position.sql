CREATE FUNCTION public.guard_learning_manager_position() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- auth.uid() 가 없는 호출은 서버 작업(계정 일괄 등록 등)입니다.
  IF auth.uid() IS NOT NULL
     AND public.is_learning_manager_position(OLD.position) IS DISTINCT FROM public.is_learning_manager_position(NEW.position)
     AND NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')) THEN
    RAISE EXCEPTION '「러닝 매니저」 직책은 관리자만 지정하거나 해제할 수 있습니다.' USING ERRCODE='42501';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.guard_learning_manager_position() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_learning_manager_position BEFORE UPDATE OF position ON public.profiles
  FOR EACH ROW WHEN (OLD.position IS DISTINCT FROM NEW.position) EXECUTE FUNCTION public.guard_learning_manager_position();