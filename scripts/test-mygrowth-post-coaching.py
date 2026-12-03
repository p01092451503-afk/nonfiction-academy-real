"""초안 전용 트레이너 코칭 사후 기록 규칙 검사입니다. 모든 변경은 함께 되돌립니다."""
import unittest, subprocess
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
spec=spec_from_file_location('training',Path(__file__).with_name('test-mygrowth-training.py'))
m=module_from_spec(spec);spec.loader.exec_module(m)
OTHER_MANAGER='b0000000-0000-4000-8000-000000000024'
def record(targets=None,result='질문을 먼저 하도록 피드백했습니다',day='2026-12-01',time='14:30',content='시향 안내 순서를 함께 연습했습니다',minutes=40,key=None):
    ids=targets if targets is not None else [m.STAFF]
    arr='ARRAY['+','.join(f"'{x}'::uuid" for x in ids)+']::uuid[]'
    return f"public.mygrowth_record_field_coaching('{key or m.KEY}','{m.BRANCH}','{m.HQ}','검수 사후 코칭','{day}','{time}','성수 매장',{minutes},'{content}','{result}',{arr})"
T=f"(SELECT id FROM public.mygrowth_trainings WHERE request_id='{m.KEY}')"
def invalid(call):return f"DO $$ BEGIN PERFORM {call}; RAISE EXCEPTION '차단 실패'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END $$;"
class PostCoachingRules(unittest.TestCase):
    def sql(self,s):return m.TrainingRules().sql(s)
    def denied(self,call):return m.TrainingRules().denied(call)
    def test_one_save_stores_record_attendance_and_notes(self):
        r=self.sql(m.session(m.HQ)+f"SELECT {record([m.A,m.STAFF])}; RESET ROLE; SELECT record_mode,session_kind,planned_minutes IS NULL,actual_minutes,started_time,attendance_version FROM public.mygrowth_trainings WHERE id={T}; SELECT count(*) FROM public.mygrowth_training_targets WHERE training_id={T} AND attendance_status='attended'; SELECT version,cardinality(before_attendees),cardinality(after_attendees) FROM public.mygrowth_training_attendance_audit WHERE training_id={T}; SELECT coaching_content,coaching_result,observation IS NULL FROM public.mygrowth_field_coaching WHERE training_id={T};")
        self.assertEqual(r[1:],['post_record|field_coaching|t|40|14:30:00|1','2','1|0|2','시향 안내 순서를 함께 연습했습니다|질문을 먼저 하도록 피드백했습니다|t'])
    def test_no_planned_minutes_and_fake_plan_rejected(self):
        self.sql(m.session(m.HQ)+f"SELECT {record()}; RESET ROLE; DO $$ BEGIN UPDATE public.mygrowth_trainings SET planned_minutes=40 WHERE request_id='{m.KEY}'; RAISE EXCEPTION '차단 실패'; EXCEPTION WHEN check_violation THEN NULL; END $$;")
    def test_retry_returns_same_record(self):
        self.assertEqual(self.sql(m.session(m.HQ)+f"SELECT {record()}={record()}; RESET ROLE; SELECT count(*) FROM public.mygrowth_trainings WHERE request_id='{m.KEY}'; SELECT count(*) FROM public.mygrowth_training_attendance_audit WHERE training_id={T};"),['t','1','1'])
    def test_changed_retry_rejected(self):self.sql(m.session(m.HQ)+f"SELECT {record()};"+invalid(record(result='다른 결과')))
    def test_future_coaching_rejected(self):
        self.assertEqual(self.sql(m.session(m.HQ)+invalid(record(day='2099-01-01'))+f"RESET ROLE; SELECT count(*) FROM public.mygrowth_trainings WHERE request_id='{m.KEY}';"),['0'])
    def test_content_result_time_required(self):
        for call in [record(content=' '),record(result=''),record(minutes=0),record(targets=[])]:self.sql(m.session(m.HQ)+invalid(call))
        self.sql(m.session(m.HQ)+invalid(record().replace("'14:30'","NULL")))
    def test_cross_branch_staff_rolls_back(self):
        self.assertEqual(self.sql(m.session(m.HQ)+self.denied(record([m.STAFF,m.B]))+f"RESET ROLE; SELECT count(*) FROM public.mygrowth_trainings WHERE request_id='{m.KEY}';"),['0'])
    def test_notes_failure_rolls_back_everything(self):
        setup="CREATE FUNCTION pg_temp.fail_coaching() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION '검수 실패' USING ERRCODE='23514'; END $$; CREATE TRIGGER fail_coaching BEFORE INSERT ON public.mygrowth_field_coaching FOR EACH ROW EXECUTE FUNCTION pg_temp.fail_coaching();"
        self.assertEqual(self.sql(setup+m.session(m.HQ)+f"DO $$ BEGIN PERFORM {record()}; RAISE EXCEPTION '취소 실패'; EXCEPTION WHEN check_violation THEN NULL; END $$; RESET ROLE; SELECT count(*) FROM public.mygrowth_trainings WHERE request_id='{m.KEY}'; SELECT count(*) FROM public.mygrowth_training_targets x WHERE NOT EXISTS(SELECT 1 FROM public.mygrowth_trainings t WHERE t.id=x.training_id);"),['0','0'])
    def test_only_branch_trainer_or_education_team(self):
        self.sql(m.session(m.B)+self.denied(record()));self.sql(m.session(m.A)+self.denied(record()));self.sql(m.session(m.HQ)+f"SELECT {record()};")
    def test_staff_manager_and_outsiders_denied(self):
        for uid in [m.STAFF,OTHER_MANAGER,'22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333']:
            self.assertEqual(self.sql(m.session(uid)+self.denied(record())+'SELECT count(*) FROM public.mygrowth_field_coaching_records();'),['0'])
    def test_revoked_trainer_or_reviewer_denied(self):
        self.sql(f"UPDATE public.mygrowth_assignments SET active=false WHERE user_id='{m.HQ}';"+m.session(m.HQ)+self.denied(record()))
        self.sql(f"DELETE FROM public.mygrowth_reviewers WHERE user_id='{m.HQ}';"+m.session(m.HQ)+self.denied(record()))
    def test_direct_table_write_blocked(self):
        self.sql(m.session(m.HQ)+"DO $$ BEGIN UPDATE public.mygrowth_field_coaching SET coaching_result='무단 수정'; RAISE EXCEPTION '차단 실패'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;")
    def test_employee_sees_it_at_once_and_others_do_not(self):
        feed="SELECT r->>'record_mode',r->>'coaching_content',r->>'coaching_result',r->>'actual_minutes',r->>'planned_minutes' IS NULL,r->>'started_time' FROM jsonb_array_elements(public.mygrowth_employee_feed()) r WHERE r->>'title'='검수 사후 코칭';"
        r=self.sql(m.session(m.HQ)+f"SELECT {record()};"+m.session(m.STAFF)+feed+m.session(m.B)+"SELECT count(*) FROM jsonb_array_elements(public.mygrowth_employee_feed()) r WHERE r->>'title'='검수 사후 코칭';")
        self.assertEqual(r[1:],['post_record|시향 안내 순서를 함께 연습했습니다|질문을 먼저 하도록 피드백했습니다|40|t|14:30:00','0'])
    def test_trainer_list_and_staff_detail(self):
        r=self.sql(m.session(m.HQ)+f"SELECT {record()} AS tid \\gset\n"+m.session(m.HQ)+f"SELECT record_mode,coached_names,coaching_result FROM public.mygrowth_field_coaching_records() WHERE id=:'tid'; SELECT public.mygrowth_staff_detail('{m.STAFF}',:'tid')->>'coaching_content';"+m.session(m.B)+"SELECT count(*) FROM public.mygrowth_field_coaching_records() WHERE id=:'tid';")
        self.assertEqual(r,['post_record|{"검수 일반 직원"}|질문을 먼저 하도록 피드백했습니다','시향 안내 순서를 함께 연습했습니다','0'])
    def test_plan_and_followup_still_work_on_post_record(self):
        r=self.sql(m.session(m.HQ)+f"SELECT {record()} AS tid \\gset\n"+m.session(m.STAFF)+f"SELECT public.mygrowth_save_action_plan(:'tid','첫 인사 뒤 질문부터 합니다','ko') IS NOT NULL;"+"RESET ROLE; SELECT id AS pid,updated_at AS pat FROM public.mygrowth_action_plans WHERE training_id=:'tid' \\gset\n"+m.session(m.A)+"SELECT public.mygrowth_save_followup(:'pid','not_completed','다음 주 다시 확인',0,:'pat','eeeeeeee-eeee-4eee-8eee-ffffffffffff');"+m.session(m.STAFF)+"SELECT r->>'followup_status',r->>'coaching_result' FROM jsonb_array_elements(public.mygrowth_employee_feed()) r WHERE r->>'title'='검수 사후 코칭';")
        self.assertEqual(r,['t','1','not_completed|질문을 먼저 하도록 피드백했습니다'])
    def test_report_uses_actual_minutes(self):
        q=f"SELECT field_minutes FROM public.mygrowth_time_report('2026-12-01','2026-12-01','person') WHERE scope_key='{m.STAFF}';"
        r=self.sql(m.session(m.HQ)+q+f"SELECT {record()};"+q);self.assertEqual(int(r[2])-int(r[0]),40)
    def test_existing_scheduled_sessions_preserved(self):
        q="SELECT md5(coalesce(jsonb_agg(to_jsonb(t) ORDER BY id)::text,'')) FROM public.mygrowth_trainings t WHERE record_mode='scheduled'; SELECT md5(coalesce(jsonb_agg(to_jsonb(x) ORDER BY training_id,user_id)::text,'')) FROM public.mygrowth_training_targets x JOIN public.mygrowth_trainings t ON t.id=x.training_id WHERE t.record_mode='scheduled'; SELECT count(*) FROM public.mygrowth_trainings WHERE record_mode<>'scheduled';"
        r=self.sql(q+m.session(m.HQ)+f"SELECT {record()}; RESET ROLE;"+q);self.assertEqual(r[:2],r[4:6]);self.assertEqual(int(r[6])-int(r[2]),1)
    def test_other_kinds_keep_their_rules(self):
        old=f"public.mygrowth_create_training('eeeeeeee-eeee-4eee-8eee-aaaaaaaaaaaa','{m.BRANCH}','{m.HQ}','규칙 검수 교육','서비스','2026-11-18','교육장',60,60,'정리',ARRAY['{m.STAFF}'::uuid])"
        r=self.sql(m.session(m.HQ)+f"SELECT {old} IS NOT NULL; RESET ROLE; SELECT record_mode,planned_minutes,attendance_version FROM public.mygrowth_trainings WHERE request_id='eeeeeeee-eeee-4eee-8eee-aaaaaaaaaaaa';"+m.session(m.HQ)+invalid(old.replace('60,60','NULL,NULL').replace('aaaaaaaaaaaa','bbbbbbbbbbbb')))
        self.assertEqual(r[0],'t');self.assertTrue(r[1].startswith('scheduled|60|'))
    def test_learning_unchanged(self):
        q="SELECT md5(jsonb_agg(to_jsonb(x) ORDER BY id)::text) FROM public.enrollments x; SELECT md5(jsonb_agg(to_jsonb(x) ORDER BY id)::text) FROM public.mygrowth_records x; SELECT md5(coalesce(jsonb_agg(to_jsonb(x) ORDER BY id)::text,'')) FROM public.mygrowth_action_plans x;"
        r=self.sql(q+m.session(m.HQ)+f"SELECT {record()}; RESET ROLE;"+q);self.assertEqual(r[:3],r[4:])
if __name__=='__main__':
    subprocess.run(['bash','scripts/mygrowth-draft-isolation.sh','verify'],check=True,stdout=subprocess.DEVNULL)
    unittest.main()
