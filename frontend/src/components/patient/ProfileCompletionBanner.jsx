import { Link } from 'react-router-dom';
import AlertBanner from '../common/AlertBanner';
import {
  formatMissingProfileFields,
  needsProfileCompletion,
} from '../../utils/patientDemographics';

export default function ProfileCompletionBanner({ user, showLink = true }) {
  if (!needsProfileCompletion(user)) return null;

  const missing = formatMissingProfileFields(user);

  return (
    <div className="space-y-2">
      <AlertBanner
        variant="warning"
        message={`Please complete your personal information to book appointments. Add your ${missing}.`}
      />
      {showLink && (
        <Link to="/patient/profile" className="text-sm text-clinic-500 hover:text-clinic-700">
          Complete profile →
        </Link>
      )}
    </div>
  );
}
