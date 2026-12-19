import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import api from '../api';
import NavIcon from './NavIcon';
import { cn } from '../lib/utils';
import { currencyMap, useCurrency } from '../context/CurrencyContext';
import { groupedAmount } from '../utils/format';
import { PRIVACY_MASK } from '../utils/privacy';
import { intlLocale } from '../utils/dateLocale';

const POLL_MS = 60 * 1000;

// Notifications whose debt the reader can no longer open.
const NO_LINK = new Set(['debt_cancelled', 'debt_revoked']);

function timeAgo(iso) {
  const seconds = Math.round((new Date(iso) - Date.now()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(intlLocale(), { numeric: 'auto' });
  const steps = [
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  for (const [unit, size] of steps)
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  return rtf.format(0, 'minute');
}

/**
 * The header bell: unread badge, refreshed every minute and when the tab
 * comes back, and a menu with the latest notifications.
 */
export default function NotificationBell({ className }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { privacyMode } = useCurrency();
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const ref = useRef(null);

  const refreshCount = useCallback(() => {
    api
      .get('/notifications/unread-count')
      .then(({ data }) => setCount(data.unreadCount || 0))
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshCount();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refreshCount();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === 'visible' && refreshCount();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refreshCount]);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!open) return undefined;
    api
      .get('/notifications', { params: { limit: 20 } })
      .then(({ data }) => {
        setItems(data.items || []);
        setCount(data.unreadCount || 0);
      })
      .catch(() => setItems([]));
    const onDown = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const amountOf = (data) => {
    if (privacyMode) return PRIVACY_MASK;
    const symbol = currencyMap.get(data.currency)?.symbol ?? '';
    return `${symbol}${groupedAmount(data.amount)}`;
  };

  const textOf = (n) =>
    t(`notifications.types.${n.type}`, {
      defaultValue: t('notifications.types.generic'),
      name: n.data?.fromName || '',
      debt: n.data?.debtName || '',
      amount: amountOf(n.data || {}),
      count: n.data?.daysLeft ?? 0,
    });

  const openItem = (n) => {
    if (!n.readAt) {
      setItems((list) =>
        list.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x)),
      );
      setCount((c) => Math.max(0, c - 1));
      api.post(`/notifications/${n.id}/read`).catch(() => {});
    }
    if (n.data?.debtPublicId && !NO_LINK.has(n.type)) {
      setOpen(false);
      navigate(`/plans/debts?debt=${n.data.debtPublicId}`);
    }
  };

  const readAll = () => {
    setItems((list) => list?.map((x) => ({ ...x, readAt: x.readAt || new Date().toISOString() })));
    setCount(0);
    api.post('/notifications/read-all').catch(refreshCount);
  };

  const label =
    count > 0 ? t('notifications.labelUnread', { count }) : t('notifications.label');

  return (
    <div className={cn('relative', className)} ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={label}
        title={label}
        className="relative size-11 lg:size-9 flex items-center justify-center rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
      >
        <NavIcon name="bell" size={18} />
        {count > 0 && (
          <span
            aria-hidden="true"
            className="absolute top-1.5 right-1.5 lg:top-0.5 lg:right-0.5 min-w-4 h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold leading-4 text-center tabular-nums"
          >
            {count > 9 ? '9+' : count}
          </span>
        )}
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={t('notifications.title')}
          className="absolute right-0 top-full mt-2 w-[min(22rem,calc(100vw-1rem))] max-h-[70vh] overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-xl z-40"
        >
          <div className="sticky top-0 flex items-center justify-between gap-2 px-4 py-3 border-b border-[var(--border)] bg-[var(--card)]">
            <h2 className="text-sm font-semibold text-[var(--foreground)]">
              {t('notifications.title')}
            </h2>
            {count > 0 && (
              <button
                type="button"
                onClick={readAll}
                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                {t('notifications.readAll')}
              </button>
            )}
          </div>
          {items === null && (
            <p className="px-4 py-8 text-center text-sm text-[var(--muted-foreground)]">
              {t('common.loading')}
            </p>
          )}
          {items?.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-[var(--muted-foreground)]">
              {t('notifications.empty')}
            </p>
          )}
          {items?.length > 0 && (
            <ul className="py-1">
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => openItem(n)}
                    className="w-full text-left flex gap-3 px-4 py-3 hover:bg-[var(--muted)] cursor-pointer"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'mt-1.5 size-2 rounded-full flex-shrink-0',
                        n.readAt ? 'bg-transparent' : 'bg-indigo-600',
                      )}
                    />
                    <span className="min-w-0">
                      <span
                        className={cn(
                          'block text-sm',
                          n.readAt
                            ? 'text-[var(--muted-foreground)]'
                            : 'text-[var(--foreground)] font-medium',
                        )}
                      >
                        {textOf(n)}
                      </span>
                      <span className="block text-xs text-[var(--muted-foreground)] mt-0.5">
                        {!n.readAt && <span className="sr-only">{t('notifications.unread')} · </span>}
                        {timeAgo(n.createdAt)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
