import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import api from '../api';
import ConfirmDialog from '../components/ui/confirm-dialog';

/**
 * Delete flow for accounts and cards (`kind` is 'accounts' or 'cards').
 * The server refuses to delete one that transactions or scheduled payments
 * still point at, so we check first and offer hiding it instead.
 *
 * Returns `request(item)` for the delete button and the `dialog` to render.
 */
export default function useLinkedDelete(kind, onChanged) {
  const { t } = useTranslation();
  // { item, usage: { transactions, scheduledPayments } }
  const [target, setTarget] = useState(null);
  const close = () => setTarget(null);

  const request = async (item) => {
    try {
      const { data } = await api.get(`/${kind}/${item.id}/usage`);
      setTarget({ item, usage: data });
    } catch {
      toast.error(t('settings.inUse.checkFailed'));
    }
  };

  const remove = async () => {
    try {
      await api.delete(`/${kind}/${target.item.id}`);
      close();
      toast.success(t(`settings.${kind}.deleted`));
      onChanged();
    } catch (err) {
      // Something was linked after the check: show the blocked dialog.
      if (err.response?.status === 409) {
        const { transactions, scheduledPayments } = err.response.data;
        setTarget({ item: target.item, usage: { transactions, scheduledPayments } });
        return;
      }
      toast.error(t(`settings.${kind}.deleteFailed`));
    }
  };

  const hide = async () => {
    try {
      await api.patch(`/${kind}/${target.item.id}/visibility`, { isHidden: true });
      toast.success(t('settings.inUse.hidden', { name: target.item.name }));
      close();
      onChanged();
    } catch {
      toast.error(t('settings.inUse.hideFailed'));
    }
  };

  const { item, usage } = target ?? {};
  const parts = [
    usage?.transactions > 0 &&
      t('settings.inUse.transactions', { count: usage.transactions }),
    usage?.scheduledPayments > 0 &&
      t('settings.inUse.scheduled', { count: usage.scheduledPayments }),
  ].filter(Boolean);
  const inUse = parts.length > 0;
  const items =
    parts.length === 2 ? t('settings.inUse.and', { a: parts[0], b: parts[1] }) : parts[0];

  let props;
  if (!inUse) {
    props = {
      title: t(`settings.${kind}.deleteTitle`),
      description: t(`settings.${kind}.deleteDescription`),
      confirmText: t('common.delete'),
      onConfirm: remove,
    };
  } else if (item.isHidden) {
    props = {
      title: t('settings.inUse.title', { name: item.name }),
      description: t('settings.inUse.alreadyHidden', { items }),
      cancelText: t('settings.inUse.ok'),
    };
  } else {
    props = {
      title: t('settings.inUse.title', { name: item.name }),
      description: t(`settings.inUse.${kind}Body`, { items }),
      confirmText: t('settings.inUse.hide'),
      tone: 'primary',
      onConfirm: hide,
    };
  }

  const dialog = (
    <ConfirmDialog
      open={target !== null}
      onOpenChange={(o) => {
        if (!o) close();
      }}
      cancelText={t('common.cancel')}
      onCancel={close}
      {...props}
    />
  );

  return { request, dialog };
}
