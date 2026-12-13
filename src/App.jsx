import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ScrollToTop from './components/ScrollToTop';

// Direct Page Imports for Instant, Zero-Latency Transitions (No Loading Spinners)
import FluxoraHomePage from './pages/FluxoraHomePage';
import ServiceDetailPage from './pages/ServiceDetailPage';
import FlowPeoplePage from './pages/FlowPeoplePage';
import FluxGetPage from './pages/FluxGetPage';
import LandingHubPage from './pages/LandingHubPage';
import PrivacyPolicyPage from './pages/PrivacyPolicyPage';
import TermsPage from './pages/TermsPage';
import AboutPage from './pages/AboutPage';
import HowItWorksPage from './pages/HowItWorksPage';
import AnnouncementsPage from './pages/AnnouncementsPage';
import FaqPage from './pages/FaqPage';
import AboutFluxoraPage from './pages/AboutFluxoraPage';
import WhoItsForPage from './pages/WhoItsForPage';
import AdminPage from './pages/AdminPage';
import VaultPage from './pages/VaultPage';
import VaultResourcePage from './pages/VaultResourcePage';
import VaultLearnPage from './pages/VaultLearnPage';
import VaultLessonPage from './pages/VaultLessonPage';
import VaultAdminLoginPage from './pages/VaultAdminLoginPage';
import VaultAdminPage from './pages/VaultAdminPage';
import VaultCoursesPage from './pages/VaultCoursesPage';
import VaultCourseDetailPage from './pages/VaultCourseDetailPage';
import VaultMyLearningPage from './pages/VaultMyLearningPage';
import VaultMyProjectsPage from './pages/VaultMyProjectsPage';
import VaultMyCertificatesPage from './pages/VaultMyCertificatesPage';
import VaultProfilePage from './pages/VaultProfilePage';
import VerifyCertificatePage from './pages/VerifyCertificatePage';

function AppLayout() {
  const location = useLocation();
  const isAdminRoute =
    location.pathname.startsWith('/admin') || location.pathname.startsWith('/vault/admin');

  return (
    <div className={`${!isAdminRoute ? 'fx-public-dark bg-[#08090a] text-[#f4f5f8]' : ''} min-h-screen flex flex-col justify-between selection:bg-[#7c6cff] selection:text-white`}>
      {!isAdminRoute && <Navbar />}
      <main className="flex-1">
        <Routes>
          {/* Main Experience Routes */}
          <Route path="/" element={<FluxoraHomePage />} />
          <Route path="/services/:slug" element={<ServiceDetailPage />} />
          <Route path="/flowpeople" element={<FlowPeoplePage />} />
          <Route path="/fluxget" element={<FluxGetPage />} />
          <Route path="/flowpeople-hub" element={<LandingHubPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/gps-attendance" element={<Navigate to="/flowpeople#gps" replace />} />
          <Route path="/biometric-attendance" element={<Navigate to="/flowpeople#biometric" replace />} />
          <Route path="/pricing" element={<Navigate to="/flowpeople#pricing" replace />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/terms-and-conditions" element={<TermsPage />} />

          {/* Product & Company Expansion Routes */}
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/features" element={<Navigate to="/flowpeople#features" replace />} />
          <Route path="/announcements" element={<AnnouncementsPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/about-fluxora" element={<AboutFluxoraPage />} />
          <Route path="/who-its-for" element={<WhoItsForPage />} />
          <Route path="/contact" element={<Navigate to="/#contact" replace />} />

          {/* Fluxora Vault & Academy */}
          <Route path="/vault" element={<VaultPage />} />
          <Route path="/vault/resource/:slug" element={<VaultResourcePage />} />
          <Route path="/vault/learn" element={<VaultLearnPage />} />
          <Route path="/vault/learn/:slug" element={<VaultLessonPage />} />
          <Route path="/vault/courses" element={<VaultCoursesPage />} />
          <Route path="/vault/courses/:slug" element={<VaultCourseDetailPage />} />
          <Route path="/vault/my-learning" element={<VaultMyLearningPage />} />
          <Route path="/vault/my-learning/:slug" element={<VaultMyLearningPage />} />
          <Route path="/vault/my-projects" element={<VaultMyProjectsPage />} />
          <Route path="/vault/my-certificates" element={<VaultMyCertificatesPage />} />
          <Route path="/vault/profile" element={<VaultProfilePage />} />
          <Route path="/verify/:verificationToken" element={<VerifyCertificatePage />} />
          <Route path="/vault/admin/login" element={<VaultAdminLoginPage />} />
          <Route path="/vault/admin" element={<VaultAdminPage />} />

          {/* Secure Admin Operations Suite */}
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin/login" element={<AdminPage />} />
          <Route path="/admin/dashboard" element={<AdminPage />} />

          {/* Legacy .html Aliases & Redirects to Prevent Any Broken Links */}
          <Route path="/index.html" element={<Navigate to="/" replace />} />
          <Route path="/flowpeople_v8.html" element={<Navigate to="/flowpeople#biometric" replace />} />
          <Route path="/gps-attendance.html" element={<Navigate to="/flowpeople#gps" replace />} />
          <Route path="/biometric-attendance.html" element={<Navigate to="/flowpeople#biometric" replace />} />
          <Route path="/pricing.html" element={<Navigate to="/flowpeople#pricing" replace />} />
          <Route path="/about.html" element={<Navigate to="/about" replace />} />
          <Route path="/about-fluxora.html" element={<Navigate to="/about-fluxora" replace />} />
          <Route path="/how-it-works.html" element={<Navigate to="/how-it-works" replace />} />
          <Route path="/features.html" element={<Navigate to="/flowpeople#features" replace />} />
          <Route path="/announcements.html" element={<Navigate to="/announcements" replace />} />
          <Route path="/faq.html" element={<Navigate to="/faq" replace />} />
          <Route path="/who-its-for.html" element={<Navigate to="/who-its-for" replace />} />
          <Route path="/contact.html" element={<Navigate to="/#contact" replace />} />
          <Route path="/admin.html" element={<Navigate to="/admin" replace />} />
          <Route path="/privacy.html" element={<Navigate to="/privacy" replace />} />
          <Route path="/terms.html" element={<Navigate to="/terms" replace />} />

          {/* Catch-all fallback redirect to hub */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {!isAdminRoute && <Footer />}
    </div>
  );
}

export default function App() {
  useEffect(() => {
    try {
      const saved = localStorage.getItem('fluxora_theme');
      document.documentElement.dataset.theme = saved === 'dark' ? 'dark' : 'light';
    } catch {
      document.documentElement.dataset.theme = 'light';
    }
  }, []);

  return (
    <BrowserRouter>
      <ScrollToTop />
      <AppLayout />
      <Analytics mode="production" />
    </BrowserRouter>
  );
}
