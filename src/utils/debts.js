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
