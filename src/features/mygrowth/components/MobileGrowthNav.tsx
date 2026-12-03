import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, BookOpen, Users, ClipboardCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { growthDestinations, growthSection, type GrowthSection } from '../screens/mobileNavigation';
const items: { section: GrowthSection; label: string; icon: typeof Home }[] = [
  { section: 'home', label: '홈', icon: Home }, { section: 'learning', label: '학습', icon: BookOpen },
  { section: 'coaching', label: '코칭', icon: Users }, { section: 'followup', label: '후속 확인', icon: ClipboardCheck },
];
export default function MobileGrowthNav() {
  const location = useLocation();
  // Lets bottom-pinned form buttons sit above this menu instead of under it.
  useEffect(() => {
    const root = document.documentElement.style;
    root.setProperty('--mg-bottom-nav', 'calc(4rem + env(safe-area-inset-bottom))');
    root.setProperty('--mg-bottom-safe', '0px');
    return () => { root.removeProperty('--mg-bottom-nav'); root.removeProperty('--mg-bottom-safe'); };
  }, []);
  const active = growthSection(location.pathname, location.state?.growthSection);
  return <nav aria-label="학습자 하단 메뉴" className="growth-ui fixed inset-x-0 bottom-0 z-30 grid min-w-0 grid-cols-4 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] lg:hidden">
    {items.map(({ section, label, icon: Icon }) => <Button asChild key={section} variant="ghost" className={`h-16 min-w-0 flex-col gap-1 rounded-none px-1 text-xs ${active === section ? 'text-primary' : 'text-muted-foreground'}`}>
      <Link to={growthDestinations[section]} aria-current={active === section ? 'page' : undefined}><Icon className="h-5 w-5" aria-hidden="true"/><span>{label}</span></Link>
    </Button>)}
  </nav>;
}