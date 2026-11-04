import { useRef } from 'react';
import { GoogleOAuthProvider, useGoogleLogin, useGoogleOAuth } from '@react-oauth/google';
import { useTheme } from '../../../hooks/useTheme';

export const GOOGLE_SCRIPT_LOAD_ERROR = 'Google sign-in could not load. Use email and password.';

export function googleClientId() {
  return String(import.meta.env.VITE_GOOGLE_CLIENT_ID || '')
    .trim()
    .replace(/\/$/, '');
}

function GoogleGIcon() {
  return (
    <svg
      className="patient-auth-google-g"
      viewBox="0 0 48 48"
      width="18"
      height="18"
      aria-hidden
    >
      <path
        fill="#FFC107"
        d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"
      />
      <path
        fill="#FF3D00"
        d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571l6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"
      />
    </svg>
  );
}

function GoogleContinueInner({ onSuccess, onError, disabled = false }) {
  const { theme } = useTheme();
  const { scriptLoadedSuccessfully } = useGoogleOAuth();
  const callbacks = useRef({ onSuccess, onError, disabled });
  callbacks.current = { onSuccess, onError, disabled };

  const startPopup = useGoogleLogin({
    flow: 'implicit',
    ux_mode: 'popup',
    scope: 'openid email profile',
    onSuccess: (tokenResponse) => {
      if (callbacks.current.disabled) return;
      const accessToken = tokenResponse?.access_token;
      if (!accessToken) {
        callbacks.current.onError?.();
        return;
      }
      callbacks.current.onSuccess(accessToken);
    },
    onError: () => {
      if (!callbacks.current.disabled) callbacks.current.onError?.();
    },
    onNonOAuthError: () => {
      if (!callbacks.current.disabled) callbacks.current.onError?.();
    },
  });

  const handleClick = () => {
    if (disabled) return;
    if (!scriptLoadedSuccessfully || !window.google?.accounts?.oauth2) {
      onError?.(GOOGLE_SCRIPT_LOAD_ERROR);
      return;
    }
    startPopup();
  };

  return (
    <button
      key={theme}
      type="button"
      className="patient-auth-btn patient-auth-google-btn"
      onClick={handleClick}
      disabled={disabled}
    >
      <GoogleGIcon />
      Continue with Google
    </button>
  );
}

export default function GoogleContinueButton({ onSuccess, onError, disabled = false }) {
  const clientId = googleClientId();
  if (!clientId) return null;

  return (
    <div className="patient-auth-google">
      <GoogleOAuthProvider clientId={clientId}>
        <GoogleContinueInner onSuccess={onSuccess} onError={onError} disabled={disabled} />
      </GoogleOAuthProvider>
    </div>
  );
}
