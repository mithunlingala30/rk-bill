import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Toast } from './components/ui';
import CookieBanner from './components/CookieBanner';
import Gate, { Splash } from './auth/Gate';
import { NotFoundPage, PrivacyPage, TermsPage } from './site/Legal';

const Landing = lazy(() => import('./site/Landing'));
const Login = lazy(() => import('./auth/Login'));
const Shell = lazy(() => import('./AppShell'));

export default function App() {
  return (
    <>
      <Suspense fallback={<Splash text="" />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/app/*" element={<Gate><Shell /></Gate>} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
      <CookieBanner />
      <Toast />
    </>
  );
}
