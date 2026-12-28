// Which Dashboard cards a user sees and in what order (#126). A layout is an
// ordered list of { id, visible }. The server keeps the same id list
// (goals-server src/utils/dashboardLayout.js): add a card to both.

/**
 * Every card, in the default order. `size` is how wide it is from `md` up:
 * consecutive cards of the same size share a row (2 halves, 3 thirds).
 */
export const DASHBOARD_CARD_DEFS = [
  { id: 'netWorth', size: 'full' },
  { id: 'incomeVsExpenses', size: 'full' },
  { id: 'expenseCategories', size: 'half' },
  { id: 'incomeCategories', size: 'half' },
  { id: 'topTags', size: 'full' },
  { id: 'debts', size: 'full' },
  { id: 'budgetTracking', size: 'full' },
  { id: 'monthlyBalance', size: 'third' },
  { id: 'paymentMethods', size: 'third' },
  { id: 'cardUsage', size: 'third' },
  { id: 'bankAccounts', size: 'full' },
  { id: 'isolatedAccounts', size: 'full' },
];

const SIZE_OF = new Map(DASHBOARD_CARD_DEFS.map((c) => [c.id, c.size]));
const PER_ROW = { full: 1, half: 2, third: 3 };

export const defaultLayout = () =>
  DASHBOARD_CARD_DEFS.map(({ id }) => ({ id, visible: true }));

/**
 * A saved layout made safe to render: unknown and repeated ids are dropped,
 * and cards it doesn't mention (added after it was saved) go at the end,
 * visible. Anything that isn't a list gives the default.
 */
export function normalizeLayout(saved) {
  if (!Array.isArray(saved)) return defaultLayout();
  const seen = new Set();
  const layout = [];
  for (const item of saved) {
    const id = item?.id;
    if (!SIZE_OF.has(id) || seen.has(id)) continue;
    seen.add(id);
    layout.push({ id, visible: item.visible !== false });
  }
  for (const { id } of DASHBOARD_CARD_DEFS)
    if (!seen.has(id)) layout.push({ id, visible: true });
  return layout;
}

export const sameLayout = (a, b) =>
  a.length === b.length &&
  a.every((item, i) => item.id === b[i].id && item.visible === b[i].visible);

/** The visible card ids, grouped into the rows the Dashboard draws. */
export function rowsOf(layout) {
  const rows = [];
  for (const { id, visible } of layout) {
    if (!visible) continue;
    const size = SIZE_OF.get(id);
    const last = rows[rows.length - 1];
    if (last && last.size === size && last.ids.length < PER_ROW[size]) last.ids.push(id);
    else rows.push({ size, ids: [id] });
  }
  return rows;
}

export const isVisible = (layout, id) =>
  layout.some((item) => item.id === id && item.visible);
