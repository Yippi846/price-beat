import { Icon, type IconName } from './Icon';

export type Tab = 'find' | 'saved' | 'compare' | 'info';

interface Props {
  tab: Tab;
  onChange: (tab: Tab) => void;
  savedCount: number;
}

const ITEMS: Array<{ id: Tab; label: string; icon: IconName }> = [
  { id: 'find', label: 'Find', icon: 'search' },
  { id: 'saved', label: 'Saved', icon: 'bookmark' },
  { id: 'compare', label: 'Compare', icon: 'compare' },
  { id: 'info', label: 'Info', icon: 'info' },
];

export function BottomNav({ tab, onChange, savedCount }: Props) {
  return (
    <nav className="bottom-nav" aria-label="Main">
      <div className="bottom-nav-inner">
        {ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-item${tab === item.id ? ' active' : ''}`}
            aria-current={tab === item.id ? 'page' : undefined}
            onClick={() => onChange(item.id)}
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
            {item.id === 'saved' && savedCount > 0 && <span className="nav-badge">{savedCount}</span>}
          </button>
        ))}
      </div>
    </nav>
  );
}
