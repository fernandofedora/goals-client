import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '../ui/button';
import SheetDialog from '../ui/sheet-dialog';

/** "I don't recognize this debt", optionally blocking whoever sent it. */
export default function DeclineDebtDialog({ open, debt, busy, onClose, onConfirm }) {
  const { t } = useTranslation();
  const id = useId();
  const [block, setBlock] = useState(false);

  useEffect(() => {
    if (open) setBlock(false);
  }, [open]);

  return (
    <SheetDialog
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title={t('debts.share.decline.title')}
      description={t('debts.share.decline.description', { name: debt?.fromName })}
    >
      <div className="space-y-4">
        <label
          htmlFor={`${id}-block`}
          className="flex items-start gap-3 rounded-lg border border-[var(--border)] px-3 py-3 cursor-pointer"
        >
          <input
            id={`${id}-block`}
            type="checkbox"
            checked={block}
            onChange={(e) => setBlock(e.target.checked)}
            className="mt-0.5 size-4 accent-rose-600"
          />
          <span className="text-sm">
            <span className="block font-medium text-[var(--foreground)]">
              {t('debts.share.decline.block', { name: debt?.fromName })}
            </span>
            <span className="block text-xs text-[var(--muted-foreground)]">
              {t('debts.share.decline.blockHint')}
            </span>
          </span>
        </label>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button variant="destructive" onClick={() => onConfirm(block)} disabled={busy}>
            {t('debts.share.decline.confirm')}
          </Button>
        </div>
      </div>
    </SheetDialog>
  );
}
