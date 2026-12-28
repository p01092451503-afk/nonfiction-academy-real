import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';

export const branchSchema = z.object({ branch_id: z.string(), branch_name: z.string(), leader_names: z.array(z.string()), schedule_count: z.number(), detail: z.boolean(), own: z.boolean() });
export type LeaderBranch = z.infer<typeof branchSchema>;
export const scheduleSchema = z.object({ schedule_date: z.string(), kind: z.enum(['relay', 'off']), content_id: z.string().nullable(), content_title: z.string().nullable(), attendee_count: z.number(), attendees: z.array(z.object({ user_id: z.string(), full_name: z.string() })).nullable(), note: z.string().nullable() });
export type ScheduleEntry = z.infer<typeof scheduleSchema>;
export const reportSchema = z.object({ id: z.string(), branch_id: z.string(), branch_name: z.string(), leader_name: z.string(), body: z.string(), updated_at: z.string(), detail: z.boolean(), own: z.boolean(), feedback: z.array(z.object({ body: z.string(), author: z.string(), created_at: z.string() })).nullable() });
export type LeaderReport = z.infer<typeof reportSchema>;

const fresh = { staleTime: 0, gcTime: 0, retry: false } as const;

export function useLeaderBranches(year: number, month: number) {
  const { user } = useUser();
  return useQuery({ queryKey: ['mygrowth-ll-branches', user?.id, year, month], enabled: Boolean(user?.id), ...fresh, queryFn: async () => {
    const { data, error } = await supabase.rpc('mygrowth_ll_branches', { _year: year, _month: month });
    if (error) throw error;
    return z.array(branchSchema).parse(data);
  } });
}
export function useLeaderSchedule(branchId: string | undefined, year: number, month: number) {
  const { user } = useUser();
  return useQuery({ queryKey: ['mygrowth-ll-schedule', user?.id, branchId, year, month], enabled: Boolean(user?.id && branchId), ...fresh, queryFn: async () => {
    const { data, error } = await supabase.rpc('mygrowth_ll_schedule_month', { _branch: branchId!, _year: year, _month: month });
    if (error) throw error;
    return z.array(scheduleSchema).parse(data);
  } });
}
export function useLeaderReports(year: number, month: number) {
  const { user } = useUser();
  return useQuery({ queryKey: ['mygrowth-ll-reports', user?.id, year, month], enabled: Boolean(user?.id), ...fresh, queryFn: async () => {
    const { data, error } = await supabase.rpc('mygrowth_ll_report_list', { _year: year, _month: month });
    if (error) throw error;
    return z.array(reportSchema).parse(data);
  } });
}
