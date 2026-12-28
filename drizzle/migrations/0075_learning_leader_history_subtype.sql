CREATE OR REPLACE FUNCTION public.log_learning_leader_role() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP <> 'INSERT' AND OLD.role = 'teacher' AND (TG_OP = 'DELETE' OR NEW.role <> 'teacher' OR NEW.user_id <> OLD.user_id)
     AND NOT EXISTS(SELECT 1 FROM public.profiles WHERE user_id=OLD.user_id AND public.is_learning_manager_position(position)) THEN
    INSERT INTO public.learning_leader_audit(user_id, action, actor_id) VALUES (OLD.user_id, 'revoke', auth.uid());
  END IF;
  IF TG_OP <> 'DELETE' AND NEW.role = 'teacher' AND (TG_OP = 'INSERT' OR OLD.role <> 'teacher' OR NEW.user_id <> OLD.user_id)
     AND NOT EXISTS(SELECT 1 FROM public.profiles WHERE user_id=NEW.user_id AND public.is_learning_manager_position(position)) THEN
    INSERT INTO public.learning_leader_audit(user_id, action, actor_id) VALUES (NEW.user_id, 'grant', auth.uid());
  END IF;
  RETURN NULL;
END $$;

CREATE FUNCTION public.log_learning_leader_position() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.is_learning_manager_position(OLD.position) <> public.is_learning_manager_position(NEW.position)
     AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=NEW.user_id AND role='teacher') THEN
    INSERT INTO public.learning_leader_audit(user_id, action, actor_id)
    VALUES (NEW.user_id, CASE WHEN public.is_learning_manager_position(NEW.position) THEN 'revoke' ELSE 'grant' END, auth.uid());
  END IF;
  RETURN NULL;
END $$;
REVOKE EXECUTE ON FUNCTION public.log_learning_leader_position() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER learning_leader_position_history AFTER UPDATE OF position ON public.profiles
  FOR EACH ROW WHEN (OLD.position IS DISTINCT FROM NEW.position) EXECUTE FUNCTION public.log_learning_leader_position();