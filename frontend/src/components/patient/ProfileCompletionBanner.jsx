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
        message={`Add your ${missing} to book appointments.`}
      />
      {showLink && (
        <div className="flex justify-start">
          <Link to="/patient/profile" className="text-link text-sm">
            Update profile →
          </Link>
        </div>
      )}
    </div>
  );
}
