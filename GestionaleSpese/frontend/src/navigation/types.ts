import { NavigatorScreenParams } from '@react-navigation/native';
import { CategoryType } from '../api/types';

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
};

export type MainTabParamList = {
  Dashboard: undefined;
  Transactions: undefined;
  Savings: undefined;
  Recurring: undefined;
  History: undefined;
};

export type AppStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList>;
  TransactionForm: { id?: number } | undefined;
  CategoryManager: { type: CategoryType };
  SavingsForm: { id?: number } | undefined;
  SavingsDetail: { id: number };
  RecurringForm: { id?: number } | undefined;
  RecurringExecutions: { id: number };
  BudgetManager: undefined;
  AccountManager: undefined;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    interface RootParamList extends AppStackParamList {}
  }
}
