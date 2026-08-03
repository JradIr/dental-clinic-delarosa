import { Link } from 'react-router-dom';
import {
  FiCalendar,
  FiClipboard,
  FiClock,
  FiCreditCard,
  FiHome,
  FiPlusCircle,
  FiUsers,
} from 'react-icons/fi';

const ICONS = {
  book: FiPlusCircle,
  calendar: FiCalendar,
  clipboard: FiClipboard,
  clock: FiClock,
  dentists: FiUsers,
  user: FiUsers,
  home: FiHome,
  billing: FiCreditCard,
};

export default function QuickActionGrid({ actions, columns = 'auto' }) {
  const gridClass =
    columns === 4 ? 'quick-action-grid quick-action-grid--four' : 'quick-action-grid';

  return (
    <div className={gridClass}>
      {actions.map((action) => {
        const Icon = ICONS[action.icon] || FiHome;
        return (
          <Link
            key={action.path}
            to={action.path}
            className="quick-action touch-manipulation"
          >
            <span className="quick-action__icon">
              <Icon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden />
            </span>
            <span className="quick-action__label">{action.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
