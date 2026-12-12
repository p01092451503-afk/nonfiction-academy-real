CREATE TABLE public.sauron_agent_config (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  secret text NOT NULL DEFAULT encode(extensions.gen_random_bytes(32), 'hex'),
  cron_token text NOT NULL DEFAULT encode(extensions.gen_random_bytes(24), 'hex'),
  sauron_url text NOT NULL DEFAULT 'https://webheads-monitor.lovable.app',
  lovable_project_id text NOT NULL DEFAULT '32613697-36d8-44de-a44f-4b31fe45576b',
  project_name text DEFAULT 'Nonfiction Academy',
  registered boolean DEFAULT false,
  last_status text,
  last_push_at timestamptz,
  last_error text,
  last_error_sync_at timestamptz
);
ALTER TABLE public.sauron_agent_config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sauron_agent_config FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.sauron_agent_config TO service_role;
INSERT INTO public.sauron_agent_config (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
COMMENT ON TABLE public.sauron_agent_config IS 'Sauron 관제 수집기 설정. 서버(service role) 전용, 클라이언트 접근 불가.';

CREATE OR REPLACE FUNCTION public.sauron_collect_metrics(since timestamptz DEFAULT now() - interval '10 minutes')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, storage
AS $fn$
DECLARE
  kst_today timestamptz := date_trunc('day', now() AT TIME ZONE 'Asia/Seoul') AT TIME ZONE 'Asia/Seoul';
  has_presence boolean := to_regclass('public.active_sessions') IS NOT NULL;
  err_tbl text; err_time text;
  v_total bigint; v_signups bigint; v_logins bigint;
  v_on5 bigint; v_on15 bigint; v_on60 bigint;
  v_e5 bigint; v_e24 bigint; v_eopen bigint;
  v_t5 bigint; v_tbytes numeric; v_db numeric; v_storage numeric;
  v_recent jsonb := '[]'::jsonb;
  presence_sql text; c_source text; c_sev text; c_msg text; c_route text;
BEGIN
  IF to_regclass('auth.users') IS NOT NULL THEN
    BEGIN
      EXECUTE 'SELECT count(*), count(*) FILTER (WHERE created_at >= $1), count(*) FILTER (WHERE last_sign_in_at >= $1) FROM auth.users'
        INTO v_total, v_signups, v_logins USING kst_today;
    EXCEPTION WHEN OTHERS THEN NULL; END;
  END IF;

  BEGIN
    IF has_presence THEN
      presence_sql := 'SELECT count(DISTINCT user_id) FROM public.active_sessions WHERE is_active AND last_seen_at > now() - $1';
    ELSIF to_regclass('auth.sessions') IS NOT NULL THEN
      presence_sql := 'SELECT count(DISTINCT user_id) FROM auth.sessions WHERE coalesce(refreshed_at AT TIME ZONE ''UTC'', updated_at) > now() - $1';
    END IF;
    IF presence_sql IS NOT NULL THEN
      EXECUTE presence_sql INTO v_on5 USING interval '5 minutes';
      EXECUTE presence_sql INTO v_on15 USING interval '15 minutes';
      EXECUTE presence_sql INTO v_on60 USING interval '1 hour';
    END IF;
  EXCEPTION WHEN OTHERS THEN NULL; END;

  IF to_regclass('public.platform_errors') IS NOT NULL THEN err_tbl := 'platform_errors'; err_time := 'occurred_at';
  ELSIF to_regclass('public.error_alert_log') IS NOT NULL THEN err_tbl := 'error_alert_log'; err_time := 'created_at';
  END IF;
  IF err_tbl IS NOT NULL THEN
    BEGIN
      EXECUTE format('SELECT count(*) FILTER (WHERE %1$I > now() - interval ''5 minutes''), count(*) FILTER (WHERE %1$I > now() - interval ''24 hours''), count(*) FILTER (WHERE status = ''open'') FROM public.%2$I', err_time, err_tbl)
        INTO v_e5, v_e24, v_eopen;
    EXCEPTION WHEN OTHERS THEN NULL; END;
    BEGIN
      SELECT CASE WHEN bool_or(column_name = 'source') THEN 'source::text' ELSE 'NULL::text' END,
             CASE WHEN bool_or(column_name = 'severity') THEN 'severity::text' ELSE 'NULL::text' END,
             CASE WHEN bool_or(column_name = 'message') THEN 'message::text' ELSE 'NULL::text' END,
             CASE WHEN bool_or(column_name = 'route') THEN 'route::text' WHEN bool_or(column_name = 'url') THEN 'url::text' ELSE 'NULL::text' END
        INTO c_source, c_sev, c_msg, c_route
        FROM information_schema.columns WHERE table_schema = 'public' AND table_name = err_tbl;
      EXECUTE format($q$
        SELECT coalesce(jsonb_agg(x), '[]'::jsonb) FROM (
          SELECT jsonb_build_object(
            'external_id', id::text,
            'occurred_at', %1$I,
            'source', %3$s,
            'severity', %4$s,
            'message', left(regexp_replace(%5$s, '[[:alnum:]._%%+-]+@[[:alnum:].-]+\.[[:alpha:]]{2,}', '[email]', 'g'), 300),
            'route', nullif(regexp_replace(regexp_replace(coalesce(%6$s, ''), '^[a-zA-Z][a-zA-Z0-9+.-]*://[^/?#]*', ''), '[?#].*$', ''), '')
          ) AS x
          FROM public.%2$I WHERE %1$I >= $1 ORDER BY %1$I DESC LIMIT 50
        ) s $q$, err_time, err_tbl, c_source, c_sev, c_msg, c_route)
        INTO v_recent USING since;
    EXCEPTION WHEN OTHERS THEN v_recent := '[]'::jsonb; END;
  END IF;

  IF to_regclass('public.traffic_logs') IS NOT NULL THEN
    BEGIN
      EXECUTE 'SELECT count(*) FROM public.traffic_logs WHERE created_at > now() - interval ''5 minutes''' INTO v_t5;
      IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'traffic_logs' AND column_name = 'estimated_bytes') THEN
        EXECUTE 'SELECT coalesce(sum(estimated_bytes), 0) FROM public.traffic_logs WHERE created_at >= $1' INTO v_tbytes USING kst_today;
      END IF;
    EXCEPTION WHEN OTHERS THEN NULL; END;
  END IF;

  BEGIN v_db := round(pg_database_size(current_database()) / 1048576.0, 1); EXCEPTION WHEN OTHERS THEN NULL; END;
  IF to_regclass('storage.objects') IS NOT NULL THEN
    BEGIN
      EXECUTE 'SELECT round(coalesce(sum((metadata->>''size'')::bigint), 0) / 1048576.0, 1) FROM storage.objects' INTO v_storage;
    EXCEPTION WHEN OTHERS THEN NULL; END;
  END IF;

  RETURN jsonb_build_object(
    'total_users', v_total, 'signups_today', v_signups, 'logins_today', v_logins,
    'online_5m', v_on5, 'online_15m', v_on15, 'active_1h', v_on60, 'has_presence', has_presence,
    'errors_5m', v_e5, 'errors_24h', v_e24, 'errors_open', v_eopen, 'has_error_log', err_tbl IS NOT NULL,
    'traffic_events_5m', v_t5, 'traffic_bytes_today', v_tbytes,
    'db_size_mb', v_db, 'storage_mb', v_storage,
    'recent_errors', coalesce(v_recent, '[]'::jsonb));
END
$fn$;
REVOKE ALL ON FUNCTION public.sauron_collect_metrics(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sauron_collect_metrics(timestamptz) TO service_role;