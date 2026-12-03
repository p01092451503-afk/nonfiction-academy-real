CREATE TABLE public.mygrowth_offline_courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 120),
  training_type text NOT NULL CHECK (length(btrim(training_type)) BETWEEN 1 AND 60),
  default_minutes integer NOT NULL CHECK (default_minutes BETWEEN 1 AND 1440),
  description text CHECK (description IS NULL OR length(description) <= 2000),
  active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.mygrowth_offline_courses TO service_role;
ALTER TABLE public.mygrowth_offline_courses ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.mygrowth_instructors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 80),
  kind text NOT NULL CHECK (kind IN ('hq','external')),
  affiliation text CHECK (affiliation IS NULL OR length(affiliation) <= 120),
  course_ids uuid[] NOT NULL DEFAULT '{}',
  note text CHECK (note IS NULL OR length(note) <= 1000),
  active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.mygrowth_instructors TO service_role;
ALTER TABLE public.mygrowth_instructors ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mygrowth_materials ADD COLUMN archived_at timestamptz, ADD COLUMN archived_by uuid REFERENCES auth.users(id);

CREATE OR REPLACE FUNCTION public.mygrowth_edu_tenant() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
 SELECT e.tenant_id FROM public.mygrowth_education_team e WHERE e.user_id=auth.uid() AND e.active AND e.country='KR' AND public.mygrowth_can_appoint()
$$;
REVOKE ALL ON FUNCTION public.mygrowth_edu_tenant() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.mygrowth_course_list() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE t uuid := public.mygrowth_edu_tenant(); BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '본사 교육팀만 조회할 수 있습니다.' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',c.id,'title',c.title,'training_type',c.training_type,'default_minutes',c.default_minutes,'description',c.description,'active',c.active,'updated_at',c.updated_at) ORDER BY c.active DESC, c.title) FROM public.mygrowth_offline_courses c WHERE c.tenant_id=t),'[]'::jsonb);
END $$;

CREATE OR REPLACE FUNCTION public.mygrowth_course_save(_id uuid, _title text, _training_type text, _default_minutes integer, _description text, _active boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE t uuid := public.mygrowth_edu_tenant(); r uuid; BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '본사 교육팀만 저장할 수 있습니다.' USING ERRCODE='42501'; END IF;
 IF nullif(btrim(_title),'') IS NULL OR nullif(btrim(_training_type),'') IS NULL OR _default_minutes IS NULL OR _default_minutes<=0 THEN RAISE EXCEPTION '필수 입력을 확인해 주십시오.' USING ERRCODE='22023'; END IF;
 IF _id IS NULL THEN
  INSERT INTO public.mygrowth_offline_courses(tenant_id,title,training_type,default_minutes,description,active,created_by) VALUES(t,btrim(_title),btrim(_training_type),_default_minutes,nullif(btrim(_description),''),coalesce(_active,true),auth.uid()) RETURNING id INTO r;
 ELSE
  UPDATE public.mygrowth_offline_courses SET title=btrim(_title),training_type=btrim(_training_type),default_minutes=_default_minutes,description=nullif(btrim(_description),''),active=coalesce(_active,true),updated_at=now() WHERE id=_id AND tenant_id=t RETURNING id INTO r;
  IF r IS NULL THEN RAISE EXCEPTION '과정을 찾을 수 없습니다.' USING ERRCODE='42501'; END IF;
 END IF;
 RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.mygrowth_instructor_list() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE t uuid := public.mygrowth_edu_tenant(); BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '본사 교육팀만 조회할 수 있습니다.' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object(
  'seniors', coalesce((SELECT jsonb_agg(jsonb_build_object('user_id',s.user_id,'name',p.full_name,'branch',d.name) ORDER BY d.name,p.full_name)
    FROM public.mygrowth_staff_registry s JOIN public.profiles p ON p.user_id=s.user_id AND p.tenant_id=s.tenant_id AND p.department_id=s.branch_id
    JOIN public.departments d ON d.id=s.branch_id
    WHERE s.tenant_id=t AND s.active AND s.is_senior AND EXISTS(SELECT 1 FROM public.mygrowth_assignments a WHERE a.user_id=s.user_id AND a.active AND a.role='trainer' AND a.tenant_id=t AND a.branch_id=s.branch_id)),'[]'::jsonb),
  'others', coalesce((SELECT jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'kind',i.kind,'affiliation',i.affiliation,'course_ids',to_jsonb(i.course_ids),'note',i.note,'active',i.active) ORDER BY i.active DESC,i.name) FROM public.mygrowth_instructors i WHERE i.tenant_id=t),'[]'::jsonb));
END $$;

CREATE OR REPLACE FUNCTION public.mygrowth_instructor_save(_id uuid, _name text, _kind text, _affiliation text, _course_ids uuid[], _note text, _active boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE t uuid := public.mygrowth_edu_tenant(); r uuid; cs uuid[]; BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '본사 교육팀만 저장할 수 있습니다.' USING ERRCODE='42501'; END IF;
 IF nullif(btrim(_name),'') IS NULL OR _kind NOT IN ('hq','external') THEN RAISE EXCEPTION '필수 입력을 확인해 주십시오.' USING ERRCODE='22023'; END IF;
 SELECT coalesce(array_agg(DISTINCT c ORDER BY c),'{}') INTO cs FROM unnest(coalesce(_course_ids,'{}')) c;
 IF (SELECT count(*) FROM public.mygrowth_offline_courses WHERE id=ANY(cs) AND tenant_id=t)<>cardinality(cs) THEN RAISE EXCEPTION '담당 과정을 확인해 주십시오.' USING ERRCODE='22023'; END IF;
 IF _id IS NULL THEN
  INSERT INTO public.mygrowth_instructors(tenant_id,name,kind,affiliation,course_ids,note,active,created_by) VALUES(t,btrim(_name),_kind,nullif(btrim(_affiliation),''),cs,nullif(btrim(_note),''),coalesce(_active,true),auth.uid()) RETURNING id INTO r;
 ELSE
  UPDATE public.mygrowth_instructors SET name=btrim(_name),kind=_kind,affiliation=nullif(btrim(_affiliation),''),course_ids=cs,note=nullif(btrim(_note),''),active=coalesce(_active,true),updated_at=now() WHERE id=_id AND tenant_id=t RETURNING id INTO r;
  IF r IS NULL THEN RAISE EXCEPTION '강사를 찾을 수 없습니다.' USING ERRCODE='42501'; END IF;
 END IF;
 RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.mygrowth_material_overview() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE t uuid := public.mygrowth_edu_tenant(); BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '본사 교육팀만 조회할 수 있습니다.' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',m.id,'filename',m.filename,'bytes',m.bytes,'created_at',m.created_at,'training_id',tr.id,'training_title',tr.title,'training_date',tr.training_date,'branch',d.name,'uploader',p.full_name) ORDER BY tr.training_date DESC,m.created_at DESC)
  FROM public.mygrowth_materials m JOIN public.mygrowth_trainings tr ON tr.id=m.training_id AND tr.tenant_id=t AND tr.session_kind='education'
  JOIN public.departments d ON d.id=tr.branch_id LEFT JOIN public.profiles p ON p.user_id=m.uploaded_by
  WHERE m.ready AND m.archived_at IS NULL),'[]'::jsonb);
END $$;

CREATE OR REPLACE FUNCTION public.mygrowth_material_archive(_material uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE t uuid := public.mygrowth_edu_tenant(); BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '본사 교육팀만 정리할 수 있습니다.' USING ERRCODE='42501'; END IF;
 UPDATE public.mygrowth_materials m SET archived_at=now(), archived_by=auth.uid() FROM public.mygrowth_trainings tr
  WHERE m.id=_material AND tr.id=m.training_id AND tr.tenant_id=t AND m.archived_at IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION '교육자료를 찾을 수 없습니다.' USING ERRCODE='42501'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.mygrowth_material_list(_training uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$ BEGIN IF NOT public.mygrowth_material_scope(_training) THEN RAISE EXCEPTION '교육자료 조회 권한이 없습니다.' USING ERRCODE='42501'; END IF; RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'filename',filename,'bytes',bytes,'created_at',created_at) ORDER BY created_at,id) FROM public.mygrowth_materials WHERE training_id=_training AND ready AND archived_at IS NULL),'[]'::jsonb); END $function$;

CREATE OR REPLACE FUNCTION public.mygrowth_material_issue(_material uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$ DECLARE result uuid; BEGIN IF NOT EXISTS(SELECT 1 FROM public.mygrowth_materials WHERE id=_material AND ready AND archived_at IS NULL AND public.mygrowth_material_scope(training_id)) THEN RAISE EXCEPTION '교육자료 내려받기 권한이 없습니다.' USING ERRCODE='42501'; END IF; INSERT INTO public.mygrowth_material_tickets(material_id,user_id) VALUES(_material,auth.uid()) RETURNING id INTO result; RETURN result; END $function$;

REVOKE ALL ON FUNCTION public.mygrowth_course_list(), public.mygrowth_course_save(uuid,text,text,integer,text,boolean), public.mygrowth_instructor_list(), public.mygrowth_instructor_save(uuid,text,text,text,uuid[],text,boolean), public.mygrowth_material_overview(), public.mygrowth_material_archive(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_course_list(), public.mygrowth_course_save(uuid,text,text,integer,text,boolean), public.mygrowth_instructor_list(), public.mygrowth_instructor_save(uuid,text,text,text,uuid[],text,boolean), public.mygrowth_material_overview(), public.mygrowth_material_archive(uuid) TO authenticated, service_role;