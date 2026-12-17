import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { StudioProvider } from './context/StudioContext';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { ServicesPage } from './pages/ServicesPage';
import { GalleryPage } from './pages/GalleryPage';
import { ReviewsPage } from './pages/ReviewsPage';
import { InquiryPage } from './pages/InquiryPage';
import { RegisterPage } from './pages/RegisterPage';
import { LoginPage } from './pages/LoginPage';
import { AccountPage } from './pages/AccountPage';
import { ContactPage } from './pages/ContactPage';
import {
  CustomCmsPage,
  PhotoConsentPage,
  PrivacyPolicyPage,
  TermsPage,
} from './pages/LegalPages';
import { AdminPortalPage } from './pages/AdminPortalPage';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FBF4F1] text-[#22181C] flex items-center justify-center p-6">
          <div className="max-w-md bg-white border border-[#4A1F33]/20 rounded-lg p-6 space-y-3">
            <h1 className="font-display text-2xl text-[#4A1F33]">
              Something went wrong
            </h1>
            <p className="text-xs text-[#5B4A51] break-words">
              {this.state.message || 'Please refresh the page to continue.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-[#4A1F33] text-[#FBF4F1] text-xs rounded-md"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <StudioProvider>
        <BrowserRouter>
          <Routes>
            {/* Hidden Admin URL (no links anywhere on public pages) */}
            <Route path="/studio-portal" element={<AdminPortalPage />} />

            {/* Public & Client Routes */}
            <Route
              path="*"
              element={
                <Layout>
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/about" element={<AboutPage />} />
                    <Route path="/services" element={<ServicesPage />} />
                    <Route path="/gallery" element={<GalleryPage />} />
                    <Route path="/reviews" element={<ReviewsPage />} />
                    <Route path="/inquiry" element={<InquiryPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/account" element={<AccountPage />} />
                    <Route path="/contact" element={<ContactPage />} />
                    <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
                    <Route path="/terms" element={<TermsPage />} />
                    <Route path="/photo-consent" element={<PhotoConsentPage />} />
                    <Route path="/p/:slug" element={<CustomCmsPage />} />
                    <Route path="*" element={<HomePage />} />
                  </Routes>
                </Layout>
              }
            />
          </Routes>
        </BrowserRouter>
      </StudioProvider>
    </AppErrorBoundary>
  );
}
