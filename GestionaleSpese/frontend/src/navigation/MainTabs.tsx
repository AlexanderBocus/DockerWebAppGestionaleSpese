import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet } from 'react-native';
import { DashboardScreen } from '../screens/dashboard/DashboardScreen';
import { HistoryScreen } from '../screens/history/HistoryScreen';
import { RecurringScreen } from '../screens/recurring/RecurringScreen';
import { SavingsScreen } from '../screens/savings/SavingsScreen';
import { TransactionsScreen } from '../screens/transactions/TransactionsScreen';
import { useTheme } from '../theme/ThemeContext';
import { gradientDirection, radius } from '../theme/theme';
import { useThemedStyles } from '../theme/useThemedStyles';
import { AppTheme } from '../theme/theme';
import { MainTabParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();

// Outline (inattivo) / filled (attivo, quando disponibile in Ionicons) per tab.
const ICONS: Record<keyof MainTabParamList, keyof typeof Ionicons.glyphMap> = {
  Dashboard: 'stats-chart-outline',
  Transactions: 'swap-vertical-outline',
  Savings: 'wallet-outline',
  Recurring: 'repeat-outline',
  History: 'time-outline',
};

const ACTIVE_ICONS: Record<keyof MainTabParamList, keyof typeof Ionicons.glyphMap> = {
  Dashboard: 'stats-chart',
  Transactions: 'swap-vertical',
  Savings: 'wallet',
  Recurring: 'repeat',
  History: 'time',
};

const LABELS: Record<keyof MainTabParamList, string> = {
  Dashboard: 'Dashboard',
  Transactions: 'Movimenti',
  Savings: 'Risparmi',
  Recurring: 'Ricorrenti',
  History: 'Storico',
};

export function MainTabs() {
  const { colors, gradients } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarLabel: LABELS[route.name as keyof MainTabParamList],
        tabBarIcon: ({ focused, color }) => {
          const name = route.name as keyof MainTabParamList;
          if (focused) {
            return (
              <LinearGradient
                colors={gradients.primary}
                start={gradientDirection.start}
                end={gradientDirection.end}
                style={styles.activePill}
              >
                <Ionicons name={ACTIVE_ICONS[name]} size={20} color="#fff" />
              </LinearGradient>
            );
          }
          return <Ionicons name={ICONS[name]} size={24} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Transactions" component={TransactionsScreen} />
      <Tab.Screen name="Savings" component={SavingsScreen} />
      <Tab.Screen name="Recurring" component={RecurringScreen} />
      <Tab.Screen name="History" component={HistoryScreen} />
    </Tab.Navigator>
  );
}

const makeStyles = (_theme: AppTheme) =>
  StyleSheet.create({
    activePill: {
      width: 40,
      height: 32,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
