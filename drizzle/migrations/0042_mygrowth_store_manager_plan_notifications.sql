CREATE OR REPLACE FUNCTION public.mygrowth_notify_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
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
 plan:=a.id; event:='plan';
 titles:=jsonb_build_object('ko','실행 계획 저장','en','Action plan saved','ja','行動計画の保存','zh-CN','行动计划已保存','yue','行動計劃已儲存');
 messages:=jsonb_build_object('ko','담당 직원의 실행 계획이 저장되었습니다. 담당 계획에서 확인하십시오.','en','An assigned employee saved an action plan. Check staff plans.','ja','担当従業員が行動計画を保存しました。担当者の計画で確認してください。','zh-CN','负责员工已保存行动计划，请查看员工计划。','yue','負責員工已儲存行動計劃，請查看員工計劃。');
 link:='/my-growth/workspace/plans';
 FOR recipient IN SELECT DISTINCT s.user_id FROM public.mygrowth_staff_registry s JOIN public.profiles p ON p.user_id=s.user_id JOIN public.mygrowth_assignments x ON x.user_id=s.user_id JOIN public.mygrowth_reviewers r ON r.user_id=s.user_id JOIN public.departments d ON d.id=s.branch_id JOIN public.tenants ten ON ten.id=s.tenant_id WHERE s.active AND s.is_senior AND x.active AND x.role='store_manager' AND s.tenant_id=tr.tenant_id AND s.branch_id=tr.branch_id AND p.tenant_id=s.tenant_id AND p.department_id=s.branch_id AND x.tenant_id=s.tenant_id AND x.branch_id=s.branch_id AND d.is_active AND ten.is_active AND s.user_id<>a.user_id AND (tr.session_kind='education' OR s.user_id=tr.trainer_id)
 LOOP
 INSERT INTO public.notifications(user_id,type,title,message,title_i18n,message_i18n,action_url,mygrowth_training_id,mygrowth_plan_id,mygrowth_event) VALUES(recipient,'info',titles->>'ko',messages->>'ko',titles,messages,link,tr.id,plan,event);
 END LOOP;
 RETURN NEW;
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