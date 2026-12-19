import { BrowserRouter } from 'react-router-dom';
import { ThemeProvider } from './contexts/ThemeContext';
import { ToastProvider } from './contexts/ToastContext';
import { ErrorBoundary } from './components/feedback/ErrorBoundary';
import { AppRoutes } from './routes/AppRoutes';
import { loadClerk } from './services/clerk-client';
import { installAuthFetch } from './services/session';

// Start loading Clerk as soon as the portal island runs, before the first screen asks for it.
if (typeof window !== 'undefined') {
  installAuthFetch();
  loadClerk().catch((err) => console.warn('[Clerk] Pre-init note:', err.message));
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
