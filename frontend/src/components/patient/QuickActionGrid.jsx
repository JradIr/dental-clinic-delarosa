import { Link } from 'react-router-dom';
import {
  FiCalendar,
  FiClipboard,
  FiClock,
  FiCreditCard,
  FiHome,
  FiUser,
} from 'react-icons/fi';

const ICONS = {
  book: FiCalendar,
  calendar: FiCalendar,
  clipboard: FiClipboard,
  clock: FiClock,
  user: FiUser,
  home: FiHome,
  billing: FiCreditCard,
};

export default function QuickActionGrid({ actions }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:gap-2.5 md:grid-cols-2 lg:gap-3">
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
            <span className="max-w-full truncate px-0.5 text-[11px] font-semibold text-clinic-heading sm:text-xs md:text-sm">
              {action.label}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
