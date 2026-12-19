import { useTranslation } from 'react-i18next';
import IconButton from '../ui/icon-button';
import useDebtMoney from '../../hooks/useDebtMoney';
import {
  ArchiveIcon,
  DebtStatusBadge,
  EditIcon,
  ProgressBar,
  ProgressRing,
  TrashIcon,
} from './DebtBits';
import { formatDay } from '../../utils/debts';

/** Progress of the selected debt: ring, bar, key figures and its actions. */
export default function DebtSummary({ debt, summary, onEdit, onToggleArchive, onDelete }) {
  const { t } = useTranslation();
  const { money } = useDebtMoney(debt);
  const progress = summary || debt.progress;
  const pct = Math.round(progress.progressPercent);
  const dir = debt.direction;
  const payments = summary?.payments || [];
  const autos = summary?.autoTransactions || [];
  // Both lists come newest first; the latest of their heads is the last payment.
  const lastDate = [payments[0]?.date, autos[0]?.date].filter(Boolean).sort().pop();
  const linked = debt.linkedCategory;

  const stats = [
    {
      label: t(`debts.summary.paid.${dir}`),
      value: money(progress.paid),
    },
    {
      label: t('debts.summary.remainingLabel'),
      value: money(progress.remaining),
    },
    {
      label: t('debts.summary.payments'),
      value: payments.length + autos.length,
    },
    {
      label: t('debts.summary.lastPayment'),
      value: lastDate ? formatDay(lastDate) : '—',
    },
  ];

  return (
    <section className="bg-white dark:bg-slate-900 rounded-2xl border border-[var(--border)] shadow-sm overflow-hidden">
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-xl font-bold tracking-tight text-gray-900 dark:text-white break-words">
              {debt.name}
            </h2>
            {debt.shared ? (
              <p className="text-sm text-[var(--muted-foreground)] mt-0.5">
                {t('debts.share.sharedBy', { name: debt.fromName })}
              </p>
            ) : (
              debt.counterpartyName && (
                <p className="text-sm text-[var(--muted-foreground)] mt-0.5">
                  {t(`debts.summary.with.${dir}`, { name: debt.counterpartyName })}
                </p>
              )
            )}
            {linked && (
              <p className="mt-1.5 inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 font-medium">
                {t('debts.summary.linkedCategory', { name: linked.name })}
              </p>
            )}
          </div>
          {!debt.shared && (
            <div className="flex items-center gap-1 -mr-2 -mt-1">
              <IconButton onClick={onEdit} title={t('debts.actions.edit')}>
                <EditIcon />
              </IconButton>
              <IconButton
                onClick={onToggleArchive}
                title={
                  debt.status === 'archived'
                    ? t('debts.actions.unarchive')
                    : t('debts.actions.archive')
                }
              >
                <ArchiveIcon />
              </IconButton>
              <IconButton onClick={onDelete} title={t('debts.actions.delete')} danger>
                <TrashIcon />
              </IconButton>
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-col sm:flex-row items-center gap-6 sm:gap-8">
          <div className="relative flex-shrink-0">
            <ProgressRing pct={pct} size={124} stroke={11} />
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold text-gray-900 dark:text-white tabular-nums">
                {pct}%
              </span>
              <span className="text-[11px] text-gray-500 dark:text-gray-400 uppercase tracking-widest">
                {t(`debts.summary.ringLabel.${dir}`)}
              </span>
            </div>
          </div>

          <div className="flex-1 w-full space-y-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-600 dark:text-gray-300">
              {debt.status === 'archived' && <DebtStatusBadge status="archived" />}
              <DebtStatusBadge status={progress.status} />
              <span>{t('debts.summary.since', { date: formatDay(debt.startDate) })}</span>
              {debt.dueDate && (
                <span>{t('debts.summary.dueOn', { date: formatDay(debt.dueDate) })}</span>
              )}
              {!progress.paidOff && progress.suggestedMonthly > 0 && (
                <span className="font-medium text-gray-800 dark:text-gray-100">
                  {t('debts.summary.suggestedMonthly', {
                    amount: money(progress.suggestedMonthly),
                  })}
                </span>
              )}
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-semibold text-gray-700 dark:text-gray-200 tabular-nums">
                  {money(progress.paid)}
                </span>
                <span className="text-gray-500 dark:text-gray-400 tabular-nums">
                  {t('debts.summary.total', { amount: money(debt.principalAmount) })}
                </span>
              </div>
              <ProgressBar pct={progress.progressPercent} />
              <p className="mt-1.5 text-xs">
                {progress.paidOff ? (
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {t(`debts.summary.paidOff.${dir}`)}
                    {progress.overpaid > 0 &&
                      ` · ${t('debts.summary.overpaid', { amount: money(progress.overpaid) })}`}
                  </span>
                ) : (
                  <span className="text-gray-500 dark:text-gray-400">
                    {t('debts.summary.remaining', { amount: money(progress.remaining) })}
                  </span>
                )}
              </p>
            </div>

            {linked && (
              <p className="-mt-2 text-xs text-gray-500 dark:text-gray-400 tabular-nums">
                {t('debts.summary.breakdown', {
                  manual: money(progress.totalManual ?? 0),
                  auto: money(progress.totalAuto ?? 0),
                })}
              </p>
            )}

            <dl className="grid grid-cols-2 gap-3">
              {stats.map((s) => (
                <div
                  key={s.label}
                  className="flex flex-col-reverse bg-gray-50 dark:bg-slate-800/60 rounded-xl px-3 py-2 min-w-0"
                >
                  <dt className="text-[11px] text-gray-500 dark:text-gray-400 uppercase tracking-widest">
                    {s.label}
                  </dt>
                  <dd className="text-base font-bold tabular-nums text-gray-800 dark:text-gray-100 truncate">
                    {s.value}
                  </dd>
                </div>
              ))}
            </dl>

            {debt.note && (
              <p className="text-sm text-[var(--muted-foreground)] whitespace-pre-line break-words">
                {debt.note}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
