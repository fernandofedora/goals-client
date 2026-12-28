import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import SheetDialog from '../ui/sheet-dialog';
import Button from '../ui/button';
import Switch from '../ui/switch';
import { cn } from '../../lib/utils';
import { defaultLayout, sameLayout } from './layout';
import { CARD_TITLES } from './registry';

// The list only moves up and down.
const verticalOnly = ({ transform }) => ({ ...transform, x: 0 });

function GripIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <circle cx="5.5" cy="3.5" r="1.25" />
      <circle cx="10.5" cy="3.5" r="1.25" />
      <circle cx="5.5" cy="8" r="1.25" />
      <circle cx="10.5" cy="8" r="1.25" />
      <circle cx="5.5" cy="12.5" r="1.25" />
      <circle cx="10.5" cy="12.5" r="1.25" />
    </svg>
  );
}

function CardRow({ item, onToggle }) {
  const { t } = useTranslation();
  const titleId = useId();
  const descId = useId();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id });
  const title = t(CARD_TITLES[item.id]);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'relative flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] py-2 pl-1 pr-3',
        isDragging && 'z-10 shadow-lg',
      )}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        aria-label={t('dashboard.customize.move', { name: title })}
        className="size-11 flex-shrink-0 inline-flex items-center justify-center rounded-lg text-[var(--muted-foreground)] hover:bg-[var(--muted)] cursor-grab active:cursor-grabbing touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        {...attributes}
        {...listeners}
      >
        <GripIcon />
      </button>
      <div className="min-w-0 flex-1">
        <p
          id={titleId}
          className={cn(
            'text-sm font-medium',
            item.visible ? 'text-[var(--foreground)]' : 'text-[var(--muted-foreground)]',
          )}
        >
          {title}
        </p>
        <p id={descId} className="text-xs text-[var(--muted-foreground)]">
          {t(`dashboard.customize.cards.${item.id}`)}
        </p>
      </div>
      <Switch
        checked={item.visible}
        onCheckedChange={(visible) => onToggle(item.id, visible)}
        aria-labelledby={titleId}
        aria-describedby={descId}
      />
    </li>
  );
}

/**
 * Choose which Dashboard cards show and in what order (#126). Changes stay
 * in the dialog until "Save changes"; Cancel or closing drops them.
 */
export default function CustomizeDashboardDialog({ open, onOpenChange, layout, onSave }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(layout);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dragging = useRef(false);

  useEffect(() => {
    if (!open) return;
    setDraft(layout);
    setError('');
  }, [open, layout]);

  const sensors = useSensors(
    // A few pixels of movement before a drag starts, so a tap stays a tap.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const nameOf = (id) => t(CARD_TITLES[id]);
  const positionOf = (id) => draft.findIndex((c) => c.id === id) + 1;
  const announce = (key, active, over) =>
    t(`dashboard.customize.dnd.${key}`, {
      name: nameOf(active.id),
      position: over ? positionOf(over.id) : positionOf(active.id),
      total: draft.length,
    });

  const onDragEnd = ({ active, over }) => {
    dragging.current = false;
    if (!over || active.id === over.id) return;
    setDraft((list) => {
      const from = list.findIndex((c) => c.id === active.id);
      const to = list.findIndex((c) => c.id === over.id);
      return arrayMove(list, from, to);
    });
  };

  const toggle = (id, visible) =>
    setDraft((list) => list.map((c) => (c.id === id ? { ...c, visible } : c)));

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      // The default is stored as "no layout", so cards added later land in
      // their default place for this user too.
      await onSave(sameLayout(draft, defaultLayout()) ? null : draft);
      toast.success(t('dashboard.customize.saved'));
      onOpenChange(false);
    } catch {
      setError(t('dashboard.customize.saveFailed'));
    } finally {
      setBusy(false);
    }
  };

  const unchanged = sameLayout(draft, layout);
  const isDefault = sameLayout(draft, defaultLayout());

  return (
    <SheetDialog
      open={open}
      onOpenChange={(next) => !busy && onOpenChange(next)}
      title={t('dashboard.customize.title')}
      description={t('dashboard.customize.description')}
      // Escape while moving a card with the keyboard cancels the move only.
      onEscapeKeyDown={(e) => dragging.current && e.preventDefault()}
    >
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[verticalOnly]}
        onDragStart={() => {
          dragging.current = true;
        }}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          dragging.current = false;
        }}
        accessibility={{
          screenReaderInstructions: { draggable: t('dashboard.customize.dnd.instructions') },
          announcements: {
            onDragStart: ({ active }) => announce('picked', active),
            onDragOver: ({ active, over }) => announce('over', active, over),
            onDragEnd: ({ active, over }) => announce('dropped', active, over),
            onDragCancel: ({ active }) => announce('cancelled', active),
          },
        }}
      >
        <SortableContext items={draft.map((c) => c.id)} strategy={verticalListSortingStrategy}>
          <ul className="space-y-2">
            {draft.map((item) => (
              <CardRow key={item.id} item={item} onToggle={toggle} />
            ))}
          </ul>
        </SortableContext>
      </DndContext>

      {error && (
        <p role="alert" className="mt-4 text-sm text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}

      {/* Twelve rows don't fit on most screens: the actions stay in view.
          The negative offsets cancel the dialog's padding. */}
      <div className="sticky -bottom-5 sm:-bottom-6 -mx-5 sm:-mx-6 mt-4 px-5 sm:px-6 py-4 bg-[var(--card)] border-t border-[var(--border)] flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
        <Button
          variant="subtle"
          className="sm:mr-auto"
          onClick={() => setDraft(defaultLayout())}
          disabled={busy || isDefault}
        >
          {t('dashboard.customize.reset')}
        </Button>
        <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
          {t('common.cancel')}
        </Button>
        <Button onClick={save} disabled={busy || unchanged}>
          {busy ? t('dashboard.customize.saving') : t('dashboard.customize.save')}
        </Button>
      </div>
    </SheetDialog>
  );
}
