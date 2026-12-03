ALTER TABLE public.notifications ADD COLUMN mygrowth_training_id uuid REFERENCES public.mygrowth_trainings(id), ADD COLUMN mygrowth_plan_id uuid REFERENCES public.mygrowth_action_plans(id), ADD COLUMN mygrowth_event text;
CREATE FUNCTION public.mygrowth_notification_visible(_training uuid,_plan uuid,_event text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT CASE WHEN _event IS NULL THEN true ELSE public.is_mygrowth_reviewer() AND (
  (_event IN ('registration','followup') AND EXISTS(SELECT 1 FROM public.mygrowth_trainings t JOIN public.mygrowth_training_targets x ON x.training_id=t.id JOIN public.mygrowth_staff_registry s ON s.user_id=x.user_id JOIN public.profiles p ON p.user_id=s.user_id JOIN public.departments d ON d.id=t.branch_id WHERE t.id=_training AND x.user_id=auth.uid() AND s.active AND d.is_active AND x.tenant_id=t.tenant_id AND x.branch_id=t.branch_id AND s.tenant_id=t.tenant_id AND s.branch_id=t.branch_id AND p.tenant_id=s.tenant_id AND p.department_id=s.branch_id AND (_event='registration' OR (x.attendance_status='attended' AND EXISTS(SELECT 1 FROM public.mygrowth_action_plans a WHERE a.id=_plan AND a.user_id=auth.uid() AND a.training_id=t.id)))))
  OR (_event='plan' AND public.mygrowth_followup_staff_scope(_plan))
 ) END $$;
REVOKE ALL ON FUNCTION public.mygrowth_notification_visible(uuid,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_notification_visible(uuid,uuid,text) TO authenticated,service_role;
CREATE POLICY mygrowth_notification_scope ON public.notifications AS RESTRICTIVE FOR SELECT TO authenticated USING(public.mygrowth_notification_visible(mygrowth_training_id,mygrowth_plan_id,mygrowth_event));
CREATE POLICY mygrowth_notification_update_scope ON public.notifications AS RESTRICTIVE FOR UPDATE TO authenticated USING(public.mygrowth_notification_visible(mygrowth_training_id,mygrowth_plan_id,mygrowth_event)) WITH CHECK(public.mygrowth_notification_visible(mygrowth_training_id,mygrowth_plan_id,mygrowth_event));
CREATE FUNCTION public.mygrowth_notify_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE tr public.mygrowth_trainings%ROWTYPE; a public.mygrowth_action_plans%ROWTYPE; recipient uuid; plan uuid; event text; titles jsonb; messages jsonb; link text;
BEGIN
 IF NOT public.is_mygrowth_reviewer() THEN RETURN NEW; END IF;
 IF TG_TABLE_NAME='mygrowth_training_targets' THEN
  SELECT * INTO tr FROM public.mygrowth_trainings WHERE id=NEW.training_id;
  recipient:=NEW.user_id; event:='registration';
  titles:=jsonb_build_object('ko','교육·코칭 일정 등록','en','Training or coaching scheduled','ja','研修・コーチングの予定登録','zh-CN','培训及辅导安排','yue','培訓及指導安排');
  messages:=jsonb_build_object('ko','새 일정이 등록되었습니다. 나의 학습에서 확인하십시오.','en','A new session is scheduled. Check My learning.','ja','新しい予定が登録されました。学習履歴で確認してください。','zh-CN','已安排新课程，请在我的学习中查看。','yue','已安排新課程，請在我的學習中查看。');
  link:=CASE WHEN tr.session_kind='education' THEN '/dashboard/courses?tab=offline' WHEN tr.session_kind='manager_coaching' THEN '/my-growth/manager-coaching' ELSE '/my-growth/coaching' END;
 ELSIF TG_TABLE_NAME='mygrowth_action_plans' THEN
  a:=NEW; SELECT * INTO tr FROM public.mygrowth_trainings WHERE id=a.training_id;
  recipient:=tr.trainer_id; plan:=a.id; event:='plan';
  IF recipient=auth.uid() THEN RETURN NEW; END IF;
  titles:=jsonb_build_object('ko','실행 계획 저장','en','Action plan saved','ja','行動計画の保存','zh-CN','行动计划已保存','yue','行動計劃已儲存');
  messages:=jsonb_build_object('ko','담당 직원의 실행 계획이 저장되었습니다. 담당 계획에서 확인하십시오.','en','An assigned employee saved an action plan. Check staff plans.','ja','担当従業員が行動計画を保存しました。担当者の計画で確認してください。','zh-CN','负责员工已保存行动计划，请查看员工计划。','yue','負責員工已儲存行動計劃，請查看員工計劃。');
  link:='/my-growth/workspace/plans';
 ELSIF TG_TABLE_NAME='mygrowth_followup_audit' THEN
  SELECT * INTO a FROM public.mygrowth_action_plans WHERE id=NEW.plan_id;
  SELECT * INTO tr FROM public.mygrowth_trainings WHERE id=a.training_id;
  recipient:=a.user_id; plan:=a.id; event:='followup';
  titles:=jsonb_build_object('ko','후속 확인 등록','en','Follow-up recorded','ja','フォローアップの登録','zh-CN','跟进结果已登记','yue','跟進結果已登記');
  messages:=jsonb_build_object('ko','실행 계획의 후속 확인이 등록되었습니다. 내 계획에서 확인하십시오.','en','A follow-up was recorded for your action plan. Check your plans.','ja','行動計画のフォローアップが登録されました。自分の計画で確認してください。','zh-CN','行动计划的跟进结果已登记，请查看我的计划。','yue','行動計劃的跟進結果已登記，請查看我的計劃。');
  link:='/my-growth/plans';
 END IF;
 IF recipient IS NULL OR NOT EXISTS(SELECT 1 FROM public.mygrowth_reviewers WHERE user_id=recipient) THEN RETURN NEW; END IF;
 INSERT INTO public.notifications(user_id,type,title,message,title_i18n,message_i18n,action_url,mygrowth_training_id,mygrowth_plan_id,mygrowth_event) VALUES(recipient,'info',titles->>'ko',messages->>'ko',titles,messages,link,tr.id,plan,event);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.mygrowth_notify_event() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER mygrowth_registration_notification AFTER INSERT ON public.mygrowth_training_targets FOR EACH ROW EXECUTE FUNCTION public.mygrowth_notify_event();
CREATE TRIGGER mygrowth_plan_notification AFTER INSERT OR UPDATE OF body ON public.mygrowth_action_plans FOR EACH ROW WHEN (NEW.body IS NOT NULL) EXECUTE FUNCTION public.mygrowth_notify_event();
CREATE TRIGGER mygrowth_followup_notification AFTER INSERT ON public.mygrowth_followup_audit FOR EACH ROW EXECUTE FUNCTION public.mygrowth_notify_event();