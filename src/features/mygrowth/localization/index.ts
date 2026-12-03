import i18n from '@/i18n';
import resources from './resources.json';
import { teamFilterResources } from './teamFilters';
import { trainingFilterResources } from './trainingFilters';
import { attendanceExportResources } from './attendanceExport';
import { planFilterResources } from './planFilters';
import { resultEntryResources } from './resultEntry';
for (const [language, bundle] of Object.entries(resources)) i18n.addResourceBundle(language, 'growthUi', bundle, true, false);
for (const [language, bundle] of Object.entries(teamFilterResources)) i18n.addResourceBundle(language, 'growthUi', bundle, true, false);
for (const [language, bundle] of Object.entries(trainingFilterResources)) i18n.addResourceBundle(language, 'growthUi', bundle, true, false);
for (const [language, bundle] of Object.entries(attendanceExportResources)) i18n.addResourceBundle(language, 'growthUi', bundle, true, false);
for (const [language, bundle] of Object.entries(planFilterResources)) i18n.addResourceBundle(language, 'growthUi', bundle, true, false);
for (const [language, bundle] of Object.entries(resultEntryResources)) i18n.addResourceBundle(language, 'growthUi', bundle, true, false);
export function growthText(key: string) { return String(i18n.t(key, { ns: 'growthUi', keySeparator: false, defaultValue: key })); }
export function growthDate(value: string) { return new Date(value).toLocaleString(i18n.language === 'yue' ? 'zh-HK' : i18n.language, { timeZone: 'Asia/Seoul' }); }
