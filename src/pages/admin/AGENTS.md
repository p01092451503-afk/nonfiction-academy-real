# Admin pages rules
- LMS admin aggregate RPCs (`dashboard_*`, `admin_*` summaries) check the caller inside the function through `dashboard_caller_allowed` (LMS admin, a teacher asking for their own scope, or server work) and are not executable by anon; a new aggregate RPC must call it too. Why: the admin route guard alone let any caller read the figures.
- `/admin/traffic` and `/admin/global-dashboard` stay routed for admins but out of the menu until the customer confirms the merged dashboard. Why: they hold tables the merged dashboard lacks.
