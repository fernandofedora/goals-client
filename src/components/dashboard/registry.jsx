import NetWorthCard from '../NetWorthCard';
import TopTagsCard from '../TopTagsCard';
import DashboardDebts from '../debts/DashboardDebts';
import IncomeExpenseChart from './cards/IncomeExpenseChart';
import CategoryDonut from './cards/CategoryDonut';
import BudgetTrackingCard from './cards/BudgetTrackingCard';
import { CardUsageCard, MonthlyBalanceCard, PaymentMethodsCard } from './cards/SmallCards';
import { BankAccountsCard, IsolatedAccountsCard } from './cards/BankAccountsCards';

/**
 * How each card in layout.js is drawn. Every component gets `data` (what
 * useDashboardData loaded, plus `filters` and `refreshTick`); the ones with
 * their own requests ignore most of it. In the Customize dialog a card goes
 * by the title it shows (CARD_TITLES) and `dashboard.customize.cards.<id>`.
 */
export const CARD_COMPONENTS = {
  netWorth: () => <NetWorthCard />,
  incomeVsExpenses: IncomeExpenseChart,
  expenseCategories: ({ data }) => <CategoryDonut data={data} kind="expense" />,
  incomeCategories: ({ data }) => <CategoryDonut data={data} kind="income" />,
  topTags: () => <TopTagsCard />,
  debts: ({ data }) => <DashboardDebts refreshKey={data.refreshTick} />,
  budgetTracking: BudgetTrackingCard,
  monthlyBalance: MonthlyBalanceCard,
  paymentMethods: PaymentMethodsCard,
  cardUsage: CardUsageCard,
  bankAccounts: BankAccountsCard,
  isolatedAccounts: IsolatedAccountsCard,
};

/** The i18n key of the title each card shows, reused by the Customize dialog. */
export const CARD_TITLES = {
  netWorth: 'netWorth.title',
  incomeVsExpenses: 'dashboard.incomeVsExpenses',
  expenseCategories: 'dashboard.expenseCategories',
  incomeCategories: 'dashboard.incomeCategories',
  topTags: 'tags.topTitle',
  debts: 'dashboard.debts.title',
  budgetTracking: 'dashboard.budgetTracking',
  monthlyBalance: 'dashboard.monthlyBalance',
  paymentMethods: 'dashboard.paymentMethods',
  cardUsage: 'dashboard.cardUsage',
  bankAccounts: 'dashboard.bankAccounts',
  isolatedAccounts: 'dashboard.isolatedAccounts',
};
