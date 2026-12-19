import { intlLocale } from './dateLocale';

export const DIRECTIONS = ['owed_to_me', 'i_owe'];

/** Today as YYYY-MM-DD in the browser's time zone. */
export function isoToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const formatDay = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(intlLocale(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

/** The transaction type that pays a debt off: expenses for i_owe, income otherwise. */
export const paymentTypeOf = (direction) =>
  direction === 'i_owe' ? 'expense' : 'income';

// Sharing (#119). A debt someone shared with me comes from /debts/shared with
// `shared: true`; my own debts carry `shareStatus` and `sharedWith`.
const SHARE_ACTIVE = ['pending', 'accepted'];
export const isShareActive = (debt) => SHARE_ACTIVE.includes(debt?.shareStatus);

/** Whole days left on a pending share (0 on its last day). */
export const shareDaysLeft = (expiresAt) =>
  Math.max(0, Math.ceil((new Date(expiresAt) - Date.now()) / 86400000));

/** Whether I can send this debt of mine to the person who owes it. */
export const canShare = (debt) =>
  !debt.shared &&
  debt.direction === 'owed_to_me' &&
  debt.status === 'active' &&
  !debt.linkedCategory &&
  !isShareActive(debt);
