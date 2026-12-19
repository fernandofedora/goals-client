import { useTranslation } from 'react-i18next';
import Button from '../ui/button';
import { cn } from '../../lib/utils';
import { canShare, shareDaysLeft } from '../../utils/debts';

const TONES = {
  info: 'bg-sky-50 border-sky-200 text-sky-900 dark:bg-sky-950/40 dark:border-sky-800 dark:text-sky-100',
  pending:
    'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-100',
  neutral: 'bg-[var(--card)] border-[var(--border)] text-[var(--foreground)]',
};

function Panel({ tone = 'neutral', title, children, actions }) {
  return (
    <section
      className={cn(
        'rounded-2xl border px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4',
        TONES[tone],
      )}
    >
      <div className="flex-1 min-w-0">
        {title && <h2 className="text-sm font-semibold">{title}</h2>}
        <p className="text-sm opacity-90 mt-0.5">{children}</p>
      </div>
      {actions && <div className="flex flex-wrap gap-2 sm:justify-end">{actions}</div>}
    </section>
  );
}

/**
 * Where a debt stands with the other person, and what can be done about it:
 * for the debtor, accept or decline a pending debt; for the owner, send,
 * cancel, stop sharing or send again.
 */
export default function DebtShareBar({ debt, busy, onShare, onUnshare, onAccept, onDecline }) {
  const { t } = useTranslation();
  const status = debt.shareStatus || 'none';
  const days = debt.shareExpiresAt ? shareDaysLeft(debt.shareExpiresAt) : 0;
  const expiresIn = t('debts.share.expiresIn', { count: days });

  if (debt.shared) {
    if (status === 'pending')
      return (
        <Panel
          tone="pending"
          title={t('debts.share.debtor.pendingTitle', { name: debt.fromName })}
          actions={
            <>
              <Button variant="outline" onClick={onDecline} disabled={busy}>
                {t('debts.share.debtor.decline')}
              </Button>
              <Button onClick={onAccept} disabled={busy}>
                {t('debts.share.debtor.accept')}
              </Button>
            </>
          }
        >
          {t('debts.share.debtor.pendingBody', { expiresIn })}
        </Panel>
      );
    return (
      <Panel tone="info">
        {t('debts.share.debtor.acceptedBody', { name: debt.fromName })}
      </Panel>
    );
  }

  const name = debt.sharedWith?.name;
  const shareButton = (label) =>
    canShare(debt) && (
      <Button variant="outline" onClick={onShare} disabled={busy}>
        {label}
      </Button>
    );

  switch (status) {
    case 'pending':
      return (
        <Panel
          tone="pending"
          title={t('debts.share.owner.pendingTitle', { name })}
          actions={
            <Button variant="outline" onClick={onUnshare} disabled={busy}>
              {t('debts.share.owner.cancel')}
            </Button>
          }
        >
          {t('debts.share.owner.pendingBody', { expiresIn })}
        </Panel>
      );
    case 'accepted':
      return (
        <Panel
          tone="info"
          title={t('debts.share.owner.acceptedTitle', { name })}
          actions={
            <Button variant="outline" onClick={onUnshare} disabled={busy}>
              {t('debts.share.owner.revoke')}
            </Button>
          }
        >
          {t('debts.share.owner.acceptedBody', { name })}
        </Panel>
      );
    case 'declined':
      return (
        <Panel
          title={t('debts.share.owner.declinedTitle', { name })}
          actions={shareButton(t('debts.share.owner.sendOther'))}
        >
          {t('debts.share.owner.declinedBody')}
        </Panel>
      );
    case 'expired':
      return (
        <Panel
          title={t('debts.share.owner.expiredTitle', { name })}
          actions={shareButton(t('debts.share.owner.resend'))}
        >
          {t('debts.share.owner.expiredBody')}
        </Panel>
      );
    default:
      if (!canShare(debt)) return null;
      return (
        <Panel actions={shareButton(t('debts.share.owner.send'))}>
          {status === 'revoked' || status === 'cancelled'
            ? t(`debts.share.owner.${status}Body`, { name })
            : t('debts.share.owner.noneBody')}
        </Panel>
      );
  }
}
