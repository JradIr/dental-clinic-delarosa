import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';
import { useTheme } from '../../../hooks/useTheme';

export function googleClientId() {
  return String(import.meta.env.VITE_GOOGLE_CLIENT_ID || '')
    .trim()
    .replace(/\/$/, '');
}

export default function GoogleContinueButton({ onSuccess, onError, disabled = false }) {
  const { theme } = useTheme();
  const clientId = googleClientId();
  if (!clientId) return null;

  return (
    <div className="patient-auth-google">
      <GoogleOAuthProvider clientId={clientId}>
        <GoogleLogin
          key={theme}
          onSuccess={(response) => {
            if (disabled) return;
            const credential = response?.credential;
            if (!credential) {
              onError?.();
              return;
            }
            onSuccess(credential);
          }}
          onError={() => onError?.()}
          text="continue_with"
          shape="rectangular"
          theme={theme === 'dark' ? 'filled_black' : 'outline'}
          size="large"
          width="320"
        />
      </GoogleOAuthProvider>
    </div>
  );
}
