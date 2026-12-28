import { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import AppShell from './components/AppShell';
import ErrorBoundary from './components/ErrorBoundary';
import Login from './pages/Login';
import Register from './pages/Register';
import ResetPassword from './pages/ResetPassword';
import Dashboard from './pages/Dashboard';
import SettingsLayout from './pages/settings/SettingsLayout';
import SettingsCurrency from './pages/settings/SettingsCurrency';
import SettingsAccounts from './pages/settings/SettingsAccounts';
import SettingsCategories from './pages/settings/SettingsCategories';
import SettingsRules from './pages/settings/SettingsRules';
import SettingsTags from './pages/settings/SettingsTags';
import SettingsCards from './pages/settings/SettingsCards';
import SavingPlan from './pages/SavingPlan';
import Debts from './pages/Debts';
import Accounts from './pages/Accounts';
import AccountDetail from './pages/AccountDetail';
import Profile from './pages/Profile';
import ScheduledPayments from './pages/ScheduledPayments';
import Investments from './pages/Investments';
import Budget from './pages/Budget';
import AddTransaction from './pages/AddTransaction';
import GraphicsByCategories from './pages/GraphicsByCategories';
import Cashflow from './pages/Cashflow';
import BudgetDetail from './pages/BudgetDetail';
import UserManager from './pages/UserManager';
import VerifyEmail from './pages/VerifyEmail';
import Unsubscribe from './pages/Unsubscribe';
import useTheme from './hooks/useTheme';
import { Toaster } from './components/ui/sonner';
import PwaUpdatePrompt from './components/PwaUpdatePrompt';
import { CurrencyProvider } from './context/CurrencyProvider';
import { LanguageProvider } from './context/LanguageProvider';
import { isTokenExpired, clearSession } from './utils/session';
import { currentUserId } from './utils/userStorage';
import useInvestmentsAccess from './hooks/useInvestmentsAccess';

// A locally-expired token is treated exactly like a missing one: drop the
// stale session and route to login *before* rendering a screen that would
// only fail its API calls. The server still re-validates every request.
function hasValidSession() {
  const token = localStorage.getItem('token');
  if (isTokenExpired(token)) {
    clearSession();
    return false;
  }
  return true;
}

// Sends a signed-out visit to login, remembering the page it asked for so
// login can bring it back there (e.g. the debt an email linked to).
function ToLogin() {
  const { pathname, search, hash } = useLocation();
  return <Navigate to="/login" replace state={{ from: { pathname, search, hash } }} />;
}

function ProtectedRoute({ children }) {
  if (!hasValidSession()) return <ToLogin />;
  return children;
}

function SuperAdminRoute({ children }) {
  if (!hasValidSession()) return <ToLogin />;
  try {
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (!user?.isSuperAdmin) return <Navigate to="/" replace />;
  } catch {
    return <Navigate to="/" replace />;
  }
  return children;
}

// Investments is a closed beta (Finnhub free plan = personal use): super admins
// and users they granted access. The API enforces it too (403).
function InvestmentsRoute({ children }) {
  const { hasAccess, checking } = useInvestmentsAccess();
  if (!hasValidSession()) return <ToLogin />;
  if (hasAccess) return children;
  if (checking) return null;
  return <Navigate to="/" replace />;
}

// Login, register and similar pages have no navigation.
function PublicFrame({ children }) {
  return <div className="max-w-6xl mx-auto px-4 py-6">{children}</div>;
}

export default function App() {
  const location = useLocation();
  const hideNavbar = [
    '/login',
    '/register',
    '/reset-password',
    '/verify-email',
    '/unsubscribe',
  ].some((path) => location.pathname.startsWith(path));
  const { theme, toggleTheme } = useTheme();
  const Frame = hideNavbar ? PublicFrame : AppShell;

  // Re-key the CurrencyProvider by the authenticated identity. App re-renders on
  // every navigation (useLocation), and login/logout always navigate, so when
  // the user changes this key changes → React remounts the provider, resetting
  // its state from the correct per-user cache and re-syncing from the server.
  // Logged out → 'anon' → resets to the default currency (no cross-user leak).
  const authUserId = currentUserId();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [location.pathname]);

  return (
    <>
      <CurrencyProvider key={authUserId}>
        <LanguageProvider>
          <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
            <Frame theme={theme} onToggleTheme={toggleTheme}>
              <ErrorBoundary key={location.pathname}>
                <Routes>
                  <Route path="/login" element={<Login />} />
                  <Route path="/register" element={<Register />} />
                  <Route path="/reset-password" element={<ResetPassword />} />
                  <Route
                    path="/verify-email/:token"
                    element={<VerifyEmail />}
                  />
                  <Route path="/unsubscribe" element={<Unsubscribe />} />
                  <Route
                    path="/"
                    element={
                      <ProtectedRoute>
                        <Dashboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/transactions"
                    element={<Navigate to="/transactions/add" replace />}
                  />
                  <Route
                    path="/transactions/budget"
                    element={
                      <ProtectedRoute>
                        <Budget />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/transactions/budget/:budgetId"
                    element={
                      <ProtectedRoute>
                        <BudgetDetail />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/transactions/add"
                    element={
                      <ProtectedRoute>
                        <AddTransaction />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/saving-plan"
                    element={<Navigate to="/plans/savings" replace />}
                  />
                  <Route
                    path="/plans"
                    element={<Navigate to="/plans/savings" replace />}
                  />
                  <Route
                    path="/plans/savings"
                    element={
                      <ProtectedRoute>
                        <SavingPlan />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/plans/debts"
                    element={
                      <ProtectedRoute>
                        <Debts />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/plans/accounts"
                    element={
                      <ProtectedRoute>
                        <Accounts />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/plans/accounts/:kind/:id"
                    element={
                      <ProtectedRoute>
                        <AccountDetail />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/plans/scheduled-payments"
                    element={
                      <ProtectedRoute>
                        <ScheduledPayments />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/plans/investments"
                    element={
                      <InvestmentsRoute>
                        <Investments />
                      </InvestmentsRoute>
                    }
                  />
                  <Route
                    path="/graphics"
                    element={<Navigate to="/graphics/categories" replace />}
                  />
                  <Route
                    path="/graphics/cashflow"
                    element={
                      <ProtectedRoute>
                        <Cashflow />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/graphics/categories"
                    element={
                      <ProtectedRoute>
                        <GraphicsByCategories />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/profile"
                    element={
                      <ProtectedRoute>
                        <Profile />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/settings"
                    element={
                      <ProtectedRoute>
                        <SettingsLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route
                      index
                      element={<Navigate to="/settings/currency" replace />}
                    />
                    <Route path="currency" element={<SettingsCurrency />} />
                    <Route path="accounts" element={<SettingsAccounts />} />
                    <Route path="categories" element={<SettingsCategories />} />
                    <Route path="rules" element={<SettingsRules />} />
                    <Route path="tags" element={<SettingsTags />} />
                    <Route path="cards" element={<SettingsCards />} />
                  </Route>
                  <Route
                    path="/admin/users"
                    element={
                      <SuperAdminRoute>
                        <UserManager />
                      </SuperAdminRoute>
                    }
                  />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </ErrorBoundary>
            </Frame>
          </div>
        </LanguageProvider>
      </CurrencyProvider>
      <Toaster />
      <PwaUpdatePrompt />
    </>
  );
}
