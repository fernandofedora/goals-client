import { useTranslation } from 'react-i18next';
import { useCurrency } from '../../../context/CurrencyContext';

const total = (list) => list.reduce((s, a) => s + a.current, 0);
const largest = (list) => list.reduce((m, a) => Math.max(m, Math.abs(a.current)), 0);

function BankRow({ acc, maxBalance }) {
  const { t } = useTranslation();
  const { money } = useCurrency();
  const pct = maxBalance > 0 ? Math.abs(acc.current) / maxBalance : 0;
  const isNeg = acc.current < 0;
  return (
    <li className="px-5 py-4 hover:bg-gray-50/60 dark:hover:bg-slate-800/30 transition-colors">
      {/* Grid so that on phones the detail line can also use the width
          under the balance: long amounts don't fit in the name column. */}
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3">
        <div
          className="row-span-2 w-9 h-9 rounded-xl flex items-center justify-center text-white text-sm font-bold shadow-sm"
          style={{ background: acc.color || '#059669' }}
        >
          {acc.name.charAt(0).toUpperCase()}
        </div>
        <p className="text-sm font-semibold text-gray-800 dark:text-gray-100 truncate">
          {acc.name}
        </p>
        <span
          className={`pl-1 text-right text-base font-bold tabular-nums ${
            isNeg ? 'text-rose-500 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
          }`}
        >
          {isNeg ? '−' : '+'}
          {money(Math.abs(acc.current))}
        </span>
        <p className="col-span-2 sm:col-span-1 text-[11px] text-gray-400">
          {t('dashboard.bankOpens', { amount: money(acc.initialBalance) })}
          &ensp;·&ensp;
          {t('dashboard.bankIncome', { amount: money(acc.income) })}
          &ensp;·&ensp;
          {t('dashboard.bankExpenses', { amount: money(acc.expense) })}
        </p>
      </div>
      <div className="mt-2.5 h-1.5 rounded-full bg-gray-100 dark:bg-slate-800 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            isNeg ? 'bg-rose-400' : 'bg-emerald-500'
          }`}
          style={{ width: `${Math.round(pct * 100)}%` }}
        />
      </div>
    </li>
  );
}

function Amount({ label, value }) {
  const { money } = useCurrency();
  return (
    <div className="flex flex-col items-end">
      <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{label}</span>
      <span
        className={`text-xl font-bold tabular-nums ${
          value >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500 dark:text-rose-400'
        }`}
      >
        {money(value)}
      </span>
    </div>
  );
}

/** Current balance of every account that counts in the totals. Hidden without accounts. */
export function BankAccountsCard({ data }) {
  const { t } = useTranslation();
  const { loading, bankBalances } = data;
  const accounts = bankBalances.filter((a) => !a.isExcludedFromTotals);
  if (!accounts.length && !loading) return null;
  const max = largest(accounts);
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[var(--border)] shadow-sm overflow-hidden">
      <div className="px-5 pt-5 pb-4 border-b border-[var(--border)] flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold tracking-tight">{t('dashboard.bankAccounts')}</h2>
          <p className="text-xs text-gray-400 mt-0.5">{t('dashboard.currentBalanceAll')}</p>
        </div>
        {accounts.length > 0 && <Amount label={t('dashboard.netWorth')} value={total(accounts)} />}
      </div>
      {loading ? (
        <div className="px-5 py-8 flex items-center gap-2 text-sm text-gray-400 animate-pulse">
          <span className="h-2 w-2 rounded-full bg-current inline-block" />
          {t('dashboard.loadingBalances')}
        </div>
      ) : (
        <ul className="divide-y divide-[var(--border)]">
          {accounts.map((acc) => (
            <BankRow key={acc.id} acc={acc} maxBalance={max} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** Accounts kept out of the totals ("do not integrate"). Hidden when there are none. */
export function IsolatedAccountsCard({ data }) {
  const { t } = useTranslation();
  const { loading, bankBalances } = data;
  const accounts = bankBalances.filter((a) => a.isExcludedFromTotals);
  if (loading || !accounts.length) return null;
  const max = largest(accounts);
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-amber-300 dark:border-amber-900/60 shadow-sm overflow-hidden">
      <div className="px-5 pt-5 pb-4 border-b border-[var(--border)] flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold tracking-tight">
              {t('dashboard.isolatedAccounts')}
            </h2>
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400">
              {t('dashboard.doNotIntegrate')}
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-0.5">{t('dashboard.isolatedSub')}</p>
        </div>
        <Amount label={t('dashboard.subtotal')} value={total(accounts)} />
      </div>
      <ul className="divide-y divide-[var(--border)]">
        {accounts.map((acc) => (
          <BankRow key={acc.id} acc={acc} maxBalance={max} />
        ))}
      </ul>
    </div>
  );
}
