import { describe, expect, it } from 'vitest';
import { actionableRows } from './HomeTasks';
import { rowSchema } from './data';
const row = (record_type: string, status: string) => rowSchema.parse({ feed_key: record_type + status, record_type, status, title: '예시', occurred_on: '2026-11-17', detail: null, planned_minutes: null, actual_minutes: null, branch_name: null, progress: null, completion_count: null, training_id: '교육', course_id: null, trainer_name: null, location: null, observation: null, feedback: null, next_action: null, plan_id: null, plan_body: null, plan_language: null, plan_updated_at: null, followup_status: null, followup_count: 0 });
describe('직원 할 일', () => {
  it('본인 조회 결과 중 참석한 코칭만 계획·결과 바로가기에 포함합니다', () => {
    const allowed = row('field_coaching', 'attended');
    expect(actionableRows([allowed, row('manager_coaching', 'absent'), row('offline_training', 'attended')])).toEqual([allowed]);
  });
});