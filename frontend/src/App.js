import React from 'react';
import 'bootstrap/dist/css/bootstrap.min.css';
import { BrowserRouter as Router, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { ThemeProvider } from './contexts/ThemeContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import AppShell from './components/layout/AppShell';
import HomePage from './components/pages/HomePage';
import DashboardPage from './components/pages/DashboardPage';
import ApplicationsListPage from './components/pages/ApplicationsListPage';
import NewApplicationPage from './components/pages/NewApplicationPage';
import ApplicationDetailPage from './components/pages/ApplicationDetailPage';
import CertificatesPage from './components/pages/CertificatesPage';
import RegionsOfficesPage from './components/pages/RegionsOfficesPage';
import UsersRolesPage from './components/pages/UsersRolesPage';
import ReportsAnalyticsPage from './components/pages/ReportsAnalyticsPage';
import AuditLogsPage from './components/pages/AuditLogsPage';
import SystemSettingsPage from './components/pages/SystemSettingsPage';
import NotificationsPage from './components/pages/NotificationsPage';
import Login from './components/auth/Login';
import RegisterWithLocation from './components/auth/RegisterWithLocation';
import ForgotPasswordPage from './components/auth/ForgotPasswordPage';
import ResetPasswordPage from './components/auth/ResetPasswordPage';
import AccessDeniedPage from './components/auth/AccessDeniedPage';
import UserProfile from './components/common/UserProfile';
import VerifyCertificate from './components/verification/VerifyCertificate';
import TaxCalculator from './components/tax/TaxCalculator';
import TaxPredictionDashboard from './components/tax/TaxPredictionDashboard';
import PaymentHistory from './components/tax/PaymentHistory';
import TaxDeadlines from './components/tax/TaxDeadlines';
import TaxPaymentPage from './components/tax/TaxPaymentPage';
import TaxpayerFinancialDashboard from './components/tax/TaxpayerFinancialDashboard';
import EnhancedTaxpayerDashboard from './components/tax/EnhancedTaxpayerDashboard';
import StampManagement from './components/admin/StampManagement';
import NotFoundPage from './components/NotFoundPage';

function ProtectedRoute({ children, anyPermissions = null }) {
  const { user, loading, hasAnyPermission } = useAuth();

  if (loading) {
    return (
      <div className="py-5 text-center" style={{ color: 'var(--text-muted)' }}>
        <div className="spinner-border spinner-border-sm me-2" role="status" />
        <span>Loading session...</span>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (anyPermissions?.length && !hasAnyPermission(...anyPermissions)) {
    return <Navigate to="/access-denied" replace />;
  }

  return children;
}

function ProtectedPage({ children, permissions }) {
  return (
    <ProtectedRoute anyPermissions={permissions}>
      {children}
    </ProtectedRoute>
  );
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? <Navigate to="/dashboard" replace /> : <HomePage />;
}

function ApplicationRedirect() {
  const { id, applicationId } = useParams();
  const targetId = id || applicationId;
  return <Navigate to={targetId ? `/applications/${encodeURIComponent(targetId)}` : '/applications'} replace />;
}

function AppRoutes() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<HomeRedirect />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<RegisterWithLocation />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/access-denied" element={<AccessDeniedPage />} />
        <Route path="/verify-certificate" element={<VerifyCertificate />} />
        <Route path="/verify-certificate/:certificateNumber" element={<VerifyCertificate />} />

        <Route path="/dashboard" element={<ProtectedPage><DashboardPage /></ProtectedPage>} />
        <Route path="/applications" element={<ProtectedPage permissions={['applications:view_scoped', 'applications:view_own']}><ApplicationsListPage /></ProtectedPage>} />
        <Route path="/applications/new" element={<ProtectedPage permissions={['applications:create']}><NewApplicationPage /></ProtectedPage>} />
        <Route path="/applications/:id" element={<ProtectedPage permissions={['applications:view_scoped', 'applications:view_own']}><ApplicationDetailPage /></ProtectedPage>} />
        <Route path="/tcc/apply" element={<Navigate to="/applications/new" replace />} />
        <Route path="/apply-tcc" element={<Navigate to="/applications/new" replace />} />
        <Route path="/certificates" element={<ProtectedPage permissions={['certificates:view']}><CertificatesPage /></ProtectedPage>} />
        <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><UserProfile /></ProtectedRoute>} />
        <Route path="/regions-offices" element={<ProtectedPage permissions={['regions:view']}><RegionsOfficesPage /></ProtectedPage>} />
        <Route path="/users-roles" element={<ProtectedPage permissions={['users:view']}><UsersRolesPage /></ProtectedPage>} />
        <Route path="/reports" element={<ProtectedPage permissions={['reports:view']}><ReportsAnalyticsPage /></ProtectedPage>} />
        <Route path="/audit-logs" element={<ProtectedPage permissions={['audit_logs:view']}><AuditLogsPage /></ProtectedPage>} />
        <Route path="/settings" element={<ProtectedPage permissions={['settings:manage']}><SystemSettingsPage /></ProtectedPage>} />

        <Route path="/tax/calculator" element={<ProtectedRoute><TaxCalculator /></ProtectedRoute>} />
        <Route path="/tax/predict" element={<ProtectedRoute><TaxPredictionDashboard /></ProtectedRoute>} />
        <Route path="/tax/history" element={<ProtectedRoute><PaymentHistory /></ProtectedRoute>} />
        <Route path="/tax/deadlines" element={<ProtectedRoute><TaxDeadlines /></ProtectedRoute>} />
        <Route path="/tax/pay/current" element={<ProtectedRoute><TaxPaymentPage /></ProtectedRoute>} />
        <Route path="/tax/pay/:taxTypeId" element={<Navigate to="/tax/pay/current" replace />} />
        <Route path="/tax/dashboard" element={<ProtectedRoute><EnhancedTaxpayerDashboard /></ProtectedRoute>} />
        <Route path="/tax/financial-dashboard" element={<ProtectedRoute><TaxpayerFinancialDashboard /></ProtectedRoute>} />
        <Route path="/stamp-management" element={<ProtectedRoute><StampManagement /></ProtectedRoute>} />

        <Route path="/admin/dashboard" element={<Navigate to="/dashboard" replace />} />
        <Route path="/admin/regions" element={<Navigate to="/regions-offices" replace />} />
        <Route path="/admin/towns" element={<Navigate to="/regions-offices" replace />} />
        <Route path="/admin/users" element={<Navigate to="/users-roles" replace />} />
        <Route path="/admin/settings" element={<Navigate to="/settings" replace />} />
        <Route path="/admin/reports" element={<Navigate to="/reports" replace />} />
        <Route path="/regional/dashboard" element={<Navigate to="/dashboard" replace />} />
        <Route path="/regional/towns" element={<Navigate to="/regions-offices" replace />} />
        <Route path="/regional/admins" element={<Navigate to="/users-roles" replace />} />
        <Route path="/regional/reports" element={<Navigate to="/reports" replace />} />
        <Route path="/regional/performance" element={<Navigate to="/reports" replace />} />
        <Route path="/regional/tax-types" element={<Navigate to="/regions-offices" replace />} />
        <Route path="/regional/town-management" element={<Navigate to="/regions-offices" replace />} />
        <Route path="/town/dashboard" element={<Navigate to="/dashboard" replace />} />
        <Route path="/town/statistics" element={<Navigate to="/reports" replace />} />
        <Route path="/town/reports" element={<Navigate to="/reports" replace />} />
        <Route path="/town/tax-manager" element={<Navigate to="/applications" replace />} />
        <Route path="/town/tax-types" element={<Navigate to="/regions-offices" replace />} />
        <Route path="/town/receipt-review" element={<Navigate to="/applications" replace />} />
        <Route path="/town/receipt-review/:paymentId" element={<Navigate to="/applications" replace />} />
        <Route path="/town/tcc-review" element={<Navigate to="/applications" replace />} />
        <Route path="/town/tcc-review/:applicationId" element={<ProtectedRoute><ApplicationRedirect /></ProtectedRoute>} />
        <Route path="/town-admin/tcc-review" element={<Navigate to="/applications" replace />} />
        <Route path="/town-admin/tcc-review/:applicationId" element={<ProtectedRoute><ApplicationRedirect /></ProtectedRoute>} />
        <Route path="/staff-dashboard" element={<Navigate to="/dashboard" replace />} />
        <Route path="/staff/applications/:id" element={<ProtectedRoute><ApplicationRedirect /></ProtectedRoute>} />
        <Route path="/staff/receipt-review" element={<Navigate to="/applications" replace />} />
        <Route path="/staff/receipt-review/:paymentId" element={<Navigate to="/applications" replace />} />
        <Route path="/staff/tcc-review/:applicationId" element={<ProtectedRoute><ApplicationRedirect /></ProtectedRoute>} />
        <Route path="/taxpayer/initial-submission" element={<Navigate to="/profile" replace />} />
        <Route path="/taxpayer/pending-verification" element={<Navigate to="/dashboard" replace />} />
        <Route path="/verify/test" element={<Navigate to="/verify-certificate" replace />} />
        <Route path="/my-tcc-applications" element={<Navigate to="/applications" replace />} />
        <Route path="/tcc/application/:id" element={<Navigate to="/applications" replace />} />
        <Route path="/tcc/certificate/:id" element={<Navigate to="/certificates" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AppShell>
  );
}

function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <Router>
            <AppRoutes />
          </Router>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;
