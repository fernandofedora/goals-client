import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import IconButton from '../ui/icon-button';
import Select from '../ui/select';
import useDebtMoney from '../../hooks/useDebtMoney';
import { cn } from '../../lib/utils';
import { formatDay } from '../../utils/debts';
import { EditIcon, TrashIcon } from './DebtBits';

const PAGE_SIZES = [5, 10, 20];

function SourceBadge({ auto }) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider whitespace-nowrap',
        auto
          ? 'bg-violet-100 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300'
          : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300',
      )}
    >
      {auto ? t('debts.history.auto') : t('debts.history.manual')}
    </span>
  );
}

/**
 * Payments of a debt, newest first: manual ones (editable) and the linked
 * category's transactions (read-only, managed from Transactions). A list on
 * phones, a table from `sm` up.
 */
export default function DebtHistory({
  debt,
  payments,
  readOnly = false,
  autoTransactions = [],
  editingId,
  onEdit,
  onDelete,
}) {
  const { t } = useTranslation();
  const { money } = useDebtMoney(debt);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const rows = useMemo(
    () =>
      [
        ...payments.map((p, i) => ({
          // The other side's payments on a shared debt come without id or note.
          key: p.id ? `m-${p.id}` : `o-${i}`,
          auto: false,
          theirs: p.mine === false,
          date: p.date,
          amount: p.amount,
          text: p.mine === false ? t('debts.share.history.theirs') : p.note,
          payment: p,
        })),
        ...autoTransactions.map((tx) => ({
          key: `a-${tx.id}`,
          auto: true,
          date: tx.date,
          amount: tx.amount,
          text: tx.description,
        })),
      ].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    [payments, autoTransactions, t],
  );
  const hasAuto = autoTransactions.length > 0;

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);
  const visible = rows.slice((page - 1) * pageSize, page * pageSize);

  const actions = (row) =>
    row.auto || row.theirs || readOnly ? (
      <span
        className="text-xs text-gray-400 dark:text-gray-500"
        title={row.auto ? t('debts.history.autoHint') : undefined}
      >
        —
      </span>
    ) : (
      <div className="flex items-center justify-end gap-1 flex-shrink-0">
        <IconButton onClick={() => onEdit(row.payment)} title={t('debts.history.edit')}>
          <EditIcon />
        </IconButton>
        <IconButton
          onClick={() => onDelete(row.payment)}
          title={t('debts.history.delete')}
          danger
        >
          <TrashIcon />
        </IconButton>
      </div>
    );

  const isEditing = (row) => !row.auto && row.payment.id && editingId === row.payment.id;

  const pagerButton =
    'min-h-11 sm:min-h-0 px-3 py-1.5 text-xs rounded-lg border border-[var(--border)] text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-800 disabled:opacity-40 font-medium cursor-pointer disabled:cursor-default';
  const th =
    'px-4 py-2.5 text-left text-[11px] font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400';

  return (
    <section className="bg-white dark:bg-slate-900 rounded-2xl border border-[var(--border)] shadow-sm overflow-hidden">
      <div className="px-5 pt-5 pb-4 border-b border-[var(--border)] flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight">{t('debts.history.title')}</h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            {t('debts.history.records', { count: rows.length })}
          </p>
        </div>
        {rows.length > PAGE_SIZES[0] && (
          <label className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
            {t('debts.history.show')}
            <Select
              value={String(pageSize)}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
            >
              {PAGE_SIZES.map((n) => (
                <option key={n} value={String(n)}>
                  {n}
                </option>
              ))}
            </Select>
            {t('debts.history.perPage')}
          </label>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 px-5 gap-1 text-center">
          <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
            {t('debts.history.empty')}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {t('debts.history.emptyHint')}
          </p>
        </div>
      ) : (
        <>
          <ul className="sm:hidden divide-y divide-[var(--border)]">
            {visible.map((row) => (
              <li
                key={row.key}
                className={cn(
                  'px-4 py-3 flex items-center gap-3',
                  isEditing(row) && 'bg-indigo-50/60 dark:bg-indigo-950/30',
                )}
              >
                <div className="flex-1 min-w-0 space-y-0.5">
                  <p className="text-sm font-medium text-gray-800 dark:text-gray-100 tabular-nums flex items-center gap-2">
                    {formatDay(row.date)}
                    {hasAuto && <SourceBadge auto={row.auto} />}
                  </p>
                  {row.text && (
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate" title={row.text}>
                      {row.text}
                    </p>
                  )}
                </div>
                <span className="text-sm font-semibold tabular-nums whitespace-nowrap text-emerald-600 dark:text-emerald-400">
                  {money(row.amount)}
                </span>
                {actions(row)}
              </li>
            ))}
          </ul>

          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-slate-800/50 border-b border-[var(--border)]">
                  <th className={th}>{t('debts.history.colDate')}</th>
                  <th className={th}>{t('debts.history.colNote')}</th>
                  {hasAuto && <th className={th}>{t('debts.history.colType')}</th>}
                  <th className={cn(th, 'text-right')}>{t('debts.history.colAmount')}</th>
                  <th className="px-4 py-2.5">
                    <span className="sr-only">{t('common.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {visible.map((row) => (
                  <tr
                    key={row.key}
                    className={cn(
                      'hover:bg-gray-50/60 dark:hover:bg-slate-800/30 transition-colors',
                      isEditing(row) && 'bg-indigo-50/60 dark:bg-indigo-950/30',
                    )}
                  >
                    <td className="px-4 py-3 whitespace-nowrap text-gray-600 dark:text-gray-300 tabular-nums">
                      {formatDay(row.date)}
                    </td>
                    <td className="px-4 py-3 max-w-[260px]">
                      <span className="truncate block text-gray-700 dark:text-gray-200" title={row.text || ''}>
                        {row.text || '—'}
                      </span>
                    </td>
                    {hasAuto && (
                      <td className="px-4 py-3">
                        <SourceBadge auto={row.auto} />
                      </td>
                    )}
                    <td className="px-4 py-3 whitespace-nowrap text-right font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {money(row.amount)}
                    </td>
                    <td className="px-4 py-3 text-right">{actions(row)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="px-5 py-3 border-t border-[var(--border)] flex items-center justify-between flex-wrap gap-3">
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {t('debts.history.page', { page, total: totalPages })}
              </span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setPage((n) => Math.max(1, n - 1))}
                  disabled={page <= 1}
                  className={pagerButton}
                >
                  {t('debts.history.prev')}
                </button>
                <button
                  type="button"
                  onClick={() => setPage((n) => Math.min(totalPages, n + 1))}
                  disabled={page >= totalPages}
                  className={pagerButton}
                >
                  {t('debts.history.next')}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
