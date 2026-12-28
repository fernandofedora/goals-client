import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import CardLimitAlert from '../components/CardLimitAlert';
import PageHeader from '../components/ui/page-header';
import Button from '../components/ui/button';
import DashboardOverview from '../components/dashboard/DashboardOverview';
import CustomizeDashboardDialog from '../components/dashboard/CustomizeDashboardDialog';
import { CARD_COMPONENTS } from '../components/dashboard/registry';
import { isVisible, rowsOf } from '../components/dashboard/layout';
import { PANEL } from '../components/dashboard/cards/panel';
import useDashboardData from '../hooks/useDashboardData';
import useDashboardLayout from '../hooks/useDashboardLayout';
import { getPref, setPref } from '../utils/userStorage';

// Grid classes per number of cards sharing a row, from `md` up.
const ROW_COLS = { 2: 'md:grid-cols-2', 3: 'md:grid-cols-3' };

/** The period filter, kept per user so the Dashboard reopens where it was left. */
function useDashboardFilters() {
  const [filters, setFilters] = useState(() => ({
    filterMode: getPref('dashboard_filter_mode', 'period'), // 'period' | 'range'
    period: getPref('dashboard_period', 'all'),
    selectedYear: Number(getPref('dashboard_year')) || new Date().getFullYear(),
    dateRange: { from: undefined, to: undefined },
  }));

  useEffect(() => {
    setPref('dashboard_filter_mode', filters.filterMode);
    setPref('dashboard_period', filters.period);
    setPref('dashboard_year', String(filters.selectedYear));
  }, [filters.filterMode, filters.period, filters.selectedYear]);

  const setFilter = (key, value) => setFilters((f) => ({ ...f, [key]: value }));
  return [filters, setFilter];
}

export default function Dashboard() {
  const { t } = useTranslation();
  const [filters, setFilter] = useDashboardFilters();
  const { layout, save } = useDashboardLayout();
  const [customizing, setCustomizing] = useState(false);

  const data = useDashboardData(filters, {
    needCards: isVisible(layout, 'cardUsage'),
    needAccounts: isVisible(layout, 'bankAccounts') || isVisible(layout, 'isolatedAccounts'),
  });
  const cardData = { ...data, filters };
  const rows = rowsOf(layout);

  return (
    <div className="max-w-6xl mx-auto p-4 space-y-5">
      <PageHeader
        title={t('nav.dashboard')}
        subtitle={t('dashboard.pageSubtitle')}
        actions={
          <Button variant="outline" onClick={() => setCustomizing(true)}>
            {t('dashboard.customize.button')}
          </Button>
        }
      />
      <CardLimitAlert />

      {/* Creating a transaction lives in the global "+ Transaction" button. */}
      <DashboardOverview data={cardData} setFilter={setFilter} />

      {rows.length === 0 && (
        <div className={`${PANEL} text-center py-10`}>
          <p className="text-sm text-[var(--muted-foreground)]">
            {t('dashboard.customize.allHidden')}
          </p>
          <Button variant="outline" className="mt-3" onClick={() => setCustomizing(true)}>
            {t('dashboard.customize.button')}
          </Button>
        </div>
      )}

      {rows.map(({ ids }) => {
        // A full-width card is drawn bare: some (accounts) draw nothing at
        // all, and an empty wrapper would still take a gap.
        if (ids.length === 1) {
          const Card = CARD_COMPONENTS[ids[0]];
          return <Card key={ids[0]} data={cardData} />;
        }
        return (
          <div key={ids.join(':')} className={`grid gap-5 ${ROW_COLS[ids.length]}`}>
            {ids.map((id) => {
              const Card = CARD_COMPONENTS[id];
              return <Card key={id} data={cardData} />;
            })}
          </div>
        );
      })}

      <CustomizeDashboardDialog
        open={customizing}
        onOpenChange={setCustomizing}
        layout={layout}
        onSave={save}
      />
    </div>
  );
}
