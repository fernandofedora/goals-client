import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import api from '../../api';
import { useCurrency } from '../../context/CurrencyContext';
import { onTransactionsChanged } from '../../utils/transactionEvents';
import { DIRECTIONS, formatDay } from '../../utils/debts';
import { DebtStatusBadge, ProgressBar } from './DebtBits';

const SHOWN = 3;

// Soonest due date first; debts without one go last, larger balances first.
const byDueDate = (a, b) => {
  if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate)
    return a.dueDate < b.dueDate ? -1 : 1;
  if (Boolean(a.dueDate) !== Boolean(b.dueDate)) return a.dueDate ? -1 : 1;
  return b.progress.remaining - a.progress.remaining;
};

/**
 * What is owed both ways and the debts due soonest. Hidden while the user has
 * no active debt, so the Dashboard stays the same for everyone else.
 */
export default function DashboardDebts({ refreshKey }) {
  const { t } = useTranslation();
  const { money } = useCurrency();
  const [debts, setDebts] = useState(null);
  const [tick, setTick] = useState(0);

  // Linked categories turn transactions into payments, so refresh with them.
  useEffect(() => onTransactionsChanged(() => setTick((n) => n + 1)), []);
  useEffect(() => {
    let alive = true;
    api
      .get('/debts')
      .then((res) => alive && setDebts(res.data || []))
      // Without data the card simply stays out of the Dashboard.
      .catch(() => alive && setDebts([]));
    return () => {
      alive = false;
    };
  }, [refreshKey, tick]);

  const active = (debts || []).filter((d) => d.status === 'active');
  if (!active.length) return null;

  const totals = Object.fromEntries(
    DIRECTIONS.map((dir) => [
      dir,
      active
        .filter((d) => d.direction === dir)
        .reduce((sum, d) => sum + d.progress.remaining, 0),
    ]),
  );
  const open = active.filter((d) => !d.progress.paidOff).sort(byDueDate);
  const shown = open.slice(0, SHOWN);

  return (
    <section className="bg-white dark:bg-slate-900 rounded-2xl border border-[var(--border)] shadow-sm p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-[var(--foreground)]">
            {t('dashboard.debts.title')}
          </h3>
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
            {t('dashboard.debts.subtitle')}
          </p>
        </div>
        <Link
          to="/plans/debts"
          className="flex-shrink-0 inline-flex items-center min-h-11 sm:min-h-0 text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:underline rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          {t('dashboard.debts.viewAll')}
        </Link>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3">
        {DIRECTIONS.map((dir) => (
          <div
            key={dir}
            className="rounded-xl border border-[var(--border)] bg-[var(--muted)]/40 px-3 py-2.5"
          >
            <dt className="text-xs font-medium text-[var(--muted-foreground)]">
              {t(`debts.tabs.${dir}`)}
            </dt>
            <dd className="mt-0.5 text-lg font-semibold tabular-nums text-[var(--foreground)]">
              {money(totals[dir])}
            </dd>
          </div>
        ))}
      </dl>

      {shown.length > 0 && (
        <ul className="mt-4 -mx-2 space-y-1">
          {shown.map((debt) => (
            <li key={debt.publicId}>
              <Link
                to={`/plans/debts?debt=${debt.publicId}`}
                className="block rounded-md px-2 py-2 cursor-pointer hover:bg-[var(--muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              >
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate font-medium text-[var(--foreground)]">
                    {debt.name}
                  </span>
                  <span className="flex-shrink-0 tabular-nums text-[var(--foreground)]">
                    {t('debts.summary.remaining', {
                      amount: money(debt.progress.remaining),
                    })}
                  </span>
                </div>
                <div className="mt-1.5">
                  <ProgressBar pct={debt.progress.progressPercent} />
                </div>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-[var(--muted-foreground)]">
                  <span className="flex items-center gap-2">
                    {t(`debts.tabs.${debt.direction}`)}
                    <DebtStatusBadge status={debt.progress.status} />
                  </span>
                  <span>
                    {debt.dueDate
                      ? t('debts.summary.dueOn', { date: formatDay(debt.dueDate) })
                      : t('dashboard.debts.noDueDate')}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {open.length > SHOWN && (
        <p className="mt-2 text-xs text-[var(--muted-foreground)]">
          {t('dashboard.debts.more', { count: open.length - SHOWN })}
        </p>
      )}
    </section>
  );
}
