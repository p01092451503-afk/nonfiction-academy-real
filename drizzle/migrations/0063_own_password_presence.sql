CREATE OR REPLACE FUNCTION public.password_change_has_password(p_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$ SELECT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id AND coalesce(encrypted_password, '') <> '') $$;
REVOKE ALL ON FUNCTION public.password_change_has_password(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.password_change_has_password(uuid) TO service_role;
COMMENT ON FUNCTION public.password_change_has_password(uuid) IS 'Service-only existence bit for authenticated own-password changes; never returns password hashes.';