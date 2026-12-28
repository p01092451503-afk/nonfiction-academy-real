CREATE FUNCTION public.mygrowth_check_manager_title() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  -- 화면에서 오는 저장(로그인 호출)만 검사합니다. 예시 자료 적재는 로그인 정보가 없습니다.
  IF auth.uid() IS NOT NULL AND NEW.session_kind = 'manager_coaching'
     AND (TG_OP = 'INSERT' OR NEW.title IS DISTINCT FROM OLD.title)
     AND NEW.title NOT IN ('세일즈 및 고객응대','직급별 역량 및 팀워크','오퍼레이션') THEN
    RAISE EXCEPTION '코칭명은 정해진 3가지 중에서 선택해 주십시오.' USING ERRCODE='22023';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.mygrowth_check_manager_title() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER mygrowth_manager_title_check BEFORE INSERT OR UPDATE OF title ON public.mygrowth_trainings
  FOR EACH ROW EXECUTE FUNCTION public.mygrowth_check_manager_title();