import { Link } from 'react-router-dom';
import { FaCalendarCheck, FaCheck, FaHeartbeat, FaSmile, FaTooth } from 'react-icons/fa';
import { SERVICE_GROUPS } from '../../config/publicContent';
import { useAuth } from '../../hooks/useAuth';

const GROUP_ICONS = {
  preventive: FaTooth,
  restorative: FaHeartbeat,
  cosmetic: FaSmile,
};

export default function ServicesPage() {
  const { isAuthenticated } = useAuth();
  const bookPath = isAuthenticated ? '/patient/book' : '/login';

  return (
    <main className="public-container public-inner-page">
      <header className="public-page-header">
        <h1>
          Our <span>services</span>
        </h1>
        <p>Clear care options for every smile — explained with kindness.</p>
      </header>

      <div className="public-services-page">
        {SERVICE_GROUPS.map((group) => {
          const Icon = GROUP_ICONS[group.id] || FaTooth;
          return (
            <section key={group.id} className="public-card public-services-page__card">
              <div className="public-card-title">
                <Icon aria-hidden />
                {group.title}
              </div>
              <p className="public-prose">{group.description}</p>
              <ul className="public-service-list">
                {group.items.map((item) => (
                  <li key={item} className="public-service-item">
                    <FaCheck aria-hidden />
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <div className="public-page-cta">
        <p>Ready to book a visit?</p>
        <Link to={bookPath} className="public-btn public-btn-primary">
          <FaCalendarCheck aria-hidden />
          Book appointment
        </Link>
      </div>
    </main>
  );
}
