import { useLayoutEffect, useRef, useState } from 'react';
import { CalendarDays, Dumbbell, Home, Plus, Settings } from 'lucide-react';
import { haptic } from '../lib/haptics';

export type Tab = 'today' | 'history' | 'train' | 'profile' | 'settings';

interface TabDef {
  id: Tab;
  label: string;
  icon: typeof Home;
}

const LEFT_TABS: TabDef[] = [
  { id: 'today', label: 'Today', icon: Home },
  { id: 'history', label: 'History', icon: CalendarDays },
];

// Profile has no slot of its own (two tabs each side keep the + centred); it opens from
// Settings, so Settings stays highlighted while it is on screen.
const RIGHT_TABS: TabDef[] = [
  { id: 'train', label: 'Train', icon: Dumbbell },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const isActive = (id: Tab, tab: Tab) => tab === id || (id === 'settings' && tab === 'profile');

interface BottomNavProps {
  tab: Tab;
  onChange: (tab: Tab) => void;
  /** Centre + — opens the add-food sheet for the day on screen (today unless on History). */
  onAddFood: () => void;
}

export function BottomNav({ tab, onChange, onAddFood }: BottomNavProps) {
  const navRef = useRef<HTMLElement>(null);
  const [indicatorX, setIndicatorX] = useState<number | null>(null);

  // The sliding indicator is positioned from the active button's measured
  // centre: the centre + slot breaks the equal-slot arithmetic a pure-CSS
  // translate would need. Re-measured on tab change and on resize.
  useLayoutEffect(() => {
    const measure = () => {
      const btn = navRef.current?.querySelector<HTMLElement>('.nav-item.active');
      if (btn) setIndicatorX(btn.offsetLeft + btn.offsetWidth / 2);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [tab]);

  const renderTab = ({ id, label, icon: Icon }: TabDef) => (
    <button
      key={id}
      className={`nav-item${isActive(id, tab) ? ' active' : ''}`}
      onClick={() => {
        if (id !== tab) haptic('light');
        onChange(id);
      }}
      aria-current={isActive(id, tab) ? 'page' : undefined}
      type="button"
    >
      <Icon size={20} strokeWidth={isActive(id, tab) ? 2 : 1.5} />
      <span>{label}</span>
    </button>
  );

  return (
    <nav className="bottom-nav" ref={navRef}>
      {indicatorX !== null && (
        <span className="nav-indicator" style={{ transform: `translateX(${indicatorX}px)` }} aria-hidden="true" />
      )}
      {LEFT_TABS.map(renderTab)}
      <button
        className="nav-add"
        onClick={() => {
          haptic('light');
          onAddFood();
        }}
        aria-label="Add food"
        type="button"
      >
        <span className="nav-add-circle">
          <Plus size={22} />
        </span>
      </button>
      {RIGHT_TABS.map(renderTab)}
    </nav>
  );
}
