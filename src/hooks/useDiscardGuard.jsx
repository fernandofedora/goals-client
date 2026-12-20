import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import ConfirmDialog from '../components/ui/confirm-dialog';

/**
 * Asks before a form dialog with unsaved changes closes.
 *
 * Route every close through `requestClose` (Radix `onOpenChange(false)` covers
 * the X, a click outside and Escape). Without changes it closes right away.
 *
 * Render `discardDialog` inside the dialog's content, not next to it. On touch
 * screens Radix reports a press outside after the tap, so a sibling's "Keep
 * editing" would count as a press outside the form and ask again.
 */
export default function useDiscardGuard({ dirty, onClose }) {
  const { t } = useTranslation();
  const [asking, setAsking] = useState(false);

  const requestClose = () => {
    if (dirty) setAsking(true);
    else onClose();
  };

  const discardDialog = (
    <ConfirmDialog
      open={asking}
      onOpenChange={(open) => {
        if (!open) setAsking(false);
      }}
      title={t('discardChanges.title')}
      description={t('discardChanges.description')}
      confirmText={t('discardChanges.confirm')}
      cancelText={t('discardChanges.keepEditing')}
      onCancel={() => setAsking(false)}
      onConfirm={() => {
        setAsking(false);
        onClose();
      }}
    />
  );

  return { requestClose, discardDialog };
}
