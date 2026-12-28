import { useTranslation } from 'react-i18next';
import { useCapabilities } from '../screens/data';
import { QueryState } from '../screens/Shared';

/** 화면 안내용. 실제 권한은 서버 기능이 매번 확인합니다. */
export default function LeaderGuard({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const query = useCapabilities();
  return <QueryState query={query}>{query.data?.learning_leader ? children : <p role="alert" className="py-12">{t('mg.noAccess')}</p>}</QueryState>;
}
