import { isPrivacyOn, PRIVACY_MASK } from './privacy';

// Amounts look the same in both languages and in the emails (goals-server
// utils/money.js): comma thousands, dot decimals, always two decimals.
const AMOUNT = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 2450 → "2,450.00" (no symbol). */
export const groupedAmount = (value) => AMOUNT.format(Number(value) || 0);

/** Puts the minus before the currency symbol: −$12.00, not $-12.00. */
export const signedMoney = (value, money) =>
  `${value < 0 ? '−' : ''}${money(Math.abs(value))}`;

/** Axis-friendly short number: 950 → "950", 1500 → "1.5k", 2000 → "2k", 1.2e6 → "1.2M". */
export function compactNumber(value) {
  const n = Number(value) || 0;
  const abs = Math.abs(n);
  const short = (x) => String(Number(x.toFixed(1)));
  if (abs >= 1e6) return `${short(n / 1e6)}M`;
  if (abs >= 1e3) return `${short(n / 1e3)}k`;
  return String(Number(n.toFixed(2)));
}

export function formatAmount(
  value,
  { currencySymbol = '$', fallback = '—' } = {},
) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  if (isPrivacyOn()) return PRIVACY_MASK;
  return `${currencySymbol}${groupedAmount(n)}`;
}
