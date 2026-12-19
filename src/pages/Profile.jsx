import { useEffect, useState, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../api';
import Button from '../components/ui/button';
import Input from '../components/ui/input';
import Alert from '../components/ui/alert';
import Switch from '../components/ui/switch';
import TwoFactorSection from '../components/profile/TwoFactorSection';
import SharingSection from '../components/profile/SharingSection';
import { cn } from '../lib/utils';
import { intlLocale } from '../utils/dateLocale';
import { translateServerError } from '../utils/serverError';
import { avatarColor, userInitials } from '../utils/avatar';

// ── Inline field wrapper ───────────────────────────────────────────────────────
function Field({ label, htmlFor, error, hint, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={htmlFor}
        className="text-xs font-semibold uppercase tracking-widest text-gray-500 dark:text-gray-400"
      >
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-[11px] text-rose-500 font-medium">{error}</p>
      ) : hint ? (
        <p className="text-[11px] text-gray-400">{hint}</p>
      ) : null}
    </div>
  );
}

// ── Password strength meter ───────────────────────────────────────────────────
function PasswordStrength({ password }) {
  const { t } = useTranslation();
  const score = useMemo(() => {
    if (!password) return 0;
    let s = 0;
    if (password.length >= 8) s++;
    if (/[A-Z]/.test(password)) s++;
    if (/[a-z]/.test(password)) s++;
    if (/\d/.test(password)) s++;
    if (/[^A-Za-z0-9]/.test(password)) s++;
    return s;
  }, [password]);

  if (!password) return null;

  const labels = [
    t('profile.strengthTooWeak'),
    t('profile.strengthWeak'),
    t('profile.strengthFair'),
    t('profile.strengthGood'),
    t('profile.strengthStrong'),
  ];
  const colors = [
    'bg-rose-500',
    'bg-orange-400',
    'bg-amber-400',
    'bg-emerald-400',
    'bg-emerald-500',
  ];
  const textColors = [
    'text-rose-500',
    'text-orange-400',
    'text-amber-500',
    'text-emerald-500',
    'text-emerald-600',
  ];

  return (
    <div className="space-y-1.5 mt-1">
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className={cn(
              'h-1 flex-1 rounded-full transition-all duration-300',
              i <= score ? colors[score - 1] : 'bg-gray-200 dark:bg-slate-700',
            )}
          />
        ))}
      </div>
      <p
        className={cn(
          'text-[11px] font-semibold',
          textColors[score - 1] ?? 'text-gray-400',
        )}
      >
        {labels[score - 1] ?? ''}
      </p>
    </div>
  );
}

// ── Avatar initials ───────────────────────────────────────────────────────────
// Same identity color as the navbar avatar, with a subtle depth gradient.
function Avatar({ name, size = 'lg' }) {
  const color = avatarColor(name || '');
  const initials = userInitials(name || '?') || '?';
  return (
    <div
      className={cn(
        'rounded-full flex items-center justify-center font-bold select-none shadow-lg text-white',
        size === 'lg' ? 'w-20 h-20 text-2xl' : 'w-10 h-10 text-sm',
      )}
      style={{
        background: `linear-gradient(135deg, color-mix(in srgb, ${color} 80%, white), ${color} 60%, color-mix(in srgb, ${color} 75%, black))`,
      }}
      aria-hidden
    >
      {initials}
    </div>
  );
}

// ── Section card ─────────────────────────────────────────────────────────────
function Card({ icon, title, subtitle, accent, children }) {
  return (
    <section className="bg-white dark:bg-slate-900 rounded-2xl border border-[var(--border)] shadow-sm overflow-hidden">
      <div className="px-6 pt-5 pb-4 border-b border-[var(--border)] flex items-center gap-3">
        <span
          className="flex items-center justify-center w-9 h-9 rounded-xl text-lg flex-shrink-0"
          style={
            accent
              ? { background: `${accent}18`, border: `1px solid ${accent}2e` }
              : undefined
          }
        >
          {icon}
        </span>
        <div>
          <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
          {subtitle && (
            <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>
      <div className="px-6 py-5">{children}</div>
    </section>
  );
}

// ── Stat item ─────────────────────────────────────────────────────────────────
function StatRow({ label, value }) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-[var(--border)] last:border-0">
      <span className="text-xs font-semibold uppercase tracking-widest text-gray-400">
        {label}
      </span>
      <span className="text-sm font-medium text-gray-800 dark:text-gray-100 tabular-nums">
        {value || '—'}
      </span>
    </div>
  );
}

// ── Eye toggle icon ───────────────────────────────────────────────────────────
function EyeIcon({ open }) {
  return open ? (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ) : (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}

// ── Password input with reveal toggle ────────────────────────────────────────
function PasswordInput({
  id,
  value,
  onChange,
  placeholder,
  error,
  'aria-describedby': ariaDescribedBy,
}) {
  const { t } = useTranslation();
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        aria-invalid={!!error}
        aria-describedby={ariaDescribedBy}
        className={cn('pr-10', error && 'border-rose-500 focus:ring-rose-500')}
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        className="absolute right-0 top-1/2 -translate-y-1/2 size-11 sm:size-10 flex items-center justify-center text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300 transition-colors"
        tabIndex={-1}
        aria-label={
          show ? t('profile.hidePassword') : t('profile.showPassword')
        }
      >
        <EyeIcon open={show} />
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
export default function Profile() {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [, setInitialEmail] = useState('');
  const [createdAt, setCreatedAt] = useState('');
  const [lastLoginAt, setLastLoginAt] = useState('');
  const [profilePassword, setProfilePassword] = useState('');
  const [passwordCurrent, setPasswordCurrent] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submittingProfile, setSubmittingProfile] = useState(false);
  const [submittingPassword, setSubmittingPassword] = useState(false);
  const [pErrors, setPErrors] = useState({});
  const [pwErrors, setPwErrors] = useState({});
  const [statusMsg, setStatusMsg] = useState(null);
  const [statusType, setStatusType] = useState('success');
  // null until /user/me answers, so the switch never flips on load.
  const [budgetAlerts, setBudgetAlerts] = useState(null);
  const [monthlySummary, setMonthlySummary] = useState(null);
  const [savingAlerts, setSavingAlerts] = useState(false);

  // ── Load user ─────────────────────────────────────────────────────────────
  useEffect(() => {
    let mounted = true;
    api
      .get('/user/me')
      .then(({ data }) => {
        if (!mounted) return;
        setName(data.name || '');
        setEmail(data.email || '');
        setInitialEmail(data.email || '');
        setCreatedAt(data.createdAt || '');
        setLastLoginAt(data.lastLoginAt || '');
        setBudgetAlerts(data.budgetAlertsEnabled !== false);
        setMonthlySummary(data.monthlySummaryEnabled !== false);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  // Auto-dismiss status
  useEffect(() => {
    if (!statusMsg) return;
    const timer = setTimeout(() => setStatusMsg(null), 5000);
    return () => clearTimeout(timer);
  }, [statusMsg]);

  // ── Update profile ────────────────────────────────────────────────────────
  const onUpdateProfile = async (e) => {
    e.preventDefault();
    const emailValid = /^\S+@\S+\.\S+$/.test(email);
    const nextErrors = {};
    if (!name.trim()) nextErrors.name = t('profile.nameRequired');
    if (!email.trim()) nextErrors.email = t('profile.emailRequired');
    else if (!emailValid) nextErrors.email = t('profile.emailInvalid');
    if (!profilePassword.trim())
      nextErrors.currentPassword = t('profile.currentPasswordRequired');
    if (Object.keys(nextErrors).length) {
      setPErrors(nextErrors);
      setStatusType('error');
      setStatusMsg(t('profile.fillRequired'));
      return;
    }
    setPErrors({});
    setSubmittingProfile(true);
    try {
      const { data } = await api.put('/user/profile', {
        name,
        email,
        currentPassword: profilePassword,
      });
      setName(data.name);
      setEmail(data.email);
      setInitialEmail(data.email);
      setProfilePassword('');
      setStatusType('success');
      setStatusMsg(t('profile.profileUpdated'));
    } catch (err) {
      setStatusType('error');
      setStatusMsg(translateServerError(err, t, 'profile.updateProfileFailed'));
    } finally {
      setSubmittingProfile(false);
    }
  };

  // ── Email preferences (saved on toggle) ──────────────────────────────────
  const saveEmailPref = async (field, next, setValue, onKey, offKey) => {
    setValue(next);
    setSavingAlerts(true);
    try {
      const { data } = await api.put('/user/profile', { [field]: next });
      setValue(data[field]);
      setStatusType('success');
      setStatusMsg(next ? t(onKey) : t(offKey));
    } catch (err) {
      setValue(!next);
      setStatusType('error');
      setStatusMsg(translateServerError(err, t, 'profile.budgetAlertsFailed'));
    } finally {
      setSavingAlerts(false);
    }
  };
  const onToggleBudgetAlerts = (next) =>
    saveEmailPref(
      'budgetAlertsEnabled',
      next,
      setBudgetAlerts,
      'profile.budgetAlertsOn',
      'profile.budgetAlertsOff',
    );
  const onToggleMonthlySummary = (next) =>
    saveEmailPref(
      'monthlySummaryEnabled',
      next,
      setMonthlySummary,
      'profile.monthlySummaryOn',
      'profile.monthlySummaryOff',
    );

  // ── Change password ───────────────────────────────────────────────────────
  const onChangePassword = async (e) => {
    e.preventDefault();
    const strong = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(newPassword);
    const nextErrors = {};
    if (!passwordCurrent.trim())
      nextErrors.currentPassword = t('profile.currentPasswordRequired');
    if (!newPassword.trim())
      nextErrors.newPassword = t('profile.newPasswordRequired');
    else if (!strong) nextErrors.newPassword = t('profile.passwordWeak');
    if (!confirmPassword.trim())
      nextErrors.confirmPassword = t('profile.confirmRequired');
    else if (newPassword !== confirmPassword)
      nextErrors.confirmPassword = t('profile.passwordsDoNotMatch');
    if (Object.keys(nextErrors).length) {
      setPwErrors(nextErrors);
      setStatusType('error');
      setStatusMsg(t('profile.fillRequired'));
      return;
    }
    setPwErrors({});
    setSubmittingPassword(true);
    try {
      await api.post('/user/change-password', {
        currentPassword: passwordCurrent,
        newPassword,
      });
      setPasswordCurrent('');
      setNewPassword('');
      setConfirmPassword('');
      setStatusType('success');
      setStatusMsg(t('profile.passwordChanged'));
    } catch (err) {
      setStatusType('error');
      setStatusMsg(
        translateServerError(err, t, 'profile.changePasswordFailed'),
      );
    } finally {
      setSubmittingPassword(false);
    }
  };

  const fmt = useCallback((v) => {
    if (!v) return '';
    try {
      return new Date(v).toLocaleString(intlLocale(), {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return v;
    }
  }, []);

  // Identity color — the same one the navbar avatar shows for this user.
  const heroColor = avatarColor(name);
  const memberSinceShort = createdAt
    ? new Date(createdAt).toLocaleDateString(intlLocale(), {
        month: 'short',
        year: 'numeric',
      })
    : '';

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-3xl mx-auto p-4 pb-12 space-y-5">
      {/* Feedback toast */}
      {statusMsg && (
        <Alert
          variant={statusType}
          message={statusMsg}
          onClose={() => setStatusMsg(null)}
        />
      )}

      {/* ── Identity card ──────────────────────────────────────────────────
          Bannerless hero: the user's identity color lives only in the avatar,
          the left accent bar and a faint atmospheric tint — no overlaps. */}
      <div className="relative rounded-2xl overflow-hidden border border-[var(--border)] shadow-sm bg-white dark:bg-slate-900">
        {/* left accent bar in the user's identity color */}
        <span
          aria-hidden
          className="absolute left-0 top-0 bottom-0 w-1.5"
          style={{
            background: `linear-gradient(180deg, color-mix(in srgb, ${heroColor} 70%, white), ${heroColor})`,
          }}
        />
        {/* faint atmospheric tint, top-right */}
        <span
          aria-hidden
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(600px circle at top right, ${heroColor}14, transparent 60%)`,
          }}
        />
        <div className="relative flex items-center gap-4 px-6 py-5 flex-wrap">
          {/* Avatar with a soft halo of the identity color */}
          <div
            className="p-1 rounded-full flex-shrink-0"
            style={{ background: `${heroColor}20` }}
          >
            <Avatar name={name} size="lg" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-gray-900 dark:text-white leading-tight">
              {name || t('profile.yourName')}
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
              {email}
            </p>
          </div>
          {memberSinceShort && (
            <span
              className="sm:ml-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
              style={{
                background: `${heroColor}18`,
                border: `1px solid ${heroColor}33`,
                color: heroColor,
              }}
            >
              📅 {t('profile.memberSinceChip', { date: memberSinceShort })}
            </span>
          )}
        </div>
      </div>

      {/* ── Two-column layout on md+ ──────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-5">
        {/* Left: forms (wider) */}
        <div className="md:col-span-3 space-y-5">
          {/* Profile info */}
          <Card
            icon="✏️"
            accent={heroColor}
            title={t('profile.profileInfo')}
            subtitle={t('profile.profileInfoSub')}
          >
            <form className="space-y-4" onSubmit={onUpdateProfile} noValidate>
              <Field
                label={t('profile.fullName')}
                htmlFor="name"
                error={pErrors.name}
              >
                <Input
                  id="name"
                  placeholder={t('profile.fullNamePlaceholder')}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (pErrors.name)
                      setPErrors((x) => ({ ...x, name: undefined }));
                  }}
                  aria-invalid={!!pErrors.name}
                  aria-describedby={pErrors.name ? 'name-error' : undefined}
                  className={
                    pErrors.name
                      ? 'border-rose-500 focus:ring-rose-500'
                      : undefined
                  }
                />
              </Field>

              <Field
                label={t('profile.emailAddress')}
                htmlFor="email"
                error={pErrors.email}
              >
                <Input
                  id="email"
                  type="email"
                  placeholder={t('profile.emailPlaceholder')}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (pErrors.email)
                      setPErrors((x) => ({ ...x, email: undefined }));
                  }}
                  aria-invalid={!!pErrors.email}
                  aria-describedby={pErrors.email ? 'email-error' : undefined}
                  className={
                    pErrors.email
                      ? 'border-rose-500 focus:ring-rose-500'
                      : undefined
                  }
                />
              </Field>

              <Field
                label={t('profile.currentPassword')}
                htmlFor="profilePassword"
                error={pErrors.currentPassword}
                hint={t('profile.currentPasswordHint')}
              >
                <PasswordInput
                  id="profilePassword"
                  value={profilePassword}
                  onChange={(e) => {
                    setProfilePassword(e.target.value);
                    if (pErrors.currentPassword)
                      setPErrors((x) => ({ ...x, currentPassword: undefined }));
                  }}
                  error={pErrors.currentPassword}
                  aria-describedby={
                    pErrors.currentPassword
                      ? 'profilePassword-error'
                      : undefined
                  }
                />
              </Field>

              <div className="pt-1">
                <Button
                  variant="custom"
                  type="submit"
                  disabled={submittingProfile}
                  className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-6"
                >
                  {submittingProfile
                    ? t('profile.saving')
                    : t('profile.saveChanges')}
                </Button>
              </div>
            </form>
          </Card>

          {/* Change password */}
          <Card
            icon="🔒"
            accent={heroColor}
            title={t('profile.changePassword')}
            subtitle={t('profile.changePasswordSub')}
          >
            <form className="space-y-4" onSubmit={onChangePassword} noValidate>
              <Field
                label={t('profile.currentPassword')}
                htmlFor="pwCurrent"
                error={pwErrors.currentPassword}
              >
                <PasswordInput
                  id="pwCurrent"
                  value={passwordCurrent}
                  onChange={(e) => {
                    setPasswordCurrent(e.target.value);
                    if (pwErrors.currentPassword)
                      setPwErrors((x) => ({
                        ...x,
                        currentPassword: undefined,
                      }));
                  }}
                  error={pwErrors.currentPassword}
                />
              </Field>

              <Field
                label={t('profile.newPassword')}
                htmlFor="pwNew"
                error={pwErrors.newPassword}
              >
                <PasswordInput
                  id="pwNew"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (pwErrors.newPassword)
                      setPwErrors((x) => ({ ...x, newPassword: undefined }));
                  }}
                  error={pwErrors.newPassword}
                />
                <PasswordStrength password={newPassword} />
              </Field>

              <Field
                label={t('profile.confirmNewPassword')}
                htmlFor="pwConfirm"
                error={pwErrors.confirmPassword}
              >
                <PasswordInput
                  id="pwConfirm"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (pwErrors.confirmPassword)
                      setPwErrors((x) => ({
                        ...x,
                        confirmPassword: undefined,
                      }));
                  }}
                  error={pwErrors.confirmPassword}
                />
                {/* match indicator */}
                {confirmPassword && newPassword && (
                  <p
                    className={cn(
                      'text-[11px] font-semibold',
                      confirmPassword === newPassword
                        ? 'text-emerald-500'
                        : 'text-rose-500',
                    )}
                  >
                    {confirmPassword === newPassword
                      ? t('profile.passwordsMatch')
                      : t('profile.passwordsNoMatch')}
                  </p>
                )}
              </Field>

              <div className="pt-1">
                <Button
                  variant="custom"
                  type="submit"
                  disabled={submittingPassword}
                  className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-6"
                >
                  {submittingPassword
                    ? t('profile.updating')
                    : t('profile.updatePassword')}
                </Button>
              </div>
            </form>
          </Card>
        </div>

        {/* Right: account info (narrower) */}
        <div className="md:col-span-2 space-y-5">
          <Card
            icon="📋"
            accent={heroColor}
            title={t('profile.accountDetails')}
            subtitle={t('profile.accountDetailsSub')}
          >
            <div>
              <StatRow
                label={t('profile.memberSince')}
                value={fmt(createdAt)}
              />
              <StatRow
                label={t('profile.lastLogin')}
                value={fmt(lastLoginAt)}
              />
              <StatRow label={t('profile.email')} value={email} />
            </div>
          </Card>

          <Card
            icon="🛡️"
            accent={heroColor}
            title={t('profile.twoFactor.title')}
            subtitle={t('profile.twoFactor.subtitle')}
          >
            <TwoFactorSection />
          </Card>

          <Card
            icon="🤝"
            accent={heroColor}
            title={t('profile.sharing.title')}
            subtitle={t('profile.sharing.subtitle')}
          >
            <SharingSection />
          </Card>

          <Card
            icon="🔔"
            accent={heroColor}
            title={t('profile.notifications')}
            subtitle={t('profile.notificationsSub')}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p
                  id="budget-alerts-label"
                  className="text-sm font-medium text-gray-800 dark:text-gray-100"
                >
                  {t('profile.budgetAlerts')}
                </p>
                <p
                  id="budget-alerts-desc"
                  className="text-xs text-gray-600 dark:text-gray-300 mt-1"
                >
                  {t('profile.budgetAlertsDesc')}
                </p>
              </div>
              <Switch
                checked={Boolean(budgetAlerts)}
                disabled={budgetAlerts === null || savingAlerts}
                onCheckedChange={onToggleBudgetAlerts}
                aria-labelledby="budget-alerts-label"
                aria-describedby="budget-alerts-desc"
                className="mt-0.5"
              />
            </div>
            <div className="flex items-start justify-between gap-4 mt-5 pt-5 border-t border-[var(--border)]">
              <div>
                <p
                  id="monthly-summary-label"
                  className="text-sm font-medium text-gray-800 dark:text-gray-100"
                >
                  {t('profile.monthlySummary')}
                </p>
                <p
                  id="monthly-summary-desc"
                  className="text-xs text-gray-600 dark:text-gray-300 mt-1"
                >
                  {t('profile.monthlySummaryDesc')}
                </p>
              </div>
              <Switch
                checked={Boolean(monthlySummary)}
                disabled={monthlySummary === null || savingAlerts}
                onCheckedChange={onToggleMonthlySummary}
                aria-labelledby="monthly-summary-label"
                aria-describedby="monthly-summary-desc"
                className="mt-0.5"
              />
            </div>
          </Card>

          {/* Tips / security card — tinted with the user's identity color */}
          <div
            className="rounded-2xl p-5 space-y-3"
            style={{
              background: `${heroColor}12`,
              border: `1px solid ${heroColor}30`,
            }}
          >
            <div className="flex items-center gap-2">
              <span className="text-base">🛡️</span>
              <h3
                className="text-sm font-semibold"
                style={{ color: heroColor }}
              >
                {t('profile.securityTips')}
              </h3>
            </div>
            <ul className="space-y-2">
              {[t('profile.tip1'), t('profile.tip2'), t('profile.tip3')].map(
                (tip, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-xs text-gray-600 dark:text-gray-300"
                  >
                    <span
                      className="mt-px opacity-60"
                      style={{ color: heroColor }}
                    >
                      •
                    </span>
                    <span>{tip}</span>
                  </li>
                ),
              )}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
