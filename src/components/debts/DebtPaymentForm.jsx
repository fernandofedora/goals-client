import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import api from '../../api';
import Button from '../ui/button';
import Input from '../ui/input';
import DateInput from '../DateInput';
import useDebtMoney from '../../hooks/useDebtMoney';
import { translateServerError } from '../../utils/serverError';
import { newRequestKey, outcomeUnknown, SAVE_TIMEOUT_MS } from '../../utils/requestKey';
import { cn } from '../../lib/utils';
import { isoToday } from '../../utils/debts';
import { FormField } from './DebtBits';

const AMOUNT_RE = /^\d+(\.\d{1,2})?$/;
const empty = () => ({ amount: '', date: isoToday(), note: '' });

/**
 * Add a payment to `debt`, or edit `editing` when set. The amount is capped by
 * what is left (plus the payment's own amount when editing).
 */
export default function DebtPaymentForm({
  debt,
  remaining,
  editing,
  notice,
  onCancelEdit,
  onSaved,
}) {
  const { t } = useTranslation();
  const { symbol, money } = useDebtMoney(debt);
  const uid = useId();
  const fieldId = (name) => `${uid}-${name}`;
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  // Reused by every retry of the same new payment; renewed once it is saved.
  const createKey = useRef(null);

  useEffect(() => {
    setError('');
    createKey.current = newRequestKey();
    setForm(
      editing
        ? {
            amount: String(Number(editing.amount)),
            date: editing.date,
            note: editing.note || '',
          }
        : empty(),
    );
  }, [editing, debt.publicId]);

  const max = Math.round((remaining + (editing ? Number(editing.amount) : 0)) * 100) / 100;
  const dir = debt.direction;

  const onField = (e) => {
    setError('');
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const amount = String(form.amount).trim();
    if (!AMOUNT_RE.test(amount) || !(Number(amount) > 0))
      return setError(t('debts.payment.errors.amount'));
    if (Number(amount) > max + 0.005)
      return setError(t('debts.payment.errors.tooHigh', { amount: money(max) }));
    if (!form.date) return setError(t('debts.payment.errors.date'));
    const body = {
      amount: Number(amount),
      date: form.date,
      note: form.note.trim() || null,
    };
    setSaving(true);
    try {
      const config = { timeout: SAVE_TIMEOUT_MS };
      if (editing) await api.put(`/debts/payments/${editing.id}`, body, config);
      else
        await api.post(
          `/debts/${debt.publicId}/payments`,
          { ...body, requestId: createKey.current },
          config,
        );
      toast.success(editing ? t('debts.toast.paymentUpdated') : t('debts.toast.paymentAdded'));
      if (editing) onCancelEdit();
      else {
        setForm(empty());
        createKey.current = newRequestKey();
      }
      onSaved();
    } catch (err) {
      setError(
        outcomeUnknown(err)
          ? t('errors.unconfirmedSave')
          : translateServerError(err, t, 'debts.toast.paymentFailed'),
      );
    } finally {
      setSaving(false);
    }
  };

  const paidOff = max <= 0;

  return (
    <section
      id="debt-payment-form"
      className="scroll-mt-4 bg-white dark:bg-slate-900 rounded-2xl border border-[var(--border)] shadow-sm"
    >
      <div
        className={cn(
          'px-5 pt-5 pb-4',
          !paidOff && 'border-b border-[var(--border)]',
        )}
      >
        <h2 className="text-base font-semibold tracking-tight">
          {editing ? t('debts.payment.editTitle') : t(`debts.payment.addTitle.${dir}`)}
        </h2>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
          {paidOff
            ? t(`debts.payment.paidOffHint.${dir}`)
            : editing
              ? t('debts.payment.maxEditHint', { amount: money(max) })
              : t('debts.payment.maxHint', { amount: money(max) })}
        </p>
      </div>
      {!paidOff && (
        <form onSubmit={submit} noValidate className="px-5 py-5 space-y-4">
          {notice && !editing && (
            <p className="text-xs rounded-lg px-3 py-2 bg-sky-50 text-sky-800 border border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800">
              {notice}
            </p>
          )}
          {debt.linkedCategory && !editing && (
            <p className="text-xs rounded-lg px-3 py-2 bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
              {t(`debts.payment.linkedNotice.${dir}`, {
                name: debt.linkedCategory.name,
              })}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField id={fieldId('amount')} label={t('debts.payment.amount', { symbol })}>
              <Input
                id={fieldId('amount')}
                name="amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                max={max}
                value={form.amount}
                onChange={onField}
                placeholder="0.00"
              />
            </FormField>
            <FormField id={fieldId('date')} label={t('debts.payment.date')}>
              <DateInput
                id={fieldId('date')}
                name="date"
                value={form.date}
                onChange={onField}
              />
            </FormField>
            <FormField id={fieldId('note')} label={t('debts.payment.note')}>
              <Input
                id={fieldId('note')}
                name="note"
                value={form.note}
                maxLength={255}
                onChange={onField}
                placeholder={t('debts.payment.notePlaceholder')}
              />
            </FormField>
          </div>
          {error && (
            <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            {editing && (
              <Button variant="outline" onClick={onCancelEdit}>
                {t('common.cancel')}
              </Button>
            )}
            {!editing && (
              <Button
                variant="outline"
                onClick={() => setForm((f) => ({ ...f, amount: String(max) }))}
              >
                {t(`debts.payment.payAll.${dir}`)}
              </Button>
            )}
            <Button type="submit" disabled={saving}>
              {saving
                ? t('debts.payment.saving')
                : editing
                  ? t('debts.payment.update')
                  : t(`debts.payment.add.${dir}`)}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
