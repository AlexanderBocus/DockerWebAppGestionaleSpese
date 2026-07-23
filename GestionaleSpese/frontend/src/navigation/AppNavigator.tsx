import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { AccountManagerScreen } from '../screens/accounts/AccountManagerScreen';
import { BudgetManagerScreen } from '../screens/budgets/BudgetManagerScreen';
import { CategoryManagerScreen } from '../screens/transactions/CategoryManagerScreen';
import { TransactionFormScreen } from '../screens/transactions/TransactionFormScreen';
import { RecurringExecutionsScreen } from '../screens/recurring/RecurringExecutionsScreen';
import { RecurringFormScreen } from '../screens/recurring/RecurringFormScreen';
import { SavingsDetailScreen } from '../screens/savings/SavingsDetailScreen';
import { SavingsFormScreen } from '../screens/savings/SavingsFormScreen';
import { useTheme } from '../theme/ThemeContext';
import { fontFamily } from '../theme/theme';
import { MainTabs } from './MainTabs';
import { AppStackParamList } from './types';

const Stack = createNativeStackNavigator<AppStackParamList>();

export function AppNavigator() {
  const { colors } = useTheme();
  return (
    <Stack.Navigator
      screenOptions={{
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text, fontFamily: fontFamily.semiBold },
        headerStyle: { backgroundColor: colors.surface },
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="MainTabs" component={MainTabs} options={{ headerShown: false }} />
      <Stack.Screen name="TransactionForm" component={TransactionFormScreen} options={{ title: 'Transazione' }} />
      <Stack.Screen name="CategoryManager" component={CategoryManagerScreen} options={{ title: 'Categorie' }} />
      <Stack.Screen name="BudgetManager" component={BudgetManagerScreen} options={{ title: 'Budget mensili' }} />
      <Stack.Screen name="AccountManager" component={AccountManagerScreen} options={{ title: 'Conti e portafogli' }} />
      <Stack.Screen name="SavingsForm" component={SavingsFormScreen} options={{ title: 'Progetto di risparmio' }} />
      <Stack.Screen name="SavingsDetail" component={SavingsDetailScreen} options={{ title: 'Dettaglio progetto' }} />
      <Stack.Screen name="RecurringForm" component={RecurringFormScreen} options={{ title: 'Pagamento ricorrente' }} />
      <Stack.Screen
        name="RecurringExecutions"
        component={RecurringExecutionsScreen}
        options={{ title: 'Storico esecuzioni' }}
      />
    </Stack.Navigator>
  );
}
