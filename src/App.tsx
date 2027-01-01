import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import TermsNotice from "@/components/TermsNotice";
import { FreeRunProvider } from "@/hooks/useFreeRun";
import Index from "./pages/Index";
import AccountPage from "./pages/AccountPage";
import AuthPage from "./pages/AuthPage";
import AdminPage from "./pages/AdminPage";
import NotFound from "./pages/NotFound";
import ContactPage from "./pages/ContactPage";
import PrivacyPage from "./pages/PrivacyPage";
import TermsPage from "./pages/TermsPage";
import LandingPage from "./pages/LandingPage";
import ToolsPage from "./pages/ToolsPage";
import GuidesIndexPage from "./pages/GuidesIndexPage";
import GuidePage from "./pages/GuidePage";
import ReferralsPage from "./pages/ReferralsPage";
import SharePage from "./pages/SharePage";
import StudyToolPage from "./pages/StudyToolPage";
import { AUTH_ENABLED, SALES_UI_ENABLED } from "@/lib/feature-flags";
import PricingPage from "./pages/PricingPage";

const queryClient = new QueryClient();

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { loading } = useAuth();
  if (!AUTH_ENABLED) return <>{children}</>;
  if (loading) return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="text-primary animate-pulse text-sm font-mono">Loading...</div>
    </div>
  );
  return <>{children}</>;
};

const AuthRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/app" replace />;
  return <>{children}</>;
};

const AppRoutes = () => (
  <Routes>
    <Route path="/auth" element={<Navigate to="/login" replace />} />
    <Route path="/login" element={AUTH_ENABLED ? <AuthRoute><AuthPage /></AuthRoute> : <Navigate to="/app" replace />} />
    <Route path="/account" element={AUTH_ENABLED ? <AccountPage /> : <Navigate to="/app" replace />} />
    <Route path="/admin" element={<AdminPage />} />
    <Route path="/pricing" element={SALES_UI_ENABLED ? <PricingPage /> : <Navigate to="/" replace />} />
    <Route path="/contact" element={<ContactPage />} />
    <Route path="/privacy" element={<PrivacyPage />} />
    <Route path="/terms" element={<TermsPage />} />
    <Route path="/tools" element={<ToolsPage />} />
    <Route path="/tools/:slug" element={<StudyToolPage />} />
    <Route path="/guides" element={<GuidesIndexPage />} />
    <Route path="/guides/:slug" element={<GuidePage />} />
    <Route path="/referrals" element={<ReferralsPage />} />
    <Route path="/share" element={<SharePage />} />
    <Route path="/app" element={<ProtectedRoute><Index /></ProtectedRoute>} />
    <Route path="/" element={<LandingPage />} />
    <Route path="*" element={<NotFound />} />
  </Routes>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <AuthProvider>
        <FreeRunProvider>
          <BrowserRouter>
            <TermsNotice />
            <AppRoutes />
          </BrowserRouter>
        </FreeRunProvider>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
