import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useCurrency } from '../../../context/CurrencyContext';
import { PANEL } from './panel';

/** Opening and closing balance of the chosen month. */
export function MonthlyBalanceCard({ data }) {
  const { t } = useTranslation();
  const { money } = useCurrency();
  const { filters, initialBalance, finalBalance } = data;
  return (
    <div className={PANEL}>
      <h3 className="text-base font-semibold mb-1">{t('dashboard.monthlyBalance')}</h3>
      <p className="text-xs text-gray-400 mb-4">{t('dashboard.openingVsClosing')}</p>
      {filters.period === 'all' ? (
        <p className="text-sm text-gray-400">{t('dashboard.selectMonthView')}</p>
      ) : initialBalance == null || finalBalance == null ? (
        <p className="text-sm text-gray-400 animate-pulse">{t('dashboard.loading')}</p>
      ) : (
        <div className="flex flex-col gap-4">
          {[
            { key: 'opening', label: t('dashboard.opening'), value: initialBalance, color: '#059669' },
            { key: 'closing', label: t('dashboard.closing'), value: finalBalance, color: '#f59e0b' },
          ].map(({ key, label, value, color }) => (
            <div
              key={key}
              className="flex items-center justify-between rounded-xl p-4"
              style={{ background: color + '18', border: `1px solid ${color}33` }}
            >
              <div>
                <p
                  className="text-xs font-semibold uppercase tracking-widest mb-1"
                  style={{ color }}
                >
                  {label}
                </p>
                <p className="text-xl font-bold tabular-nums" style={{ color }}>
                  {money(value)}
                </p>
              </div>
              <span className="text-3xl opacity-20">{key === 'opening' ? '⬆' : '⬇'}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** How the period's spending splits between cash, cards and accounts. */
export function PaymentMethodsCard({ data }) {
  const { t } = useTranslation();
  const { money } = useCurrency();
  const { summary } = data;

  const totals = useMemo(() => {
    const cash = Number(summary?.paymentMethods?.cash || 0);
    const card = Number(summary?.paymentMethods?.card || 0);
    const account = Number(summary?.paymentMethods?.account || 0);
    const total = cash + card + account;
    const pct = (v) => (total > 0 ? Math.round((v / total) * 1000) / 10 : 0);
    return { cash, card, account, total, pct };
  }, [summary]);

  return (
    <div className={PANEL}>
      <h3 className="text-base font-semibold mb-1">{t('dashboard.paymentMethods')}</h3>
      <p className="text-xs text-gray-400 mb-4">{t('dashboard.expenseSplit')}</p>
      <div className="space-y-3">
        {[
          { key: 'cash', label: t('dashboard.cash'), color: '#059669', icon: '💵' },
          { key: 'card', label: t('dashboard.creditCards'), color: '#0ea5e9', icon: '💳' },
          { key: 'account', label: t('dashboard.account'), color: '#f59e0b', icon: '🏦' },
        ].map(({ key, label, color, icon }) => (
          <div
            key={key}
            className="rounded-xl p-4 flex items-center justify-between"
            style={{ background: color + '12', border: `1px solid ${color}30` }}
          >
            <div className="flex items-center gap-3">
              <span className="text-xl">{icon}</span>
              <div>
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{label}</p>
                <p className="text-lg font-bold tabular-nums" style={{ color }}>
                  {money(totals[key])}
                </p>
              </div>
            </div>
            <span className="text-sm font-semibold" style={{ color }}>
              {totals.pct(totals[key])}%
            </span>
          </div>
        ))}
        <div className="text-right text-xs text-gray-400 pt-1">
          {t('dashboard.totalSpent')}{' '}
          <span className="font-semibold text-gray-700 dark:text-gray-200">
            {money(totals.total)}
          </span>
        </div>
      </div>
    </div>
  );
}

/** What was spent with each credit card in the period. */
export function CardUsageCard({ data }) {
  const { t } = useTranslation();
  const { money } = useCurrency();
  const { summary, cards } = data;

  const usage = useMemo(() => {
    const map = summary?.perCard || {};
    return Object.keys(map).map((name) => {
      const info = cards.find((c) => c.name === name) || {};
      return {
        name,
        amount: Number(map[name] || 0),
        color: info.color || '#0ea5e9',
        last4: info.last4 || '',
      };
    });
  }, [summary, cards]);

  return (
    <div className={PANEL}>
      <h3 className="text-base font-semibold mb-1">{t('dashboard.cardUsage')}</h3>
      <p className="text-xs text-gray-400 mb-4">{t('dashboard.spendingPerCard')}</p>
      {usage.length === 0 ? (
        <p className="text-sm text-gray-400">{t('dashboard.noCardExpenses')}</p>
      ) : (
        <div className="space-y-3">
          {usage.map((c) => (
            <div
              key={c.name}
              className="flex items-center justify-between rounded-xl p-4"
              style={{ background: c.color + '12', border: `1px solid ${c.color}30` }}
            >
              <div className="flex items-center gap-3">
                <span className="text-xl">💳</span>
                <div>
                  <p className="text-sm font-semibold text-gray-800 dark:text-white">{c.name}</p>
                  {c.last4 && <p className="text-xs text-gray-400">•••• {c.last4}</p>}
                </div>
              </div>
              <p className="text-lg font-bold tabular-nums" style={{ color: c.color }}>
                {money(c.amount)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
