/**
 * Tipi allineati 1:1 con docs/API_CONTRACT.md.
 * Qualsiasi modifica qui deve essere specchiata nel contratto e viceversa.
 */

// ---------------------------------------------------------------------
// Errori
// ---------------------------------------------------------------------
export interface ApiFieldErrors {
  [field: string]: string;
}

export interface ApiErrorBody {
  detail: string;
  field_errors?: ApiFieldErrors;
}

// ---------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------
export interface RegisterRequest {
  email: string;
  password: string;
  password_confirmation: string;
  full_name: string;
}

export interface RegisterResponse {
  id: number;
  email: string;
  full_name: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: 'bearer';
  expires_in: number;
}

export interface MeResponse {
  id: number;
  email: string;
  full_name: string;
  created_at: string;
}

// ---------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------
export type CategoryType = 'income' | 'expense' | 'saving' | 'recurring';

export interface Category {
  id: number;
  type: CategoryType;
  name: string;
  icon: string | null;
  color: string | null;
  is_default: boolean;
  user_id: number | null;
}

export interface CategoryCreateRequest {
  type: CategoryType;
  name: string;
  icon?: string | null;
  color?: string | null;
}

export type CategoryUpdateRequest = Partial<CategoryCreateRequest>;

// ---------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------
export type TransactionType = 'income' | 'expense';

export interface Transaction {
  id: number;
  type: TransactionType;
  category_id: number;
  account_id: number | null;
  amount: number;
  description: string | null;
  transaction_date: string; // YYYY-MM-DD
  // Allegato (foto scontrino): percorso relativo lato server, null se assente.
  // L'immagine si scarica da GET /transactions/{id}/receipt (autenticato).
  receipt_path: string | null;
  created_at: string;
  updated_at: string;
}

export interface TransactionCreateRequest {
  type: TransactionType;
  category_id: number;
  account_id?: number | null;
  amount: number;
  description?: string | null;
  transaction_date: string;
}

export type TransactionUpdateRequest = Partial<TransactionCreateRequest>;

export interface TransactionListQuery {
  start_date?: string;
  end_date?: string;
  category_id?: number;
  type?: TransactionType | 'all';
  page?: number;
  page_size?: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

// ---------------------------------------------------------------------
// Savings Goals
// ---------------------------------------------------------------------
export type SavingsGoalStatus = 'active' | 'completed' | 'cancelled';

export interface SavingsGoal {
  id: number;
  name: string;
  category_id: number;
  target_amount: number;
  current_amount: number;
  target_date: string | null;
  status: SavingsGoalStatus;
  created_at: string;
  updated_at: string;
}

export interface SavingsGoalCreateRequest {
  name: string;
  category_id: number;
  target_amount: number;
  target_date?: string | null;
}

export type SavingsGoalUpdateRequest = Partial<SavingsGoalCreateRequest>;

export interface SavingsContribution {
  id: number;
  savings_goal_id: number;
  amount: number; // positivo = versamento, negativo = prelievo
  contribution_date: string;
  note: string | null;
  created_at: string;
}

export interface SavingsContributionCreateRequest {
  amount: number;
  contribution_date: string;
  note?: string | null;
}

// ---------------------------------------------------------------------
// Recurring Payments
// ---------------------------------------------------------------------
export type RecurringFrequency = 'weekly' | 'monthly' | 'yearly' | 'custom';

export interface RecurringPayment {
  id: number;
  name: string;
  category_id: number;
  amount: number;
  frequency: RecurringFrequency;
  start_date: string;
  next_due_date: string;
  end_date: string | null;
  is_active: boolean;
  reminder_days: number;
  savings_goal_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface RecurringPaymentCreateRequest {
  name: string;
  category_id: number;
  amount: number;
  frequency: RecurringFrequency;
  start_date: string;
  end_date?: string | null;
  reminder_days?: number;
  // Obiettivo di risparmio da alimentare a ogni pagamento (null = nessuno).
  savings_goal_id?: number | null;
}

// is_active non è nel payload di creazione (una ricorrenza nasce sempre
// attiva) ma è modificabile via PUT per sospendere/riattivare un pagamento
// senza eliminarlo — assunzione ragionevole non esplicitata dal contratto.
export type RecurringPaymentUpdateRequest = Partial<RecurringPaymentCreateRequest> & {
  is_active?: boolean;
};

export type ExecutionStatus = 'pending' | 'paid' | 'skipped';

export interface RecurringPaymentExecution {
  id: number;
  recurring_payment_id: number;
  transaction_id: number | null;
  due_date: string;
  paid_date: string | null;
  status: ExecutionStatus;
}

export interface MarkPaidRequest {
  paid_date: string;
}

// ---------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------
export interface ReportPdfQuery {
  start_date?: string;
  end_date?: string;
  category_id?: number;
  type?: TransactionType | 'all';
}

// ---------------------------------------------------------------------
// Stats
// ---------------------------------------------------------------------
export interface StatsSummary {
  income_total: number;
  expense_total: number;
  balance: number;
  period: string;
}

export interface StatsByCategory {
  category_id: number;
  category_name: string;
  total: number;
  percentage: number;
}

export interface StatsTrendPoint {
  bucket: string;
  income_total: number;
  expense_total: number;
}

export interface StatsSavingsProgress {
  savings_goal_id: number;
  name: string;
  target_amount: number;
  current_amount: number;
  progress_pct: number;
}

export interface StatsMonthTotals {
  income: number;
  expense: number;
  balance: number;
}

export interface StatsMonthComparison {
  current: StatsMonthTotals;
  previous: StatsMonthTotals;
  income_delta_pct: number | null;
  expense_delta_pct: number | null;
  balance_delta: number;
}

export interface StatsProjection {
  expense_so_far: number;
  expense_projected: number;
  days_elapsed: number;
  days_in_month: number;
}

export interface StatsNetBalancePoint {
  month: string; // YYYY-MM
  net: number;
  cumulative: number;
}

export interface StatsInsights {
  month: string;
  comparison: StatsMonthComparison;
  projection: StatsProjection;
  net_balance_trend: StatsNetBalancePoint[];
  top_expense_categories: StatsByCategory[];
}

// ---------------------------------------------------------------------
// Budgets (limiti di spesa mensili per categoria)
// ---------------------------------------------------------------------
export type BudgetStatus = 'ok' | 'warning' | 'over';

export interface Budget {
  id: number;
  user_id: number;
  category_id: number;
  category_name: string;
  category_icon: string | null;
  category_color: string | null;
  amount: number;
  spent: number;
  remaining: number;
  progress_pct: number;
  status: BudgetStatus;
  month: string; // YYYY-MM su cui è calcolato lo speso
  created_at: string;
  updated_at: string;
}

export interface BudgetCreateRequest {
  category_id: number;
  amount: number;
}

export interface BudgetUpdateRequest {
  amount: number;
}

// ---------------------------------------------------------------------
// Accounts (conti / portafogli)
// ---------------------------------------------------------------------
export type AccountType = 'cash' | 'card' | 'bank' | 'other';

export interface Account {
  id: number;
  user_id: number;
  name: string;
  type: AccountType;
  initial_balance: number;
  is_default: boolean;
  balance: number;
  created_at: string;
  updated_at: string;
}

export interface AccountCreateRequest {
  name: string;
  type: AccountType;
  initial_balance?: number;
}

export interface AccountUpdateRequest {
  name?: string;
  type?: AccountType;
  initial_balance?: number;
}
