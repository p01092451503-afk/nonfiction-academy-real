CREATE FUNCTION public.mygrowth_check_survey_anonymous() RETURNS trigger
 LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
BEGIN
 IF TG_OP='INSERT' AND NEW.anonymous IS DISTINCT FROM true THEN
   RAISE EXCEPTION '새 설문은 익명으로만 만들 수 있습니다.' USING ERRCODE='22023';
 ELSIF TG_OP='UPDATE' AND NEW.anonymous IS DISTINCT FROM OLD.anonymous THEN
   RAISE EXCEPTION '이미 만든 설문의 익명 설정은 바꿀 수 없습니다.' USING ERRCODE='22023';
 END IF;
 RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_check_survey_anonymous() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER mygrowth_surveys_anonymous BEFORE INSERT OR UPDATE OF anonymous ON public.mygrowth_surveys
 FOR EACH ROW EXECUTE FUNCTION public.mygrowth_check_survey_anonymous();

CREATE TABLE public.mygrowth_cxe_stores (
  branch_id uuid PRIMARY KEY REFERENCES public.departments(id),
  enabled boolean NOT NULL DEFAULT false,
  cxe_name text CHECK (cxe_name IS NULL OR length(btrim(cxe_name)) BETWEEN 1 AND 100),
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX mygrowth_cxe_stores_name_idx ON public.mygrowth_cxe_stores (lower(cxe_name)) WHERE cxe_name IS NOT NULL;
REVOKE ALL ON public.mygrowth_cxe_stores FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.mygrowth_cxe_stores TO service_role;
ALTER TABLE public.mygrowth_cxe_stores ENABLE ROW LEVEL SECURITY;

INSERT INTO public.mygrowth_cxe_stores (branch_id, enabled, cxe_name)
SELECT d.id, d.code NOT IN ('ST','OFC-KR','OFC-JP','KB','NG','GMP'), CASE WHEN d.code='HK' THEN 'JP 오사카' END
FROM public.departments d
WHERE d.parent_department_id IS NULL AND d.is_active AND d.code IS NOT NULL AND d.code NOT LIKE 'MG-REVIEW%';

CREATE FUNCTION public.mygrowth_cxe_store_list()
 RETURNS TABLE(branch_id uuid, branch_name text, country text, enabled boolean, cxe_name text, configured boolean, updated_at timestamptz)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
 IF public.mygrowth_edu_tenant() IS NULL THEN RAISE EXCEPTION '본사 교육팀만 볼 수 있습니다.' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT d.id, d.name::text, d.country::text, coalesce(c.enabled,false), c.cxe_name, c.branch_id IS NOT NULL, c.updated_at
  FROM public.departments d LEFT JOIN public.mygrowth_cxe_stores c ON c.branch_id=d.id
  WHERE d.parent_department_id IS NULL AND d.is_active
  ORDER BY d.country, d.name;
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_cxe_store_list() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_cxe_store_list() TO authenticated, service_role;

CREATE FUNCTION public.mygrowth_cxe_store_save(_branch uuid, _enabled boolean, _cxe_name text) RETURNS void
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
 IF public.mygrowth_edu_tenant() IS NULL THEN RAISE EXCEPTION '본사 교육팀만 바꿀 수 있습니다.' USING ERRCODE='42501'; END IF;
 IF _enabled IS NULL OR length(btrim(coalesce(_cxe_name,'')))>100
    OR NOT EXISTS(SELECT 1 FROM public.departments d WHERE d.id=_branch AND d.parent_department_id IS NULL AND d.is_active) THEN
   RAISE EXCEPTION '매장과 입력값을 확인해 주십시오.' USING ERRCODE='22023';
 END IF;
 INSERT INTO public.mygrowth_cxe_stores(branch_id,enabled,cxe_name,updated_by)
 VALUES(_branch,_enabled,nullif(btrim(coalesce(_cxe_name,'')),''),auth.uid())
 ON CONFLICT (branch_id) DO UPDATE SET enabled=excluded.enabled, cxe_name=excluded.cxe_name, updated_by=auth.uid(), updated_at=now();
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_cxe_store_save(uuid,boolean,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_cxe_store_save(uuid,boolean,text) TO authenticated, service_role;