import PatientNotice from './PatientNotice';
import {
  formatMissingProfileFields,
  needsProfileCompletion,
} from '../../utils/patientDemographics';

export default function ProfileCompletionBanner({ user }) {
  if (!needsProfileCompletion(user)) return null;

  const missing = formatMissingProfileFields(user);

  return (
    <PatientNotice
      variant="warning"
      title="Profile incomplete"
      message={`Add your ${missing} before booking.`}
      action={{ to: '/patient/profile', label: 'Update profile' }}
    />
  );
}
