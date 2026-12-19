import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import api from '../../api';
import Button from '../ui/button';
import ConfirmDialog from '../ui/confirm-dialog';
import { translateServerError } from '../../utils/serverError';

/**
 * Profile › sharing: the code others use to send me a debt (copy, or replace
 * it if it got around) and the people I blocked.
 */
export default function SharingSection() {
  const { t } = useTranslation();
  const [code, setCode] = useState(null);
  const [blocks, setBlocks] = useState(null);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadBlocks = useCallback(() => {
    api
      .get('/user/blocks')
      .then(({ data }) => setBlocks(data))
      .catch(() => setBlocks([]));
  }, []);

  useEffect(() => {
    api
      .get('/user/me')
      .then(({ data }) => setCode(data.userCode || ''))
      .catch(() => setCode(''));
    loadBlocks();
  }, [loadBlocks]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(t('profile.sharing.copied'));
    } catch {
      toast.error(t('profile.sharing.copyFailed'));
    }
  };

  const regenerate = async () => {
    setConfirmRegen(false);
    setBusy(true);
    try {
      const { data } = await api.post('/user/me/code/regenerate');
      setCode(data.userCode);
      toast.success(t('profile.sharing.regenerated'));
    } catch (err) {
      toast.error(translateServerError(err, t, 'profile.sharing.regenerateFailed'));
    } finally {
      setBusy(false);
    }
  };

  const unblock = async (block) => {
    try {
      await api.delete(`/user/blocks/${block.publicId}`);
      setBlocks((list) => list.filter((b) => b.publicId !== block.publicId));
      toast.success(t('profile.sharing.unblocked', { name: block.name }));
    } catch (err) {
      toast.error(translateServerError(err, t, 'profile.sharing.unblockFailed'));
      loadBlocks();
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-gray-500 dark:text-gray-400">
          {t('profile.sharing.yourCode')}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span
            className="font-mono text-lg font-bold tracking-[0.2em] text-gray-900 dark:text-white tabular-nums"
            aria-live="polite"
          >
            {code === null ? '····-····' : code || '—'}
          </span>
          <div className="flex gap-2 ml-auto">
            <Button variant="outline" onClick={copy} disabled={!code}>
              {t('profile.sharing.copy')}
            </Button>
            <Button variant="outline" onClick={() => setConfirmRegen(true)} disabled={!code || busy}>
              {t('profile.sharing.regenerate')}
            </Button>
          </div>
        </div>
        <p className="text-xs text-gray-600 dark:text-gray-300 mt-2">
          {t('profile.sharing.codeHint')}
        </p>
      </div>

      <div className="pt-5 border-t border-[var(--border)]">
        <p className="text-sm font-medium text-gray-800 dark:text-gray-100">
          {t('profile.sharing.blocked')}
        </p>
        {blocks !== null && blocks.length === 0 && (
          <p className="text-xs text-gray-600 dark:text-gray-300 mt-1">
            {t('profile.sharing.noBlocked')}
          </p>
        )}
        {blocks?.length > 0 && (
          <ul className="mt-2 divide-y divide-[var(--border)]">
            {blocks.map((b) => (
              <li key={b.publicId} className="flex items-center justify-between gap-3 py-2">
                <span className="text-sm text-[var(--foreground)] truncate">{b.name}</span>
                <Button variant="outline" onClick={() => unblock(b)}>
                  {t('profile.sharing.unblock')}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={confirmRegen}
        onOpenChange={(open) => !open && setConfirmRegen(false)}
        title={t('profile.sharing.regenerateTitle')}
        description={t('profile.sharing.regenerateDesc')}
        confirmText={t('profile.sharing.regenerate')}
        tone="primary"
        onCancel={() => setConfirmRegen(false)}
        onConfirm={regenerate}
      />
    </div>
  );
}
