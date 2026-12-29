import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation, Navigate } from 'react-router-dom';
import { ToolboxProvider } from './context/ToolboxContext';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import HomePage from './pages/HomePage';
import AllToolsPage from './pages/AllToolsPage';
import CategoryPage from './pages/CategoryPage';
import FavoritesPage from './pages/FavoritesPage';
import RecentPage from './pages/RecentPage';
import ToolDetailPage from './pages/ToolDetailPage';
import SuiteDashboardPage from './pages/SuiteDashboardPage';
import { AboutPage, PrivacyPage, TermsPage, ContactPage } from './pages/StaticPages';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <ToolboxProvider>
      <BrowserRouter>
        <ScrollToTop />
        <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
          <Header />
          <main className="flex-1 w-full">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/suite" element={<SuiteDashboardPage />} />
              <Route path="/all-tools" element={<AllToolsPage />} />
              <Route path="/categories" element={<Navigate to="/all-tools" replace />} />
              <Route path="/network-tools" element={<Navigate to="/category/network-tools" replace />} />
              <Route path="/category/:slug" element={<CategoryPage />} />
              <Route path="/tool/:slug" element={<ToolDetailPage />} />
              <Route path="/tools/:slug" element={<ToolDetailPage />} />
              <Route path="/favorites" element={<FavoritesPage />} />
              <Route path="/recent" element={<RecentPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </BrowserRouter>
    </ToolboxProvider>
  );
}
