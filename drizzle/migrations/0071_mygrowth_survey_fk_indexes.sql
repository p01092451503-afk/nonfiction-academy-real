CREATE INDEX mygrowth_survey_templates_tenant_idx ON public.mygrowth_survey_templates (tenant_id, updated_at DESC);
CREATE INDEX mygrowth_surveys_tenant_idx ON public.mygrowth_surveys (tenant_id, created_at DESC);
CREATE INDEX mygrowth_surveys_template_idx ON public.mygrowth_surveys (template_id);