import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../api';
import Button from '../components/ui/button';
import Input from '../components/ui/input';
import Select from '../components/ui/select';
import ConfirmDialog from '../components/ui/confirm-dialog';
import IconButton from '../components/ui/icon-button';
import PageHeader from '../components/ui/page-header';
import { toast } from 'sonner';
import DateInput from '../components/DateInput';
import { formatAmount } from '../utils/format';
import { cn } from '../lib/utils';
import { useCurrency } from '../context/CurrencyContext';
import { getPref, setPref } from '../utils/userStorage';
import { translateServerError } from '../utils/serverError';
import { newRequestKey, outcomeUnknown, SAVE_TIMEOUT_MS } from '../utils/requestKey';
import { categoryOptions } from '../utils/categories';
import { intlLocale } from '../utils/dateLocale';
import useLabelledControl from '../hooks/useLabelledControl';

// ── Helpers ───────────────────────────────────────────────────────────────────
function Field({ label, children }) {
  const [control, htmlFor] = useLabelledControl(children);
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={htmlFor}
        className="text-xs font-semibold uppercase tracking-widest text-gray-500 dark:text-gray-400">
        {label}
      </label>
      {control}
    </div>
  );
}

// ── Circular progress ring ────────────────────────────────────────────────────
function ProgressRing({ pct, size = 120, stroke = 10 }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const filled = (circ * Math.min(pct, 100)) / 100;
  const color =
    pct >= 100
      ? '#059669'
      : pct >= 75
        ? '#059669'
        : pct >= 40
          ? '#059669'
          : '#059669';

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="-rotate-90"
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="currentColor"
        className="text-gray-200 dark:text-slate-700"
        strokeWidth={stroke}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={`${filled} ${circ}`}
        style={{ transition: 'stroke-dasharray 0.6s ease' }}
      />
    </svg>
  );
}

// ── Section card ──────────────────────────────────────────────────────────────
function Card({ title, subtitle, action, children, noPad }) {
  return (
    <section className="bg-white dark:bg-slate-900 rounded-2xl border border-[var(--border)] shadow-sm overflow-hidden">
      {(title || action) && (
        <div className="px-5 pt-5 pb-4 border-b border-[var(--border)] flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-base font-semibold tracking-tight">{title}</h2>
            {subtitle && (
              <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>
            )}
          </div>
          {action}
        </div>
      )}
      <div className={noPad ? '' : 'px-5 py-5'}>{children}</div>
    </section>
  );
}

// ── SVG icons ─────────────────────────────────────────────────────────────────
const EMPTY_PLAN_FORM = {
  name: '',
  targetAmount: '',
  linkedCategoryId: '',
  targetDate: '',
  initialAmount: '',
};

const formFromPlan = (p) => ({
  name: p.name || '',
  targetAmount: String(p.targetAmount || ''),
  linkedCategoryId: String(p.linkedCategoryId || ''),
  targetDate: p.targetDate || '',
  initialAmount: Number(p.initialAmount) > 0 ? String(p.initialAmount) : '',
});

const formatDay = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(intlLocale(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

// Soft tints with -700 text keep 4.5:1 on both the tab and the card.
const STATUS_TONES = {
  on_track:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
  ahead:
    'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800',
  behind:
    'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
  completed:
    'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:text-emerald-950 dark:border-emerald-500',
};

function GoalStatusBadge({ status }) {
  const { t } = useTranslation();
  if (!status) return null;
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold leading-4',
        STATUS_TONES[status],
      )}
    >
      {t(`savings.status.${status}`)}
    </span>
  );
}

const EditIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L8 18l-4 1 1-4 11.5-11.5z" />
  </svg>
);
const TrashIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3 6h18" />
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    <path d="M10 11v6M14 11v6M15 6V4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v2" />
  </svg>
);

// ─────────────────────────────────────────────────────────────────────────────
export default function SavingPlan() {
  const { t } = useTranslation();
  const today = new Date();
  const isoToday = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const { symbol: cs } = useCurrency();
  const fmt = (v) => formatAmount(v, { currencySymbol: cs });

  // Edit / delete for a manual contribution (shared by the mobile list and the table).
  const renderContrActions = (r) => (
    <div className="flex items-center justify-end gap-1 flex-shrink-0">
      <IconButton
        onClick={() => {
          setEditingContrId(r.c.id);
          setContrForm({
            amount: String(r.c.amount),
            date: r.c.date,
            note: r.c.note || '',
          });
        }}
        title={t('savings.editContribution')}
      >
        <EditIcon />
      </IconButton>
      <IconButton
        onClick={() => setConfirm({ open: true, id: r.c.id })}
        title={t('savings.deleteContribution')}
        danger
      >
        <TrashIcon />
      </IconButton>
    </div>
  );

  const [categories, setCategories] = useState([]);
  const [plans, setPlans] = useState([]);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [planForm, setPlanForm] = useState(EMPTY_PLAN_FORM);
  const [summary, setSummary] = useState(null);
  const [contrForm, setContrForm] = useState({
    amount: '',
    date: isoToday,
    note: '',
  });
  const [editingContrId, setEditingContrId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [confirm, setConfirm] = useState({ open: false, id: null });
  const [confirmPlan, setConfirmPlan] = useState({ open: false });
  const [showNewPlan, setShowNewPlan] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [initialLoad, setInitialLoad] = useState(true);

  const currentPlan = useMemo(
    () => plans.find((p) => String(p.id) === String(selectedPlanId)),
    [plans, selectedPlanId],
  );

  // ── async-parallel: load categories + plans together ─────────────────────
  useEffect(() => {
    (async () => {
      try {
        const [catsRes, plansRes] = await Promise.all([
          api.get('/categories'),
          api.get('/savings/plans'),
        ]);
        setCategories(catsRes.data || []);
        const p = plansRes.data || [];
        setPlans(p);
        if (p.length > 0) {
          const savedId = getPref('savingPlan.selectedPlanId');
          const chosen =
            p.find((x) => String(x.id) === String(savedId)) || p[0];
          setSelectedPlanId(String(chosen.id));
          setPlanForm(formFromPlan(chosen));
        }
      } catch (err) {
        console.error(err);
      } finally {
        setInitialLoad(false);
      }
    })();
  }, []);

  // load summary when plan changes
  useEffect(() => {
    if (!selectedPlanId) {
      setSummary(null);
      return;
    }
    api
      .get(`/savings/plans/${selectedPlanId}/summary`)
      .then((r) => setSummary(r.data))
      .catch(() => {});
  }, [selectedPlanId]);

  useEffect(() => {
    if (selectedPlanId)
      setPref('savingPlan.selectedPlanId', String(selectedPlanId));
  }, [selectedPlanId]);

  // sync planForm when switching plans
  useEffect(() => {
    if (!currentPlan) return;
    setPlanForm(formFromPlan(currentPlan));
  }, [currentPlan]);

  // reset contribution form + pagination when switching plans
  useEffect(() => {
    setContrForm({ amount: '', date: isoToday, note: '' });
    setEditingContrId(null);
    setPage(1);
  }, [selectedPlanId, isoToday]);

  const onPlanField = useCallback(
    (e) =>
      setPlanForm((prev) => ({ ...prev, [e.target.name]: e.target.value })),
    [],
  );
  const onContrField = useCallback(
    (e) =>
      setContrForm((prev) => ({ ...prev, [e.target.name]: e.target.value })),
    [],
  );

  const reloadSummary = useCallback(async () => {
    if (!selectedPlanId) return;
    const res = await api.get(`/savings/plans/${selectedPlanId}/summary`);
    setSummary(res.data);
  }, [selectedPlanId]);

  // ── CRUD ──────────────────────────────────────────────────────────────────
  const createPlan = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      const body = {
        name: planForm.name.trim(),
        targetAmount: Number(planForm.targetAmount),
        linkedCategoryId: planForm.linkedCategoryId
          ? Number(planForm.linkedCategoryId)
          : null,
        targetDate: planForm.targetDate || null,
        initialAmount: planForm.initialAmount
          ? Number(planForm.initialAmount)
          : 0,
      };
      const res = await api.post('/savings/plans', body);
      setPlans((prev) => [res.data, ...prev]);
      setSelectedPlanId(String(res.data.id));
      setShowNewPlan(false);
      e.target.reset();
      toast.success(t('savings.planCreated'));
    } catch (err) {
      toast.error(translateServerError(err, t, 'savings.createFailed'));
    } finally {
      setLoading(false);
    }
  };

  const updatePlan = async (e) => {
    e.preventDefault();
    if (!selectedPlanId) return;
    try {
      setLoading(true);
      const body = {
        name: planForm.name.trim(),
        targetAmount: Number(planForm.targetAmount),
        linkedCategoryId: planForm.linkedCategoryId
          ? Number(planForm.linkedCategoryId)
          : null,
        targetDate: planForm.targetDate || null,
        initialAmount: planForm.initialAmount
          ? Number(planForm.initialAmount)
          : 0,
      };
      const res = await api.put(`/savings/plans/${selectedPlanId}`, body);
      setPlans((prev) =>
        prev.map((p) =>
          String(p.id) === String(selectedPlanId) ? res.data : p,
        ),
      );
      await reloadSummary();
      e.target.reset();
      toast.success(t('savings.planUpdated'));
    } catch (err) {
      toast.error(translateServerError(err, t, 'savings.updateFailed'));
    } finally {
      setLoading(false);
    }
  };

  const deletePlan = async () => {
    try {
      setConfirmPlan({ open: false });
      await api.delete(`/savings/plans/${selectedPlanId}`);
      const updatedPlans = plans.filter(
        (p) => String(p.id) !== String(selectedPlanId),
      );
      setPlans(updatedPlans);
      if (updatedPlans.length > 0) {
        setSelectedPlanId(String(updatedPlans[0].id));
      } else {
        setSelectedPlanId('');
        setPlanForm({ name: '', targetAmount: '', linkedCategoryId: '' });
      }
      setSummary(null);
      toast.success(t('savings.planDeleted'));
    } catch {
      toast.error(t('savings.deletePlanFailed'));
    }
  };

  // Idempotency key of the contribution being typed: retries reuse it so a
  // save whose response was lost is not recorded twice. Renewed once saved.
  const contribKey = useRef(null);
  if (!contribKey.current) contribKey.current = newRequestKey();

  const addContribution = async (e) => {
    e.preventDefault();
    if (!selectedPlanId) return;
    try {
      setLoading(true);
      await api.post(
        '/savings/contributions',
        {
          planId: Number(selectedPlanId),
          amount: Number(contrForm.amount),
          date: contrForm.date,
          note: contrForm.note?.trim() || null,
          requestId: contribKey.current,
        },
        { timeout: SAVE_TIMEOUT_MS },
      );
      contribKey.current = newRequestKey();
      setContrForm({ amount: '', date: isoToday, note: '' });
      await reloadSummary();
      e.target.reset();
      toast.success(t('savings.contribAdded'));
    } catch (err) {
      toast.error(
        outcomeUnknown(err)
          ? t('errors.unconfirmedSave')
          : translateServerError(err, t, 'savings.addContribFailed'),
      );
    } finally {
      setLoading(false);
    }
  };

  const updateContribution = async (e) => {
    e.preventDefault();
    if (!editingContrId) return;
    try {
      setLoading(true);
      await api.put(`/savings/contributions/${editingContrId}`, {
        amount: Number(contrForm.amount),
        date: contrForm.date,
        note: contrForm.note?.trim() || null,
      });
      setContrForm({ amount: '', date: isoToday, note: '' });
      setEditingContrId(null);
      await reloadSummary();
      e.target.reset();
      toast.success(t('savings.contribUpdated'));
    } catch (err) {
      toast.error(translateServerError(err, t, 'savings.updateContribFailed'));
    } finally {
      setLoading(false);
    }
  };

  const deleteContribution = async (id) => {
    try {
      setLoading(true);
      await api.delete(`/savings/contributions/${id}`);
      await reloadSummary();
      toast.success(t('savings.contribDeleted'));
    } catch (err) {
      toast.error(translateServerError(err, t, 'savings.deleteContribFailed'));
    } finally {
      setLoading(false);
      setConfirm({ open: false, id: null });
    }
  };

  // ── Derived ───────────────────────────────────────────────────────────────
  const progressPct = summary
    ? Math.min(Math.round(summary.progressPercent), 100)
    : 0;
  const totalSaved = summary ? (summary.initialAmount || 0) + summary.totalManual + summary.totalAuto : 0;

  const rows = useMemo(() => {
    if (!summary) return [];
    const manual = (summary.contributions || []).map((c) => ({
      key: `c-${c.id}`,
      date: c.date,
      desc: c.note || t('savings.manualContribution'),
      amount: c.amount,
      type: 'manual',
      c,
    }));
    const auto = (summary.autoTransactions || []).map((tx) => ({
      key: `t-${tx.id}`,
      date: tx.date,
      desc: tx.description,
      amount: tx.amount,
      type: 'auto',
      t: tx,
    }));
    return [...manual, ...auto].sort((a, b) => (b.date > a.date ? 1 : -1));
  }, [summary, t]);

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const paginated = rows.slice((page - 1) * pageSize, page * pageSize);
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [rows.length, pageSize, totalPages, page]);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-5xl mx-auto p-4 pb-12 space-y-5">
      {/* Confirm dialogs */}
      <ConfirmDialog
        open={confirm.open}
        title={t('savings.deleteContribTitle')}
        description={t('savings.deleteContribDesc')}
        confirmText={t('savings.delete')}
        cancelText={t('savings.cancel')}
        onCancel={() => setConfirm({ open: false, id: null })}
        onConfirm={() => deleteContribution(confirm.id)}
      />
      <ConfirmDialog
        open={confirmPlan.open}
        title={t('savings.deletePlanTitle')}
        description={t('savings.deletePlanDesc')}
        confirmText={t('savings.delete')}
        cancelText={t('savings.cancel')}
        onCancel={() => setConfirmPlan({ open: false })}
        onConfirm={deletePlan}
      />

      <PageHeader
        title={t('savings.title')}
        subtitle={t('savings.subtitle')}
        actions={
          <Button
            variant={showNewPlan ? 'outline' : 'secondary'}
            onClick={() => {
              if (showNewPlan) {
                setShowNewPlan(false);
                const savedId = getPref('savingPlan.selectedPlanId');
                const chosen =
                  plans.find((x) => String(x.id) === String(savedId)) ||
                  plans[0];
                if (chosen) setSelectedPlanId(String(chosen.id));
              } else {
                setShowNewPlan(true);
                setSelectedPlanId('');
                setPlanForm(EMPTY_PLAN_FORM);
              }
            }}
          >
            {showNewPlan ? t('savings.cancel') : t('savings.newPlan')}
          </Button>
        }
      />

      {/* ── New plan form ─────────────────────────────────────────────────── */}
      {showNewPlan && (
        <Card
          title={t('savings.newPlanTitle')}
          subtitle={t('savings.newPlanSubtitle')}
        >
          <form onSubmit={createPlan}>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field label={t('savings.planName')}>
                <Input
                  name="name"
                  value={planForm.name}
                  onChange={onPlanField}
                  placeholder={t('savings.planNamePlaceholder')}
                  required
                />
              </Field>
              <Field label={t('savings.targetAmount', { symbol: cs })}>
                <Input
                  name="targetAmount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={planForm.targetAmount}
                  onChange={onPlanField}
                  placeholder={t('savings.targetPlaceholder')}
                  required
                />
              </Field>
              <Field label={t('savings.linkedCategory')}>
                <Select
                  value={planForm.linkedCategoryId}
                  onChange={onPlanField}
                  name="linkedCategoryId"
                >
                  <option value="">{t('savings.noCategory')}</option>
                  {categoryOptions(categories).map((o) => (
                    <option key={o.id} value={String(o.id)}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t('savings.targetDate')}>
                <DateInput
                  name="targetDate"
                  value={planForm.targetDate}
                  onChange={onPlanField}
                  placeholder={t('savings.noTargetDate')}
                />
              </Field>
              <Field label={t('savings.initialAmount', { symbol: cs })}>
                <Input
                  name="initialAmount"
                  type="number"
                  step="0.01"
                  min="0"
                  value={planForm.initialAmount}
                  onChange={onPlanField}
                  placeholder="0.00"
                />
              </Field>
            </div>
            <div className="mt-4 flex justify-end">
              <Button
                variant="custom"
                type="submit"
                disabled={loading}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-6"
              >
                {loading ? t('savings.creating') : t('savings.createPlan')}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* ── Plan tabs ─────────────────────────────────────────────────────── */}
      {!initialLoad && plans.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {plans.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setSelectedPlanId(String(p.id));
                setShowNewPlan(false);
              }}
              className={cn(
                'inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all border cursor-pointer',
                String(p.id) === selectedPlanId
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-gray-600 dark:text-gray-300 border-[var(--border)] hover:border-indigo-400',
              )}
            >
              {p.name}
              <GoalStatusBadge
                status={
                  String(p.id) === selectedPlanId
                    ? summary?.status
                    : p.progress?.status
                }
              />
            </button>
          ))}
        </div>
      )}

      {/* ── Loading state ───────────────────────────────────────────────────── */}
      {initialLoad && (
        <div className="flex flex-col items-center justify-center py-32 gap-4">
          <div className="w-8 h-8 rounded-full border-[3px] border-indigo-200 border-t-indigo-600 animate-spin" />
          <p className="text-sm font-medium text-gray-500 animate-pulse">
            {t('savings.loadingPlans')}
          </p>
        </div>
      )}

      {/* ── Empty state ───────────────────────────────────────────────────── */}
      {!initialLoad && plans.length === 0 && !showNewPlan && (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-center">
          <span className="text-5xl opacity-40">🎯</span>
          <h3 className="text-base font-semibold text-gray-600 dark:text-gray-300">
            {t('savings.emptyTitle')}
          </h3>
          <p className="text-sm text-gray-400">{t('savings.emptyHint')}</p>
          <Button
            onClick={() => setShowNewPlan(true)}
            className="mt-2 bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            {t('savings.newPlan')}
          </Button>
        </div>
      )}

      {/* ── Selected plan content ─────────────────────────────────────────── */}
      {!initialLoad && currentPlan && (
        <>
          {/* Progress hero */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[var(--border)] shadow-sm overflow-hidden">
            {/* Gradient band */}
            <div className="h-2 bg-gradient-to-r from-indigo-500 via-violet-500 to-purple-600" />
            <div className="p-6">
              <div className="flex flex-col sm:flex-row items-center gap-8">
                {/* Ring */}
                <div className="relative flex-shrink-0">
                  <ProgressRing pct={progressPct} size={130} stroke={11} />
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-bold text-gray-900 dark:text-white tabular-nums">
                      {progressPct}%
                    </span>
                    <span className="text-[11px] text-gray-400 uppercase tracking-widest">
                      {t('savings.saved')}
                    </span>
                  </div>
                </div>

                {/* Stats */}
                <div className="flex-1 space-y-4 w-full">
                  <div>
                    <h3 className="text-xl font-bold tracking-tight text-gray-900 dark:text-white">
                      {currentPlan.name}
                    </h3>
                    {currentPlan.linkedCategoryId && (
                      <span className="inline-flex items-center gap-1 mt-1 text-xs px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-400 font-medium">
                        🔗{' '}
                        {categories.find(
                          (c) =>
                            String(c.id) ===
                            String(currentPlan.linkedCategoryId),
                        )?.name || t('savings.linkedCategoryFallback')}
                      </span>
                    )}
                    {currentPlan.targetDate && (
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-600 dark:text-gray-300">
                        <GoalStatusBadge status={summary?.status} />
                        <span>
                          {t('savings.dueOn', {
                            date: formatDay(currentPlan.targetDate),
                          })}
                        </span>
                        {summary?.suggestedMonthly > 0 && (
                          <span className="font-medium text-gray-800 dark:text-gray-100">
                            {t('savings.suggestedMonthly', {
                              amount: fmt(summary.suggestedMonthly),
                            })}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Progress bar */}
                  <div>
                    <div className="flex justify-between text-xs text-gray-400 mb-1.5">
                      <span className="font-semibold text-gray-700 dark:text-gray-200">
                        {fmt(totalSaved)}
                      </span>
                      <span>
                        {t('savings.goal', {
                          amount: fmt(currentPlan.targetAmount),
                        })}
                      </span>
                    </div>
                    <div className="h-2.5 bg-gray-100 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-700',
                          progressPct >= 100
                            ? 'bg-emerald-500'
                            : 'bg-indigo-600',
                        )}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <div className="flex justify-between mt-1.5 text-xs text-gray-400">
                      <span>
                        {t('savings.remaining', {
                          amount: fmt(summary?.remaining ?? 0),
                        })}
                      </span>
                      {progressPct >= 100 && (
                        <span className="text-emerald-600 font-bold">
                          {t('savings.goalReached')}
                        </span>
                      )}
                      {progressPct >= 90 && progressPct < 100 && (
                        <span className="text-amber-500 font-semibold">
                          {t('savings.almostThere')}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Mini stats row */}
                  <div
                    className={cn(
                      'grid grid-cols-2 gap-3',
                      summary?.initialAmount > 0
                        ? 'sm:grid-cols-4'
                        : 'sm:grid-cols-3',
                    )}
                  >
                    {[
                      ...(summary?.initialAmount > 0
                        ? [
                            {
                              label: t('savings.initial'),
                              value: fmt(summary.initialAmount),
                              color: 'text-gray-700 dark:text-gray-200',
                            },
                          ]
                        : []),
                      {
                        label: t('savings.manual'),
                        value: fmt(summary?.totalManual ?? 0),
                        color: 'text-indigo-600 dark:text-indigo-400',
                      },
                      {
                        label: t('savings.auto'),
                        value: fmt(summary?.totalAuto ?? 0),
                        color: 'text-violet-600 dark:text-violet-400',
                      },
                      {
                        label: t('savings.contributions'),
                        value:
                          (summary?.contributions?.length ?? 0) +
                          (summary?.autoTransactions?.length ?? 0),
                        color: 'text-gray-700 dark:text-gray-200',
                      },
                    ].map((s) => (
                      <div
                        key={s.label}
                        className="bg-gray-50 dark:bg-slate-800/60 rounded-xl px-3 py-2"
                      >
                        <p
                          className={cn(
                            'text-base font-bold tabular-nums',
                            s.color,
                          )}
                        >
                          {s.value}
                        </p>
                        <p className="text-[11px] text-gray-400 uppercase tracking-widest">
                          {s.label}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Edit plan + contribute (two columns on md+) ─────────────── */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Edit plan */}
            <Card
              title={t('savings.editPlanTitle')}
              subtitle={t('savings.editPlanSubtitle')}
            >
              <form onSubmit={updatePlan} className="space-y-4">
                <Field label={t('savings.planName')}>
                  <Input
                    name="name"
                    value={planForm.name}
                    onChange={onPlanField}
                    placeholder={t('savings.planNameShort')}
                    required
                  />
                </Field>
                <Field label={t('savings.targetAmount', { symbol: cs })}>
                  <Input
                    name="targetAmount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={planForm.targetAmount}
                    onChange={onPlanField}
                    placeholder="0.00"
                    required
                  />
                </Field>
                <Field label={t('savings.linkedCategory')}>
                  <Select
                    value={planForm.linkedCategoryId}
                    onChange={onPlanField}
                    name="linkedCategoryId"
                  >
                    <option value="">{t('savings.noCategory')}</option>
                    {categoryOptions(categories).map((o) => (
                      <option key={o.id} value={String(o.id)}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label={t('savings.targetDate')}>
                    <DateInput
                      name="targetDate"
                      value={planForm.targetDate}
                      onChange={onPlanField}
                      placeholder={t('savings.noTargetDate')}
                    />
                  </Field>
                  <Field label={t('savings.initialAmount', { symbol: cs })}>
                    <Input
                      name="initialAmount"
                      type="number"
                      step="0.01"
                      min="0"
                      value={planForm.initialAmount}
                      onChange={onPlanField}
                      placeholder="0.00"
                    />
                  </Field>
                </div>
                <div className="flex gap-2 pt-1">
                  <Button
                    variant="custom"
                    type="submit"
                    disabled={loading}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
                  >
                    {loading ? t('savings.saving') : t('savings.saveChanges')}
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => setConfirmPlan({ open: true })}
                    className="px-4"
                  >
                    {t('savings.delete')}
                  </Button>
                </div>
              </form>
            </Card>

            {/* Add/edit contribution */}
            <Card
              title={
                editingContrId
                  ? t('savings.editContribTitle')
                  : t('savings.addContribTitle')
              }
              subtitle={
                editingContrId
                  ? t('savings.editContribSubtitle')
                  : t('savings.addContribSubtitle')
              }
            >
              <form
                onSubmit={editingContrId ? updateContribution : addContribution}
                className="space-y-4"
              >
                <Field label={t('savings.amount', { symbol: cs })}>
                  <Input
                    name="amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={contrForm.amount}
                    onChange={onContrField}
                    placeholder="0.00"
                    required
                  />
                </Field>
                <Field label={t('savings.date')}>
                  <DateInput
                    value={contrForm.date}
                    onChange={(e) =>
                      setContrForm((v) => ({ ...v, date: e.target.value }))
                    }
                    required
                    placeholder={t('savings.pickDate')}
                  />
                </Field>
                <Field label={t('savings.note')}>
                  <Input
                    name="note"
                    value={contrForm.note}
                    onChange={onContrField}
                    placeholder={t('savings.notePlaceholder')}
                  />
                </Field>
                <div className="flex gap-2 pt-1">
                  {editingContrId ? (
                    <>
                      <Button
                        variant="custom"
                        type="submit"
                        disabled={loading}
                        className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                      >
                        {loading ? t('savings.updating') : t('savings.update')}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setContrForm({
                            amount: '',
                            date: isoToday,
                            note: '',
                          });
                          setEditingContrId(null);
                        }}
                        className="px-4"
                      >
                        {t('savings.cancel')}
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="custom"
                      type="submit"
                      disabled={loading}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                    >
                      {loading
                        ? t('savings.adding')
                        : t('savings.addContribution')}
                    </Button>
                  )}
                </div>
              </form>
            </Card>
          </div>

          {/* ── History table ─────────────────────────────────────────────── */}
          {summary && (
            <section className="bg-white dark:bg-slate-900 rounded-2xl border border-[var(--border)] shadow-sm overflow-hidden">
              <div className="px-5 pt-5 pb-4 border-b border-[var(--border)] flex items-center justify-between flex-wrap gap-3">
                <div>
                  <h2 className="text-base font-semibold tracking-tight">
                    {t('savings.historyTitle')}
                  </h2>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {t('savings.records', { count: rows.length })}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-gray-400">{t('savings.show')}</span>
                  <Select
                    value={String(pageSize)}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPage(1);
                    }}
                  >
                    <option value="5">5</option>
                    <option value="10">10</option>
                    <option value="20">20</option>
                  </Select>
                  <span className="text-gray-400">{t('savings.perPage')}</span>
                </div>
              </div>

              {/* Mobile list (< sm): the table pushed Amount off-screen */}
              {rows.length > 0 && (
                <ul className="sm:hidden divide-y divide-[var(--border)]">
                  {paginated.map((r) => (
                    <li
                      key={r.key}
                      className="px-4 py-3 flex items-center gap-3"
                    >
                      <div className="flex-1 min-w-0 space-y-1">
                        <p
                          className="text-sm font-medium text-gray-800 dark:text-gray-100 truncate"
                          title={r.desc}
                        >
                          {r.desc}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">
                          {r.date} ·{' '}
                          {r.type === 'auto'
                            ? t('savings.auto')
                            : t('savings.manual')}
                        </p>
                      </div>
                      <span className="text-sm font-semibold tabular-nums whitespace-nowrap text-emerald-600 dark:text-emerald-400">
                        +{fmt(r.amount)}
                      </span>
                      {r.type === 'manual' && renderContrActions(r)}
                    </li>
                  ))}
                </ul>
              )}

              <div
                className={cn(
                  'overflow-x-auto',
                  rows.length > 0 && 'hidden sm:block',
                )}
              >
                {rows.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-14 gap-2 text-center">
                    <span className="text-3xl opacity-30">📭</span>
                    <p className="text-sm text-gray-400">
                      {t('savings.noContributions')}
                    </p>
                    <p className="text-xs text-gray-300 dark:text-gray-600">
                      {t('savings.noContributionsHint')}
                    </p>
                  </div>
                ) : (
                  <table className="min-w-[560px] w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-slate-800/50 border-b border-[var(--border)]">
                        {[
                          t('savings.colDate'),
                          t('savings.colDescription'),
                          t('savings.colType'),
                          t('savings.colAmount'),
                          '',
                        ].map((h, i) => (
                          <th
                            key={i}
                            className={cn(
                              'px-4 py-2.5 text-left text-[11px] font-bold uppercase tracking-widest text-gray-400',
                              i === 4 && 'text-right',
                            )}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {paginated.map((r) => (
                        <tr
                          key={r.key}
                          className="group hover:bg-gray-50/60 dark:hover:bg-slate-800/30 transition-colors"
                        >
                          <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-500 dark:text-gray-400 tabular-nums">
                            {r.date}
                          </td>
                          <td className="px-4 py-3 max-w-[200px]">
                            <span
                              className="truncate block font-medium text-gray-800 dark:text-gray-100"
                              title={r.desc}
                            >
                              {r.desc}
                            </span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {r.type === 'auto' ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-violet-100 text-violet-700 dark:bg-violet-950/40 dark:text-violet-400">
                                {t('savings.auto')}
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400">
                                {t('savings.manual')}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                            +{fmt(r.amount)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {r.type === 'manual' ? (
                              renderContrActions(r)
                            ) : (
                              <span className="text-gray-300 dark:text-gray-600 text-xs">
                                —
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              {rows.length > 0 && (
                <div className="px-5 py-3 border-t border-[var(--border)] flex items-center justify-between flex-wrap gap-3">
                  <span className="text-xs text-gray-400">
                    {t('savings.page', { page, total: totalPages })}
                  </span>
                  <div className="flex gap-1">
                    <button
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page <= 1}
                      className="min-h-11 sm:min-h-0 px-3 py-1.5 text-xs rounded-lg border border-[var(--border)] text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-800 disabled:opacity-40 font-medium"
                    >
                      {t('savings.prev')}
                    </button>
                    <button
                      onClick={() =>
                        setPage((p) => Math.min(totalPages, p + 1))
                      }
                      disabled={page >= totalPages}
                      className="min-h-11 sm:min-h-0 px-3 py-1.5 text-xs rounded-lg border border-[var(--border)] text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-800 disabled:opacity-40 font-medium"
                    >
                      {t('savings.next')}
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
