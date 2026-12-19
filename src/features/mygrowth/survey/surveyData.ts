import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';
import type { SurveyAnswers, SurveyQuestion, SurveyResponse } from '../survey';

const question = z.object({ id: z.string(), type: z.enum(['single', 'multi', 'text', 'scale']), text: z.string(), options: z.array(z.string()).optional(), required: z.boolean().default(false) });
const questions = z.array(question).transform(v => v as SurveyQuestion[]);
const answers = z.record(z.union([z.number(), z.array(z.number()), z.string()])).transform(v => v as SurveyAnswers);
const fresh = { staleTime: 0, gcTime: 0, retry: false } as const;

export interface SurveyTemplate { id: string; title: string; description: string | null; questions: SurveyQuestion[]; updated_at: string }
export interface SurveyRow { id: string; title: string; description: string | null; questions: SurveyQuestion[]; anonymous: boolean; status: 'open' | 'closed'; training_id: string; training_title: string; training_date: string; branch_name: string; response_count: number; target_count: number }
export interface SurveyResults { survey: Omit<SurveyRow, 'response_count' | 'target_count'>; target_count: number; responses: SurveyResponse[] }
export interface MySurvey { id: string; title: string; description: string | null; questions: SurveyQuestion[]; anonymous: boolean; status: 'open' | 'closed'; my_response: { answers: SurveyAnswers; submitted_at: string } | null }

const templateSchema = z.array(z.object({ id: z.string(), title: z.string(), description: z.string().nullable(), questions, updated_at: z.string() }));
const surveyBase = { id: z.string(), title: z.string(), description: z.string().nullable(), questions, anonymous: z.boolean(), status: z.enum(['open', 'closed']), training_id: z.string(), training_title: z.string(), training_date: z.string(), branch_name: z.string() };
const surveySchema = z.array(z.object({ ...surveyBase, response_count: z.number(), target_count: z.number() }));
const resultSchema = z.object({ survey: z.object(surveyBase), target_count: z.number(), responses: z.array(z.object({ respondent: z.string().nullable(), submitted_at: z.string().nullable(), answers })) });
const mySchema = z.object({ id: z.string(), title: z.string(), description: z.string().nullable(), questions, anonymous: z.boolean(), status: z.enum(['open', 'closed']), my_response: z.object({ answers, submitted_at: z.string() }).nullable() }).nullable();

export const templateKey = ['mygrowth-survey-templates'];
export const surveyKey = ['mygrowth-surveys'];

export function useSurveyTemplates() { const { user } = useUser(); return useQuery({ queryKey: [...templateKey, user?.id], enabled: Boolean(user?.id), ...fresh, queryFn: async () => { const { data, error } = await supabase.rpc('mygrowth_survey_template_list'); if (error) throw error; return templateSchema.parse(data) as SurveyTemplate[]; } }); }
export function useSurveys() { const { user } = useUser(); return useQuery({ queryKey: [...surveyKey, user?.id], enabled: Boolean(user?.id), ...fresh, queryFn: async () => { const { data, error } = await supabase.rpc('mygrowth_survey_list'); if (error) throw error; return surveySchema.parse(data) as SurveyRow[]; } }); }
export function useSurveyResults(id?: string) { const { user } = useUser(); return useQuery({ queryKey: ['mygrowth-survey-results', user?.id, id], enabled: Boolean(user?.id && id), ...fresh, queryFn: async () => { const { data, error } = await supabase.rpc('mygrowth_survey_results', { _survey: id! }); if (error) throw error; return resultSchema.parse(data) as SurveyResults; } }); }
export function useTrainingSurvey(trainingId: string) { const { user } = useUser(); return useQuery({ queryKey: ['mygrowth-training-survey', user?.id, trainingId], enabled: Boolean(user?.id), ...fresh, queryFn: async () => { const { data, error } = await supabase.rpc('mygrowth_survey_for_training', { _training: trainingId }); if (error) throw error; return mySchema.parse(data ?? null) as MySurvey | null; } }); }
