import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import api from '../../api';
import Button from '../ui/button';
import Input from '../ui/input';
import Select from '../ui/select';
import SheetDialog from '../ui/sheet-dialog';
import DateInput from '../DateInput';
import useDiscardGuard from '../../hooks/useDiscardGuard';
import { useCurrency } from '../../context/CurrencyContext';
import { translateServerError } from '../../utils/serverError';
import { newRequestKey, outcomeUnknown, SAVE_TIMEOUT_MS } from '../../utils/requestKey';
import { cn } from '../../lib/utils';
import { DIRECTIONS, isoToday, paymentTypeOf } from '../../utils/debts';
import { categoryOptions } from '../../utils/categories';
import { FormField } from './DebtBits';

const AMOUNT_RE = /^\d+(\.\d{1,2})?$/;

const toForm = (debt, direction) =>
  debt
    ? {
        direction: debt.direction,
        name: debt.name,
        counterpartyName: debt.counterpartyName || '',
        principalAmount: String(Number(debt.principalAmount)),
        initialPaid:
          Number(debt.initialPaid) > 0 ? String(Number(debt.initialPaid)) : '',
        startDate: debt.startDate,
        dueDate: debt.dueDate || '',
        note: debt.note || '',
        linkedCategoryId: debt.linkedCategoryId
          ? String(debt.linkedCategoryId)
          : '',
      }
    : {
        direction,
        name: '',
        counterpartyName: '',
        principalAmount: '',
        initialPaid: '',
        startDate: isoToday(),
        dueDate: '',
        note: '',
        linkedCategoryId: '',
      };

/** Create or edit a debt. `debt` null means a new one in `direction`. */
export default function DebtFormDialog({ open, debt, direction, onClose, onSaved }) {
  const { t } = useTranslation();
  const { symbol } = useCurrency();
  const uid = useId();
  const fieldId = (name) => `${uid}-${name}`;
  const initial = useMemo(() => toForm(debt, direction), [debt, direction]);
  const [form, setForm] = useState(initial);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState([]);
  // One key per opening: every retry of this create reuses it (see requestKey).
  const createKey = useRef(null);

  useEffect(() => {
    if (open) {
      setForm(initial);
      setError('');
      createKey.current = newRequestKey();
    }
  }, [open, initial]);

  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    api
      .get('/categories')
      .then((res) => alive && setCategories(res.data || []))
      .catch(() => alive && setCategories([]));
    return () => {
      alive = false;
    };
  }, [open]);

  // Expenses pay off what I owe; income pays off what I am owed.
  const categoryChoices = useMemo(
    () =>
      categoryOptions(
        categories.filter((c) => c.type === paymentTypeOf(form.direction)),
      ),
    [categories, form.direction],
  );

  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const { requestClose, discardDialog } = useDiscardGuard({ dirty, onClose });

  const set = (patch) => {
    setError('');
    setForm((f) => ({ ...f, ...patch }));
  };
  const onField = (e) => set({ [e.target.name]: e.target.value });

  const validate = () => {
    const amount = String(form.principalAmount).trim();
    const paid = String(form.initialPaid).trim();
    if (!form.name.trim()) return t('debts.form.errors.name');
    if (!AMOUNT_RE.test(amount) || !(Number(amount) > 0))
      return t('debts.form.errors.amount');
    if (paid && !AMOUNT_RE.test(paid)) return t('debts.form.errors.initialPaid');
    if (paid && Number(paid) > Number(amount))
      return t('debts.form.errors.initialPaidTooHigh');
    if (!form.startDate) return t('debts.form.errors.startDate');
    if (form.dueDate && form.dueDate < form.startDate)
      return t('debts.form.errors.dueBeforeStart');
    return '';
  };

  const submit = async (e) => {
    e.preventDefault();
    const problem = validate();
    if (problem) return setError(problem);
    const body = {
      direction: form.direction,
      name: form.name.trim(),
      counterpartyName: form.counterpartyName.trim() || null,
      principalAmount: Number(form.principalAmount),
      initialPaid: form.initialPaid ? Number(form.initialPaid) : 0,
      startDate: form.startDate,
      dueDate: form.dueDate || null,
      note: form.note.trim() || null,
      linkedCategoryId: form.linkedCategoryId
        ? Number(form.linkedCategoryId)
        : null,
    };
    setSaving(true);
    try {
      const config = { timeout: SAVE_TIMEOUT_MS };
      const res = debt
        ? await api.put(`/debts/${debt.publicId}`, body, config)
        : await api.post('/debts', { ...body, publicId: createKey.current }, config);
      toast.success(debt ? t('debts.toast.updated') : t('debts.toast.created'));
      onSaved(res.data);
      onClose();
    } catch (err) {
      setError(
        outcomeUnknown(err)
          ? t('errors.unconfirmedSave')
          : translateServerError(err, t, 'debts.toast.saveFailed'),
      );
    } finally {
      setSaving(false);
    }
  };

  const dir = form.direction;
  // While shared, the debt stays "owed to me" without a linked category, and
  // once accepted its amounts belong to both sides (the server enforces it).
  const shareActive = ['pending', 'accepted'].includes(debt?.shareStatus);
  const amountLocked = debt?.shareStatus === 'accepted';
  const amountHint = amountLocked
    ? t('debts.share.form.amountLocked')
    : debt?.shareStatus === 'pending'
      ? t('debts.share.form.amountRestarts')
      : undefined;
  return (
    <>
      <SheetDialog
        open={open}
        onOpenChange={(v) => !v && requestClose()}
        title={debt ? t('debts.form.editTitle') : t('debts.form.newTitle')}
      >
        <form onSubmit={submit} noValidate className="space-y-4">
          {!shareActive && (
            <fieldset>
              <legend className="text-xs font-semibold uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-1.5">
                {t('debts.form.direction')}
              </legend>
              <div className="grid grid-cols-2 gap-2">
                {DIRECTIONS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={dir === d}
                    onClick={() =>
                      set(
                        d === dir
                          ? { direction: d }
                          : { direction: d, linkedCategoryId: '' },
                      )
                    }
                    className={cn(
                      'min-h-11 rounded-lg border px-3 py-2 text-sm font-medium transition-colors cursor-pointer text-left',
                      dir === d
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300'
                        : 'border-[var(--border)] text-gray-600 dark:text-gray-300 hover:border-indigo-400',
                  )}
                >
                  <span className="block">{t(`debts.tabs.${d}`)}</span>
                  <span className="block text-xs font-normal text-[var(--muted-foreground)]">
                    {t(`debts.form.directionHint.${d}`)}
                  </span>
                </button>
              ))}
            </div>
          </fieldset>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id={fieldId('name')} label={t('debts.form.name')}>
              <Input
                id={fieldId('name')}
                name="name"
                value={form.name}
                maxLength={255}
                onChange={onField}
                placeholder={t(`debts.form.namePlaceholder.${dir}`)}
                autoFocus
              />
            </FormField>
            <FormField
              id={fieldId('counterparty')}
              label={t(`debts.form.counterparty.${dir}`)}
            >
              <Input
                id={fieldId('counterparty')}
                name="counterpartyName"
                value={form.counterpartyName}
                maxLength={255}
                onChange={onField}
                placeholder={t(`debts.form.counterpartyPlaceholder.${dir}`)}
              />
            </FormField>
            <FormField
              id={fieldId('amount')}
              label={t('debts.form.principal', { symbol })}
              hint={amountHint}
            >
              <Input
                id={fieldId('amount')}
                name="principalAmount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                disabled={amountLocked}
                value={form.principalAmount}
                onChange={onField}
                placeholder="0.00"
              />
            </FormField>
            <FormField
              id={fieldId('initialPaid')}
              label={t('debts.form.initialPaid', { symbol })}
              hint={t(`debts.form.initialPaidHint.${dir}`)}
            >
              <Input
                id={fieldId('initialPaid')}
                name="initialPaid"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                disabled={amountLocked}
                value={form.initialPaid}
                onChange={onField}
                placeholder="0.00"
              />
            </FormField>
            <FormField id={fieldId('start')} label={t('debts.form.startDate')}>
              <DateInput
                id={fieldId('start')}
                name="startDate"
                value={form.startDate}
                onChange={onField}
              />
            </FormField>
            <FormField id={fieldId('due')} label={t('debts.form.dueDate')}>
              <DateInput
                id={fieldId('due')}
                name="dueDate"
                value={form.dueDate}
                min={form.startDate || undefined}
                onChange={onField}
                placeholder={t('debts.form.noDueDate')}
              />
            </FormField>
          </div>
          {!shareActive && (
            <FormField
              id={fieldId('category')}
              label={t('debts.form.linkedCategory')}
              hint={t(`debts.form.linkedCategoryHint.${dir}`)}
            >
              <Select
                id={fieldId('category')}
                name="linkedCategoryId"
                value={form.linkedCategoryId}
                onChange={onField}
              >
                <option value="">{t('debts.form.noCategory')}</option>
                {categoryChoices.map((o) => (
                  <option key={o.id} value={String(o.id)}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </FormField>
          )}
          <FormField id={fieldId('note')} label={t('debts.form.note')}>
            <Input
              id={fieldId('note')}
              name="note"
              value={form.note}
              maxLength={500}
              onChange={onField}
            />
          </FormField>

          {error && (
            <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" onClick={requestClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving
                ? t('debts.form.saving')
                : debt
                  ? t('common.save')
                  : t('debts.form.create')}
            </Button>
          </div>
        </form>
        {discardDialog}
      </SheetDialog>
    </>
  );
}
