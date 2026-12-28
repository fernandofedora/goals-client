import { useEffect, useState } from 'react';
import api from '../api';
import { onTransactionsChanged } from '../utils/transactionEvents';

/** 'YYYY-MM-DD' for the API. */
export const toISODate = (d) => (d ? d.toISOString().slice(0, 10) : null);

export const isRangeActive = ({ filterMode, dateRange }) =>
  filterMode === 'range' && !!dateRange?.from && !!dateRange?.to;

/** Query params for /stats/summary and /stats/export from the period filter. */
export function summaryParams(filters) {
  const { period, selectedYear, dateRange } = filters;
  if (isRangeActive(filters))
    return { from: toISODate(dateRange.from), to: toISODate(dateRange.to) };
  if (period === 'all') return { period: 'all' };
  if (period === 'year') return { period: String(selectedYear) };
  return { period: `${selectedYear}-${period}` };
}

/** Current balance of each account: opening balance plus its income minus its expenses. */
async function loadBankBalances() {
  const accounts = (await api.get('/accounts')).data || [];
  const txResults = await Promise.all(
    accounts.map((acc) => api.get('/transactions', { params: { accountId: acc.id } })),
  );
  return accounts.map((acc, i) => {
    const data = txResults[i].data;
    const txList = Array.isArray(data) ? data : data.items || [];
    const sum = (type) =>
      txList.filter((t) => t.type === type).reduce((s, t) => s + Number(t.amount), 0);
    const income = sum('income');
    const expense = sum('expense');
    const current = Number(acc.initialBalance || 0) + income - expense;
    return { ...acc, income, expense, current };
  });
}

/**
 * What the Dashboard cards draw for the chosen period. Cards with their own
 * data (net worth, tags, debts, budgets) load it themselves. The credit card
 * list and the account balances (one request per account) are only fetched
 * when a visible card needs them.
 */
export default function useDashboardData(filters, { needCards, needAccounts }) {
  const { period, selectedYear, filterMode, dateRange } = filters;
  const [state, setState] = useState({
    summary: null,
    allTimeSummary: null,
    initialBalance: null,
    finalBalance: null,
    cards: [],
    bankBalances: [],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  // Re-fetch after the global quick-add dialog creates a transaction.
  useEffect(() => onTransactionsChanged(() => setRefreshTick((n) => n + 1)), []);

  useEffect(() => {
    let alive = true;
    const current = { period, selectedYear, filterMode, dateRange };
    const isMonthMode =
      !isRangeActive(current) && period !== 'all' && period !== 'year';

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const prev = () => {
          const month = Number(period);
          const prevMonth = String(month === 1 ? 12 : month - 1).padStart(2, '0');
          const prevYear = month === 1 ? selectedYear - 1 : selectedYear;
          return api
            .get('/stats/summary', { params: { period: `${prevYear}-${prevMonth}` } })
            .catch(() => ({ data: null }));
        };
        const [summaryRes, cardsRes, bankBalances, allTimeRes, prevRes] =
          await Promise.all([
            api.get('/stats/summary', { params: summaryParams(current) }),
            needCards ? api.get('/cards') : { data: [] },
            needAccounts ? loadBankBalances() : [],
            isMonthMode ? api.get('/stats/summary', { params: { period: 'all' } }) : null,
            isMonthMode ? prev() : null,
          ]);
        if (!alive) return;

        let initialBalance = null;
        let finalBalance = null;
        if (isMonthMode) {
          const totals = summaryRes.data?.totals;
          const monthNet = Number(totals?.income || 0) - Number(totals?.expense || 0);
          initialBalance =
            Number(prevRes?.data?.totals?.income || 0) -
            Number(prevRes?.data?.totals?.expense || 0);
          finalBalance = initialBalance + monthNet;
        }
        setState({
          summary: summaryRes.data,
          allTimeSummary: isMonthMode ? allTimeRes.data : null,
          initialBalance,
          finalBalance,
          cards: cardsRes.data || [],
          bankBalances,
        });
      } catch (err) {
        if (alive) setError(err.response?.data?.message || 'loadFailed');
      } finally {
        if (alive) setLoading(false);
      }
    };

    load();
    return () => {
      alive = false;
    };
  }, [period, selectedYear, filterMode, dateRange, refreshTick, needCards, needAccounts]);

  return { ...state, loading, error, refreshTick };
}
