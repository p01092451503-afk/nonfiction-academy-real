CREATE FUNCTION public.mygrowth_notification_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF current_user IN ('authenticated','anon') AND (OLD.mygrowth_event IS NOT NULL OR NEW.mygrowth_event IS NOT NULL) AND (to_jsonb(NEW)-'is_read') IS DISTINCT FROM (to_jsonb(OLD)-'is_read') THEN RAISE EXCEPTION '알림은 읽음 상태만 변경할 수 있습니다.' USING ERRCODE='42501'; END IF;
 RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.mygrowth_notification_guard() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER mygrowth_notification_guard BEFORE UPDATE ON public.notifications FOR EACH ROW EXECUTE FUNCTION public.mygrowth_notification_guard();