import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import api from '../api';
import Button from '../components/ui/button';
import ConfirmDialog from '../components/ui/confirm-dialog';
import PageHeader from '../components/ui/page-header';
import DebtFormDialog from '../components/debts/DebtFormDialog';
import DebtSummary from '../components/debts/DebtSummary';
import DebtPaymentForm from '../components/debts/DebtPaymentForm';
import DebtHistory from '../components/debts/DebtHistory';
import DebtShareBar from '../components/debts/DebtShareBar';
import ShareDebtDialog from '../components/debts/ShareDebtDialog';
import DeclineDebtDialog from '../components/debts/DeclineDebtDialog';
import { DebtStatusBadge, ProgressBar } from '../components/debts/DebtBits';
import { DIRECTIONS } from '../utils/debts';
import { useCurrency } from '../context/CurrencyContext';
import { useDebtMoneyFor } from '../hooks/useDebtMoney';
import { getPref, setPref } from '../utils/userStorage';
import { translateServerError } from '../utils/serverError';
import { cn } from '../lib/utils';

const TAB_PREF = 'debts.tab';
const SELECTED_PREF = 'debts.selectedId';

// Active debts first; inside each group the server's most-recent-first order.
const byStatus = (a, b) =>
  (a.status === 'archived') - (b.status === 'archived');

// Debts others shared with me come from their own endpoints.
const summaryUrl = (debt) =>
  debt.shared ? `/debts/shared/${debt.publicId}/summary` : `/debts/${debt.publicId}/summary`;

/** List subtitle: who it is with, or where the share stands. */
function listSubtitle(d, t) {
  if (d.shared) return t('debts.share.from', { name: d.fromName });
  if (d.sharedWith && d.shareStatus !== 'none')
    return t(`debts.share.chip.${d.shareStatus}`, { name: d.sharedWith.name });
  return d.counterpartyName;
}

export default function Debts() {
  const { t } = useTranslation();
  const { money, code: myCurrency } = useCurrency();
  const debtMoney = useDebtMoneyFor();

  const [tab, setTab] = useState(() =>
    DIRECTIONS.includes(getPref(TAB_PREF)) ? getPref(TAB_PREF) : DIRECTIONS[0],
  );
  const [debts, setDebts] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [selectedId, setSelectedId] = useState(() => getPref(SELECTED_PREF));
  const [summary, setSummary] = useState(null);
  const [summaryKey, setSummaryKey] = useState(0);
  const [dialog, setDialog] = useState({ open: false, debt: null });
  const [editingPayment, setEditingPayment] = useState(null);
  const [confirmDebt, setConfirmDebt] = useState(false);
  const [confirmPayment, setConfirmPayment] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [confirmUnshare, setConfirmUnshare] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  // ?debt=<publicId> opens that debt (links from the Dashboard).
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedId = searchParams.get('debt');

  // My debts plus the ones shared with me; resolves to the list, or null.
  const load = useCallback(async () => {
    try {
      const [own, shared] = await Promise.all([
        api.get('/debts'),
        // Sharing is optional: my own debts still load if this fails.
        api.get('/debts/shared').catch(() => ({ data: [] })),
      ]);
      const list = [...(own.data || []), ...(shared.data || [])];
      setDebts(list);
      setLoadError(false);
      return list;
    } catch {
      setLoadError(true);
      return null;
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!linkedId) load();
  }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

  // A link (Dashboard, notification) may point to a debt shared a moment ago,
  // so reload before selecting it.
  useEffect(() => {
    if (!linkedId) return undefined;
    let alive = true;
    load().then((list) => {
      if (!alive) return;
      const linked = list?.find((d) => d.publicId === linkedId);
      if (linked) {
        setTab(linked.direction);
        setPref(TAB_PREF, linked.direction);
        setSelectedId(linked.publicId);
      } else if (list) {
        toast.info(t('debts.share.toast.gone'));
      }
      setSearchParams({}, { replace: true });
    });
    return () => {
      alive = false;
    };
  }, [linkedId, load, setSearchParams, t]);

  const inTab = useMemo(
    () => debts.filter((d) => d.direction === tab).sort(byStatus),
    [debts, tab],
  );

  const totals = useMemo(() => {
    const sum = Object.fromEntries(DIRECTIONS.map((d) => [d, 0]));
    for (const d of debts) {
      if (d.status !== 'active') continue;
      // A shared debt counts once accepted, and only in my own currency.
      if (d.shared && (d.shareStatus !== 'accepted' || (d.currency && d.currency !== myCurrency)))
        continue;
      sum[d.direction] += d.progress.remaining;
    }
    return sum;
  }, [debts, myCurrency]);

  const current = inTab.find((d) => d.publicId === selectedId) || inTab[0] || null;
  const currentId = current?.publicId ?? null;

  useEffect(() => {
    if (currentId) setPref(SELECTED_PREF, currentId);
  }, [currentId]);

  useEffect(() => {
    setEditingPayment(null);
    if (!currentId) {
      setSummary(null);
      return undefined;
    }
    let alive = true;
    api
      .get(summaryUrl(current))
      .then((res) => alive && setSummary({ ...res.data, publicId: currentId }))
      .catch(() => alive && setSummary(null));
    return () => {
      alive = false;
    };
  }, [currentId, summaryKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Only trust a summary that belongs to the debt on screen.
  const currentSummary = summary?.publicId === currentId ? summary : null;

  const refresh = () => {
    load();
    setSummaryKey((k) => k + 1);
  };

  const changeTab = (d) => {
    setTab(d);
    setPref(TAB_PREF, d);
  };

  const onSaved = (saved) => {
    setDebts((list) => {
      const rest = list.filter((d) => d.publicId !== saved.publicId);
      return [saved, ...rest];
    });
    if (saved.direction !== tab) changeTab(saved.direction);
    setSelectedId(saved.publicId);
    setSummaryKey((k) => k + 1);
  };

  const toggleArchive = async () => {
    const archived = current.status === 'archived';
    try {
      const res = await api.put(`/debts/${current.publicId}`, {
        name: current.name,
        principalAmount: current.principalAmount,
        status: archived ? 'active' : 'archived',
      });
      setDebts((list) =>
        list.map((d) => (d.publicId === current.publicId ? res.data : d)),
      );
      toast.success(archived ? t('debts.toast.unarchived') : t('debts.toast.archived'));
    } catch (err) {
      toast.error(translateServerError(err, t, 'debts.toast.saveFailed'));
    }
  };

  const deleteDebt = async () => {
    setConfirmDebt(false);
    try {
      await api.delete(`/debts/${current.publicId}`);
      setDebts((list) => list.filter((d) => d.publicId !== current.publicId));
      setSelectedId(null);
      toast.success(t('debts.toast.deleted'));
    } catch (err) {
      toast.error(translateServerError(err, t, 'debts.toast.deleteFailed'));
    }
  };

  const deletePayment = async () => {
    const payment = confirmPayment;
    setConfirmPayment(null);
    try {
      await api.delete(`/debts/payments/${payment.id}`);
      toast.success(t('debts.toast.paymentDeleted'));
      refresh();
    } catch (err) {
      toast.error(translateServerError(err, t, 'debts.toast.paymentDeleteFailed'));
    }
  };

  const openNew = () => setDialog({ open: true, debt: null });

  const replaceDebt = (updated) =>
    setDebts((list) => list.map((d) => (d.publicId === updated.publicId ? updated : d)));

  const accept = async () => {
    setShareBusy(true);
    try {
      const res = await api.post(`/debts/shared/${current.publicId}/accept`);
      replaceDebt(res.data);
      toast.success(t('debts.share.toast.accepted'));
    } catch (err) {
      toast.error(translateServerError(err, t, 'debts.share.toast.respondFailed'));
      load();
    } finally {
      setShareBusy(false);
    }
  };

  const decline = async (block) => {
    setShareBusy(true);
    try {
      await api.post(`/debts/shared/${current.publicId}/decline`, { block });
      setDebts((list) => list.filter((d) => d.publicId !== current.publicId));
      setSelectedId(null);
      setDeclineOpen(false);
      toast.success(
        block
          ? t('debts.share.toast.declinedBlocked', { name: current.fromName })
          : t('debts.share.toast.declined'),
      );
    } catch (err) {
      toast.error(translateServerError(err, t, 'debts.share.toast.respondFailed'));
      setDeclineOpen(false);
      load();
    } finally {
      setShareBusy(false);
    }
  };

  const unshare = async () => {
    setConfirmUnshare(false);
    setShareBusy(true);
    const wasPending = current.shareStatus === 'pending';
    try {
      const res = await api.delete(`/debts/${current.publicId}/share`);
      replaceDebt(res.data);
      setSummaryKey((k) => k + 1);
      toast.success(wasPending ? t('debts.share.toast.cancelled') : t('debts.share.toast.revoked'));
    } catch (err) {
      toast.error(translateServerError(err, t, 'debts.share.toast.unshareFailed'));
      load();
    } finally {
      setShareBusy(false);
    }
  };

  // Who records payments: once a share is accepted, only the debtor.
  const canPay = current
    ? current.shared || current.shareStatus !== 'accepted'
    : false;

  return (
    <div className="max-w-5xl mx-auto p-4 pb-12 space-y-5">
      <PageHeader
        title={t('debts.title')}
        subtitle={t('debts.subtitle')}
        actions={<Button onClick={openNew}>{t('debts.newDebt')}</Button>}
      />

      <div
        role="tablist"
        aria-label={t('debts.title')}
        className="grid grid-cols-2 gap-2 sm:max-w-md"
      >
        {DIRECTIONS.map((d) => (
          <button
            key={d}
            type="button"
            role="tab"
            aria-selected={tab === d}
            onClick={() => changeTab(d)}
            className={cn(
              'min-h-11 rounded-xl border px-4 py-2 text-left transition-colors cursor-pointer',
              tab === d
                ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border-[var(--border)] text-gray-700 dark:text-gray-200 hover:border-indigo-400',
            )}
          >
            <span className="block text-sm font-semibold">{t(`debts.tabs.${d}`)}</span>
            <span
              className={cn(
                'block text-xs tabular-nums',
                tab === d ? 'text-indigo-100' : 'text-gray-500 dark:text-gray-400',
              )}
            >
              {t('debts.tabTotal', { amount: money(totals[d]) })}
            </span>
          </button>
        ))}
      </div>

      {!loaded && (
        <p className="py-24 text-center text-sm text-gray-500 dark:text-gray-400">
          {t('debts.loading')}
        </p>
      )}

      {loaded && loadError && (
        <div className="py-16 flex flex-col items-center gap-3 text-center">
          <p className="text-sm text-gray-600 dark:text-gray-300">{t('debts.loadFailed')}</p>
          <Button variant="outline" onClick={load}>
            {t('common.retry')}
          </Button>
        </div>
      )}

      {loaded && !loadError && inTab.length === 0 && (
        <div className="py-16 flex flex-col items-center gap-2 text-center">
          <h2 className="text-base font-semibold text-gray-700 dark:text-gray-200">
            {t(`debts.empty.${tab}.title`)}
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 max-w-sm">
            {t(`debts.empty.${tab}.hint`)}
          </p>
          <Button className="mt-2" onClick={openNew}>
            {t('debts.newDebt')}
          </Button>
        </div>
      )}

      {loaded && !loadError && current && (
        <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-5 items-start">
          <ul className="space-y-2" aria-label={t(`debts.tabs.${tab}`)}>
            {inTab.map((d) => (
              <li key={d.publicId}>
                <button
                  type="button"
                  aria-current={d.publicId === currentId ? 'true' : undefined}
                  onClick={() => setSelectedId(d.publicId)}
                  className={cn(
                    'w-full text-left rounded-xl border px-4 py-3 transition-colors cursor-pointer',
                    d.publicId === currentId
                      ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/30'
                      : 'border-[var(--border)] bg-white dark:bg-slate-900 hover:border-indigo-400',
                    d.status === 'archived' && 'opacity-70',
                  )}
                >
                  <span className="flex items-start justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-gray-800 dark:text-gray-100 truncate">
                        {d.name}
                      </span>
                      {listSubtitle(d, t) && (
                        <span className="block text-xs text-gray-500 dark:text-gray-400 truncate">
                          {listSubtitle(d, t)}
                        </span>
                      )}
                    </span>
                    <DebtStatusBadge
                      status={
                        d.shared && d.shareStatus === 'pending'
                          ? 'unconfirmed'
                          : d.status === 'archived'
                            ? 'archived'
                            : d.progress.status
                      }
                    />
                  </span>
                  <span className="mt-2 block">
                    <ProgressBar pct={d.progress.progressPercent} />
                  </span>
                  <span className="mt-1.5 flex justify-between text-xs tabular-nums text-gray-500 dark:text-gray-400">
                    <span>{debtMoney(d)(d.progress.paid)}</span>
                    <span>
                      {t('debts.summary.remaining', {
                        amount: debtMoney(d)(d.progress.remaining),
                      })}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <div className="space-y-5 min-w-0">
            <DebtSummary
              debt={current}
              summary={currentSummary}
              onEdit={() => setDialog({ open: true, debt: current })}
              onToggleArchive={toggleArchive}
              onDelete={() => setConfirmDebt(true)}
            />
            <DebtShareBar
              debt={current}
              busy={shareBusy}
              onShare={() => setShareOpen(true)}
              onUnshare={() => setConfirmUnshare(true)}
              onAccept={accept}
              onDecline={() => setDeclineOpen(true)}
            />
            {canPay && (
              <DebtPaymentForm
                debt={current}
                remaining={(currentSummary || current.progress).remaining}
                editing={editingPayment}
                notice={
                  current.shared && current.shareStatus === 'pending'
                    ? t('debts.share.debtor.payAccepts')
                    : null
                }
                onCancelEdit={() => setEditingPayment(null)}
                onSaved={refresh}
              />
            )}
            <DebtHistory
              key={currentId}
              debt={current}
              readOnly={!canPay}
              payments={currentSummary?.payments || []}
              autoTransactions={currentSummary?.autoTransactions || []}
              editingId={editingPayment?.id}
              onEdit={(p) => {
                setEditingPayment(p);
                document
                  .getElementById('debt-payment-form')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              onDelete={(p) => setConfirmPayment(p)}
            />
          </div>
        </div>
      )}

      <DebtFormDialog
        open={dialog.open}
        debt={dialog.debt}
        direction={tab}
        onClose={() => setDialog({ open: false, debt: null })}
        onSaved={onSaved}
      />
      <ConfirmDialog
        open={confirmDebt}
        onOpenChange={(open) => !open && setConfirmDebt(false)}
        title={t('debts.confirm.deleteDebtTitle')}
        description={t('debts.confirm.deleteDebtDesc')}
        confirmText={t('common.delete')}
        onCancel={() => setConfirmDebt(false)}
        onConfirm={deleteDebt}
      />
      {current && (
        <>
          <ShareDebtDialog
            open={shareOpen}
            debt={current}
            onClose={() => setShareOpen(false)}
            onShared={(updated) => {
              replaceDebt(updated);
              setSummaryKey((k) => k + 1);
            }}
          />
          <DeclineDebtDialog
            open={declineOpen}
            debt={current}
            busy={shareBusy}
            onClose={() => setDeclineOpen(false)}
            onConfirm={decline}
          />
          <ConfirmDialog
            open={confirmUnshare}
            onOpenChange={(open) => !open && setConfirmUnshare(false)}
            title={
              current.shareStatus === 'pending'
                ? t('debts.share.confirm.cancelTitle')
                : t('debts.share.confirm.revokeTitle')
            }
            description={
              current.shareStatus === 'pending'
                ? t('debts.share.confirm.cancelDesc', { name: current.sharedWith?.name })
                : t('debts.share.confirm.revokeDesc', { name: current.sharedWith?.name })
            }
            confirmText={
              current.shareStatus === 'pending'
                ? t('debts.share.owner.cancel')
                : t('debts.share.owner.revoke')
            }
            onCancel={() => setConfirmUnshare(false)}
            onConfirm={unshare}
          />
        </>
      )}
      <ConfirmDialog
        open={Boolean(confirmPayment)}
        onOpenChange={(open) => !open && setConfirmPayment(null)}
        title={t('debts.confirm.deletePaymentTitle')}
        description={t('debts.confirm.deletePaymentDesc')}
        confirmText={t('common.delete')}
        onCancel={() => setConfirmPayment(null)}
        onConfirm={deletePayment}
      />
    </div>
  );
}
