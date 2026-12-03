import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MyGrowthTraining from './MyGrowthTraining';

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.rpc } }));
vi.mock('@/contexts/UserContext', () => ({ useUser: () => ({ user: { id: 'trainer' } }) }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('@/features/mygrowth/localization', () => ({ growthText: (text: string) => text }));
vi.mock('../uiText', () => ({ k: (text: string, vars?: Record<string, unknown>) => Object.entries(vars ?? {}).reduce((s, [key, v]) => s.split(`{{${key}}}`).join(String(v)), text) }));
vi.mock('./MyGrowthCatalog', () => ({ useOfflineCourses: () => ({ data: [] }) }));
vi.mock('../screens/data', () => ({ useCapabilities: () => ({ data: { administrator: false } }) }));
vi.mock('../components/TrainingAttendance', () => ({ default: () => null }));
vi.mock('../components/TrainingMaterials', () => ({ default: () => null }));
vi.mock('../components/RelatedOnlineCourses', () => ({ default: () => null }));
vi.mock('../components/TrainingListFilters', () => ({ default: () => null }));

const directory = [
  { user_id: 'trainer', is_trainer: true, branch_id: 'branch', branch_name: '성수', full_name: '담당자' },
  { user_id: 'employee', is_trainer: false, branch_id: 'branch', branch_name: '성수', full_name: '직원' },
];
function mount(props: { visit?: boolean; manager?: boolean }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const view = render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/trainer/my-growth/workspace/training']}><MyGrowthTraining {...props} /></MemoryRouter></QueryClientProvider>);
  return { client, ...view };
}
describe('담당자 결과 입력 중 자동 확인', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    mocks.rpc.mockReset();
    mocks.rpc.mockImplementation(async (name: string) => ({ data: name.endsWith('_directory') ? directory : [], error: null }));
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
  it.each([
    { props: {}, noun: '교육', field: '#training-summary' },
    { props: { visit: true }, noun: '코칭', field: '#coaching-feedback' },
    { props: { manager: true }, noun: '코칭', field: '#coaching-feedback' },
  ])('$noun 작성 중 재확인해도 입력 위치·내용·참석자를 유지합니다', async ({ props, noun, field }) => {
    const { client, container } = mount(props);
    fireEvent.click(await screen.findByRole('button', { name: `${noun} 결과 등록` }));
    const branch = container.querySelector('#training-branch');
    const input = container.querySelector(field);
    if (!(branch instanceof HTMLSelectElement) || !(input instanceof HTMLTextAreaElement)) throw new Error('입력란 없음');
    fireEvent.change(branch, { target: { value: 'branch' } });
    fireEvent.click(screen.getByRole('checkbox', { name: '직원 선택' }));
    fireEvent.change(input, { target: { value: '작성 중인 실제 결과' } });
    input.focus();
    let finish: ((value: { data: typeof directory; error: null }) => void) | undefined;
    mocks.rpc.mockImplementation((name: string) => name.endsWith('_directory') ? new Promise(resolve => { finish = resolve; }) : Promise.resolve({ data: [], error: null }));
    act(() => { void client.invalidateQueries({ queryKey: ['mygrowth-training'] }); });
    await waitFor(() => expect(client.isFetching()).toBe(1));
    expect(input).toBeEnabled();
    expect(input).toHaveFocus();
    expect(input).toHaveValue('작성 중인 실제 결과');
    expect(screen.getByRole('checkbox', { name: '직원 선택' })).toBeChecked();
    expect(screen.getByRole('button', { name: `${noun} 결과 저장` })).toBeEnabled();
    await act(async () => { finish?.({ data: directory, error: null }); });
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(input).toHaveFocus();
    client.clear();
  });
});