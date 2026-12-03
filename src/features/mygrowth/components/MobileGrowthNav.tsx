import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Home, BookOpen, Users, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { k } from '../uiText';
import { growthDestinations, growthSection, type GrowthSection } from '../screens/mobileNavigation';
const items: { section: GrowthSection; label: string; icon: typeof Home }[] = [
  { section: 'home', label: '홈', icon: Home }, { section: 'learning', label: '학습', icon: BookOpen },
  { section: 'coaching', label: '코칭', icon: Users }, { section: 'feedback', label: '피드백', icon: MessageCircle },
];
export default function MobileGrowthNav() {
  useTranslation();
  const location = useLocation();
  // Lets bottom-pinned form buttons sit above this menu instead of under it.
  useEffect(() => {
    const root = document.documentElement.style;
    root.setProperty('--mg-bottom-nav', 'calc(4rem + env(safe-area-inset-bottom))');
    root.setProperty('--mg-bottom-safe', '0px');
    return () => { root.removeProperty('--mg-bottom-nav'); root.removeProperty('--mg-bottom-safe'); };
  }, []);
  const active = growthSection(location.pathname, location.state?.growthSection);
  return <nav aria-label={k('학습자 하단 메뉴')} className="growth-ui fixed inset-x-0 bottom-0 z-30 grid min-w-0 grid-cols-4 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] lg:hidden">
    {items.map(({ section, label, icon: Icon }) => <Button asChild key={section} variant="ghost" className={`relative h-16 min-w-0 flex-col gap-1 rounded-none px-1 text-xs ${active === section ? 'font-semibold text-primary' : 'text-muted-foreground'}`}>
      <Link to={growthDestinations[section]} aria-current={active === section ? 'page' : undefined}>{active === section && <span aria-hidden="true" className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-primary"/>}<Icon className="h-5 w-5" aria-hidden="true"/><span>{k(label)}</span></Link>
    </Button>)}
  </nav>;
}
