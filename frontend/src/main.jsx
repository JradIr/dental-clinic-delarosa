import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { LogoTransitionProvider } from './context/LogoTransitionContext';
import App from './App';
import AppErrorBoundary from './components/common/AppErrorBoundary';
import ScrollToTop from './components/common/ScrollToTop';
import './index.css';
import './styles/public-pages.css';
import './styles/patient-auth.css';
import './styles/portal-dark.css';
import './styles/staff-auth.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ScrollToTop />
        <AuthProvider>
          <ThemeProvider>
            <LogoTransitionProvider>
              <AppErrorBoundary>
                <App />
              </AppErrorBoundary>
            </LogoTransitionProvider>
          </ThemeProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>
);
