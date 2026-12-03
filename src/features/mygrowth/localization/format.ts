import i18n from '@/i18n';
import type { ReportLevel } from '../screens/timeReport';
const labels = { ko: ['개인','매장(지점)','지역','글로벌'], en: ['Employee','Store','Region','Global'], ja: ['個人','店舗','地域','全体'], 'zh-CN': ['个人','门店','地区','全球'], yue: ['個人','分店','地區','全球'] };
export function reportLabel(level: ReportLevel) { const language = i18n.resolvedLanguage as keyof typeof labels; return (labels[language] ?? labels.ko)[['person','branch','region','global'].indexOf(level)]; }
export function localizedMinutes(minutes: number) { return String(i18n.t('mg.minutes', { n: minutes })); }
