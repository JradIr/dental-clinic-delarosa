import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';

export function googleClientId() {
  return String(import.meta.env.VITE_GOOGLE_CLIENT_ID || '')
    .trim()
    .replace(/\/$/, '');
}

export default function GoogleContinueButton({ onSuccess, onError, disabled = false }) {
  const clientId = googleClientId();
  if (!clientId) return null;

  return (
    <div className="patient-auth-google">
      <GoogleOAuthProvider clientId={clientId}>
        <GoogleLogin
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
          theme="outline"
          size="large"
          width="320"
        />
      </GoogleOAuthProvider>
    </div>
  );
}
