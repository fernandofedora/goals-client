import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import api from '../../api';
import Button from '../ui/button';
import Input from '../ui/input';
import SheetDialog from '../ui/sheet-dialog';
import { translateServerError } from '../../utils/serverError';
import { FormField } from './DebtBits';

/**
 * Send a debt I'm owed to the person who owes it: type their code, confirm
 * the name it belongs to, send.
 */
export default function ShareDebtDialog({ open, debt, onClose, onShared }) {
  const { t } = useTranslation();
  const id = useId();
  const [code, setCode] = useState('');
  const [recipient, setRecipient] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCode('');
    setRecipient(null);
    setError('');
  }, [open]);

  const lookup = async (e) => {
    e.preventDefault();
    if (!code.trim()) return setError(t('debts.share.dialog.codeRequired'));
    setBusy(true);
    setError('');
    try {
      const res = await api.get('/debts/lookup', { params: { code: code.trim() } });
      setRecipient(res.data.name);
    } catch (err) {
      setError(translateServerError(err, t, 'debts.share.dialog.lookupFailed'));
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.post(`/debts/${debt.publicId}/share`, { code: code.trim() });
      toast.success(t('debts.share.toast.sent', { name: recipient }));
      onShared(res.data);
      onClose();
    } catch (err) {
      setError(translateServerError(err, t, 'debts.share.toast.sendFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SheetDialog
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title={t('debts.share.dialog.title')}
      description={t('debts.share.dialog.description')}
    >
      {!recipient ? (
        <form onSubmit={lookup} noValidate className="space-y-4">
          <FormField
            id={`${id}-code`}
            label={t('debts.share.dialog.codeLabel')}
            hint={t('debts.share.dialog.codeHint')}
          >
            <Input
              id={`${id}-code`}
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setError('');
              }}
              placeholder="ABCD-2345"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={12}
              className="font-mono tracking-widest uppercase"
              autoFocus
            />
          </FormField>
          {error && (
            <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? t('debts.share.dialog.looking') : t('debts.share.dialog.find')}
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-[var(--foreground)]">
            {t('debts.share.dialog.confirm', { debt: debt.name, name: recipient })}
          </p>
          <ul className="text-sm text-[var(--muted-foreground)] list-disc pl-5 space-y-1">
            <li>{t('debts.share.dialog.point15Days')}</li>
            <li>{t('debts.share.dialog.pointSees')}</li>
            <li>{t('debts.share.dialog.pointPayments')}</li>
          </ul>
          {error && (
            <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRecipient(null)} disabled={busy}>
              {t('debts.share.dialog.back')}
            </Button>
            <Button onClick={send} disabled={busy}>
              {busy
                ? t('debts.share.dialog.sending')
                : t('debts.share.dialog.send', { name: recipient })}
            </Button>
          </div>
        </div>
      )}
    </SheetDialog>
  );
}
