import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AdminGrowthScaffold } from './MyGrowthScaffold';

vi.mock('../screens/Workspace', () => ({
  default: () => null,
  StaffGuard: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('./MyGrowthAssignments', () => ({ default: () => <p>지점 담당자 지정 화면</p> }));

function open(path: string) {
  render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/admin/my-growth/*" element={<AdminGrowthScaffold />} />
    <Route path="/trainer/my-growth/*" element={<AdminGrowthScaffold />} />
  </Routes></MemoryRouter>);
}

describe('트레이너 목록 예전 주소', () => {
  it.each([
    '/admin/my-growth/instructors',
    '/trainer/my-growth/instructors',
  ])('%s에서 지점 담당자 지정으로 이동합니다', (path) => {
    open(path);
    expect(screen.getByText('지점 담당자 지정 화면')).toBeInTheDocument();
  });
});
