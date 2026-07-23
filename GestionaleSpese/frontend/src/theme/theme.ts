import { Easing } from 'react-native-reanimated';

/**
 * Design tokens condivisi: palette, spaziature, tipografia, motion.
 *
 * Tema doppio (chiaro / scuro) con un'identità "neon ricercato": accenti
 * elettrici (azzurro, ciano, menta, viola) usati con parsimonia — soprattutto
 * su testo, bordi, piccoli elementi e gradienti — non come grandi campiture,
 * così restano vividi ma mai vistosi. La stessa famiglia cromatica vive in
 * entrambi i temi, desaturata quel poco che serve sul chiaro per eleganza e
 * contrasto AA.
 *
 * I colori NON sono più uno static import: ogni schermata legge la palette
 * attiva da ThemeContext (useTheme / useThemedStyles). `colors`/`gradients`/
 * `shadow` esportati qui restano come default (tema chiaro) per compatibilità.
 */

// =====================================================================
// PALETTE CHIARA — "neon soft" su neutro freddo
// =====================================================================
export const lightColors = {
  // Superfici
  background: '#F6F8FC',
  surface: '#FFFFFF',
  surfaceAlt: '#EDF1F8',

  // Testo
  text: '#0D1526',
  textMuted: '#5A6478', // >=4.5:1 su background/surface chiari

  // Brand — azzurro elettrico + ciano come identità neon
  primary: '#2F6BED',
  primaryDark: '#1E4FC4',
  primaryLight: '#5B9DFF',
  secondary: '#0EA5C4',
  accent: '#0FA968',

  // Semantica importi
  income: '#0FA968', // verde menta profondo (AA su chiaro)
  expense: '#E23D5B', // rosso-rosa neon ma raffinato
  danger: '#E23D5B',
  destructive: '#E23D5B',

  border: '#DCE3EF',
  warning: '#D97706',
  disabled: '#C4CCDA',

  // Glow tenue per superfici in evidenza (usato via shadow.primary)
  glow: '#2F6BED',

  chartPalette: [
    '#2F6BED', // azzurro
    '#0FA968', // menta
    '#0EA5C4', // ciano
    '#7C5CFC', // viola
    '#E23D5B', // rosa
    '#E08A00', // ambra
    '#D6409F', // magenta
    '#5BA300', // lime
    '#0891B2', // teal
    '#6366F1', // indaco
  ],
};

// =====================================================================
// PALETTE SCURA — "deep ink" con accenti neon
// =====================================================================
export const darkColors = {
  // Superfici — nero-blu profondo, non piatto
  background: '#0A0E17',
  surface: '#131A27',
  surfaceAlt: '#1B2434',

  // Testo — bianco morbido, mai puro
  text: '#E7ECF5',
  textMuted: '#93A0B7',

  // Brand — accenti neon più luminosi per staccare sul fondo scuro
  primary: '#5B9DFF',
  primaryDark: '#3B7DE0',
  primaryLight: '#8FBEFF',
  secondary: '#38D6F0',
  accent: '#2FE0A8',

  // Semantica importi
  income: '#2FE0A8', // menta neon
  expense: '#FF6B85', // corallo neon
  danger: '#FF6B85',
  destructive: '#FF6B85',

  border: '#293449',
  warning: '#FFB454',
  disabled: '#3A4459',

  glow: '#5B9DFF',

  chartPalette: [
    '#5B9DFF', // azzurro
    '#2FE0A8', // menta
    '#38D6F0', // ciano
    '#A78BFA', // viola
    '#FF6B85', // corallo
    '#FFB454', // ambra
    '#F472B6', // magenta
    '#A3E635', // lime
    '#22D3EE', // teal
    '#818CF8', // indaco
  ],
};

export type ThemeColors = typeof lightColors;

/** Coppia di stop per un gradiente lineare (expo-linear-gradient). */
export type ThemeGradients = {
  primary: readonly [string, string];
  summary: readonly [string, string];
};

/** Gradienti da usare con expo-linear-gradient (start top-left, end bottom-right). */
export const lightGradients: ThemeGradients = {
  // CTA/FAB: azzurro → azzurro chiaro (testo bianco, coerente con l'app esistente)
  primary: ['#2F6BED', '#5B9DFF'] as const,
  // Card riepilogo dashboard: caption 13px bianca sopra → serve >=4.5:1,
  // quindi gradiente più profondo (end #2456C9 ~5.5:1 su bianco).
  summary: ['#173A8F', '#2456C9'] as const,
};

export const darkGradients: ThemeGradients = {
  // CTA/FAB su tema scuro: profondo → azzurro brand (testo bianco leggibile)
  primary: ['#2452C9', '#3B7DE0'] as const,
  // Card riepilogo: caption bianca → gradiente profondo con tocco ciano
  summary: ['#122A63', '#1E63C9'] as const,
};

// Default (tema chiaro) — compatibilità con eventuali import statici residui.
export const colors = lightColors;
export const gradients = lightGradients;

export const gradientDirection = { start: { x: 0, y: 0 }, end: { x: 1, y: 1 } };

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  '2xl': 48,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
};

/**
 * Famiglie Inter esportate da @expo-google-fonts/inter. React Native non
 * supporta `fontWeight` su font custom: ogni peso richiede il proprio
 * `fontFamily`. Caricate in App.tsx via useFonts prima del primo render,
 * quindi qui sono sempre disponibili.
 */
export const fontFamily = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semiBold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
};

export const typography = {
  h1: { fontSize: 28, fontFamily: fontFamily.bold, letterSpacing: -0.3 },
  h2: { fontSize: 20, fontFamily: fontFamily.bold, letterSpacing: -0.2 },
  body: { fontSize: 15, fontFamily: fontFamily.regular },
  bodyBold: { fontSize: 15, fontFamily: fontFamily.semiBold },
  caption: { fontSize: 13, fontFamily: fontFamily.regular },
  button: { fontSize: 16, fontFamily: fontFamily.semiBold },
};

export type ThemeShadow = {
  sm: object;
  md: object;
  lg: object;
  primary: object;
};

/** Shadow "piatte" RN (iOS: shadow*, Android: elevation). */
export const lightShadow: ThemeShadow = {
  sm: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  md: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  lg: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  /** Shadow tinta primary, per CTA/FAB/card in evidenza. */
  primary: {
    shadowColor: lightColors.glow,
    shadowOpacity: 0.24,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
};

/**
 * Su fondo scuro le ombre nere quasi spariscono: le teniamo morbide per
 * profondità e usiamo un "glow" neon più marcato sugli elementi primari,
 * che è ciò che rende l'estetica neon senza risultare vistosa.
 */
export const darkShadow: ThemeShadow = {
  sm: {
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  md: {
    shadowColor: '#000000',
    shadowOpacity: 0.45,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  lg: {
    shadowColor: '#000000',
    shadowOpacity: 0.55,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  primary: {
    shadowColor: darkColors.glow,
    shadowOpacity: 0.5,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
};

export const shadow = lightShadow;

/** Tema completo risolto, fornito da ThemeContext. */
export type ThemeMode = 'light' | 'dark';
export interface AppTheme {
  mode: ThemeMode;
  colors: ThemeColors;
  gradients: ThemeGradients;
  shadow: ThemeShadow;
}

export const themes: Record<ThemeMode, AppTheme> = {
  light: { mode: 'light', colors: lightColors, gradients: lightGradients, shadow: lightShadow },
  dark: { mode: 'dark', colors: darkColors, gradients: darkGradients, shadow: darkShadow },
};

/**
 * Costanti di motion condivise (Reanimated). Tier "standard" (300-450ms),
 * stagger 40ms limitato a ~8 elementi, spring press-scale 0.97. Tutti i
 * consumatori devono rispettare useReducedMotion() prima di applicarle.
 */
export const motion = {
  duration: {
    fast: 150,
    standard: 280,
    slow: 380,
  },
  easing: Easing.out(Easing.cubic),
  spring: {
    damping: 16,
    stiffness: 260,
    mass: 0.6,
  },
  pressScale: 0.97,
  stagger: {
    delayStep: 40,
    maxItems: 8,
  },
};
