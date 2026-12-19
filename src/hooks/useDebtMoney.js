import { useCallback } from 'react';
import { currencyMap, useCurrency } from '../context/CurrencyContext';
import { groupedAmount } from '../utils/format';
import { PRIVACY_MASK } from '../utils/privacy';

const symbolOf = (code) => (code ? currencyMap.get(code)?.symbol : null);

/**
 * `{ money, symbol }` for a debt's amounts. A debt shared with me is in its
 * owner's currency, which may not be mine; everything else uses my currency.
 */
export default function useDebtMoney(debt) {
  const { money, symbol, privacyMode } = useCurrency();
  const ownerSymbol = symbolOf(debt?.currency);
  const ownerMoney = useCallback(
    (value) => (privacyMode ? PRIVACY_MASK : `${ownerSymbol}${groupedAmount(value)}`),
    [privacyMode, ownerSymbol],
  );
  return ownerSymbol ? { money: ownerMoney, symbol: ownerSymbol } : { money, symbol };
}

/** The same choice outside a single debt, e.g. for each row of a list. */
export function useDebtMoneyFor() {
  const { money, privacyMode } = useCurrency();
  return useCallback(
    (debt) => {
      const s = symbolOf(debt?.currency);
      if (!s) return money;
      return (value) => (privacyMode ? PRIVACY_MASK : `${s}${groupedAmount(value)}`);
    },
    [money, privacyMode],
  );
}
