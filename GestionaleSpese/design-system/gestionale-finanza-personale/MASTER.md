# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

> **Scope override (orchestrator, 2026-07-20):** this app already ships as a light-mode product. This pass elevates the existing **light theme** with this palette/gradients/motion — it does **not** flip the app to the dark background shown below. Treat `Background #0F172A` / `Foreground #FFFFFF` as the *dark-mode-ready* values to adopt later, not now; for this pass, `Background` = light neutral (`#F8FAFC`), `Foreground`/text = `#0F172A` (reused as text color, not screen background). Primary/Secondary/Accent/Destructive hex values below apply as-is in both cases.
>
> **Icons override:** keep `@expo/vector-icons` **Ionicons** as the single icon set app-wide (not Phosphor). The seeded category icons in `database/seed_categories.sql` are Ionicons name strings (e.g. `cash-outline`) — introducing a second icon library would require a fragile name-remapping layer for zero visual benefit, since Ionicons already satisfies the "consistent SVG icon set, no emoji" rule.

**Project:** Gestionale Finanza Personale
**Generated:** 2026-07-20 10:57:27
**Category:** Fintech/Crypto
**Design Dials:** Variance 5/10 (Balanced / Modern) | Motion 6/10 (Standard) | Density 5/10 (Standard)

---

## Global Rules

### Color Palette

| Role | Hex | CSS Variable |
|------|-----|--------------|
| Primary | `#1E40AF` | `--color-primary` |
| On Primary | `#FFFFFF` | `--color-on-primary` |
| Secondary | `#3B82F6` | `--color-secondary` |
| Accent/CTA | `#059669` | `--color-accent` |
| Background | `#0F172A` | `--color-background` |
| Foreground | `#FFFFFF` | `--color-foreground` |
| Muted | `#101A34` | `--color-muted` |
| Border | `rgba(255,255,255,0.08)` | `--color-border` |
| Destructive | `#DC2626` | `--color-destructive` |
| Ring | `#1E40AF` | `--color-ring` |

**Color Notes:** Trust blue + profit green on dark

### Typography

> **Override (orchestrator):** the auto-matched pairing (Cormorant Garamond / Crimson Pro — academia/scholarly mood) is wrong for a fintech product. Replaced with the "Modern Dark Cinema" pairing from the same search tool (`--domain typography "modern clean fintech sans serif"`), explicitly tagged for fintech/trading/dashboards.

- **Heading Font:** Inter (600/700, tight tracking)
- **Body Font:** Inter (400/500)
- **Mood:** dark, technical, precision, clean, premium, professional, fintech
- **Google Fonts:** [Inter](https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap)

**Expo usage:** `@expo-google-fonts/inter` (`Inter_400Regular`, `Inter_500Medium`, `Inter_600SemiBold`, `Inter_700Bold`), loaded via `useFonts` + `expo-splash-screen`.

### Spacing Variables

*Density: 5/10 — Standard*

| Token | Value | Usage |
|-------|-------|-------|
| `--space-xs` | `4px` / `0.25rem` | Tight gaps |
| `--space-sm` | `8px` / `0.5rem` | Icon gaps, inline spacing |
| `--space-md` | `16px` / `1rem` | Standard padding |
| `--space-lg` | `24px` / `1.5rem` | Section padding |
| `--space-xl` | `32px` / `2rem` | Large gaps |
| `--space-2xl` | `48px` / `3rem` | Section margins |
| `--space-3xl` | `64px` / `4rem` | Hero padding |

### Shadow Depths

| Level | Value | Usage |
|-------|-------|-------|
| `--shadow-sm` | `0 1px 2px rgba(0,0,0,0.05)` | Subtle lift |
| `--shadow-md` | `0 4px 6px rgba(0,0,0,0.1)` | Cards, buttons |
| `--shadow-lg` | `0 10px 15px rgba(0,0,0,0.1)` | Modals, dropdowns |
| `--shadow-xl` | `0 20px 25px rgba(0,0,0,0.15)` | Hero images, featured cards |

---

## Component Specs

### Buttons

```css
/* Primary Button */
.btn-primary {
  background: #059669;
  color: white;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}

.btn-primary:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}

/* Secondary Button */
.btn-secondary {
  background: transparent;
  color: #1E40AF;
  border: 2px solid #1E40AF;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}
```

### Cards

```css
.card {
  background: #0F172A;
  border-radius: 12px;
  padding: 24px;
  box-shadow: var(--shadow-md);
  transition: all 200ms ease;
  cursor: pointer;
}

.card:hover {
  box-shadow: var(--shadow-lg);
  transform: translateY(-2px);
}
```

### Inputs

```css
.input {
  padding: 12px 16px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  font-size: 16px;
  transition: border-color 200ms ease;
}

.input:focus {
  border-color: #1E40AF;
  outline: none;
  box-shadow: 0 0 0 3px #1E40AF20;
}
```

### Modals

```css
.modal-overlay {
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
}

.modal {
  background: white;
  border-radius: 16px;
  padding: 32px;
  box-shadow: var(--shadow-xl);
  max-width: 500px;
  width: 90%;
}
```

---

## Style Guidelines

**Style:** Enterprise SaaS (Mobile)

**Keywords:** enterprise, saas, b2b, professional, indigo, violet, gradient, polished, trustworthy, clean, approachable, spring, haptic

**Best For:** B2B backend management, productivity tools, government and finance mobile apps, SaaS companion apps, enterprise dashboards

**Key Effects (adapted to this project's actual palette — Trust Blue → Sky Blue, not indigo/violet):** `#1E40AF → #3B82F6` gradient on primary CTAs, FAB and active tab highlight; positive amounts/income in `#059669` (accent), negative amounts/expenses in `#DC2626` (destructive) — colour itself is never the only signal (always paired with `+`/`-` prefix and an up/down icon per the accessibility checklist; colored card shadows `rgba(30,64,175,0.12)`; pill buttons or 12pt radius; full-width CTA at screen bottom; spring press scale 0.97; floating label inputs with animated focus border; skeleton loading pulses (`--color-muted` tint); Bottom Sheets with drag dismiss for forms; swipe-to-action list rows (edit/delete) on transactions; scroll-linked title collapse on list screens.

### Page Pattern

**Pattern Name:** App Store Style Landing

- **Conversion Strategy:** Show real screenshots. Include ratings (4.5+ stars). QR code for mobile. Platform-specific CTAs.
- **CTA Placement:** Download buttons prominent (App Store + Play Store) throughout
- **Section Order:** 1. Hero with device mockup, 2. Screenshots carousel, 3. Features with icons, 4. Reviews/ratings, 5. Download CTAs

---

## Motion

**Stagger List** (Standard) — Trigger: load or scroll | Duration: 300-450ms | Easing: `back.out(1.4)`

```js
gsap.from('.grid-item', { opacity: 0, scale: 0.92, y: 16, duration: 0.4, stagger: { each: 0.06, from: 'start', grid: 'auto' }, ease: 'back.out(1.4)' });
```

**Framework notes:** grid: 'auto' lets GSAP infer rows/columns from a CSS grid layout for a natural wave stagger

- ✅ Combine with from: 'center' for a bento-grid layout to draw the eye inward first
- ❌ Don't use back.out on dense data tables; the overshoot reads as sloppy on informational UI
- ⚡ Group DOM writes; avoid interleaving layout reads (getBoundingClientRect) between staggered tweens

---

## React Native Implementation Notes

Stack-specific guidance (`--stack react-native` + `--domain web "safe area accessibility touch"`), binding for all screens:

- **Icons:** `phosphor-react-native` (outline weight="regular" default, weight="fill" for active/selected tab state), size 20px for inline/list icons, 24px for tab bar and section headers, 28-32px for empty-state illustrations. No emoji anywhere in the UI.
- **Gradients:** `expo-linear-gradient` for primary CTA backgrounds, FAB, active tab pill and the dashboard summary card header (`#1E40AF → #3B82F6`, `start={{x:0,y:0}} end={{x:1,y:1}}`).
- **Animation:** `react-native-reanimated` (`useSharedValue`/`useAnimatedStyle`, worklets — never `Animated` from core for anything gesture-driven) + `react-native-gesture-handler` for swipe-to-delete/edit on transaction rows. Standard motion tier (300-450ms) for list entrance (staggered fade+translateY, ~40ms stagger, capped at ~8 items to avoid a sluggish feel on long lists), spring press-scale (0.97) on all Pressable cards/buttons, layout transitions via `Layout.springify()` on list add/remove. Always branch on `AccessibilityInfo.isReduceMotionEnabled()` and fall back to an instant/opacity-only transition.
- **Touch:** `Pressable` everywhere (not `TouchableOpacity`), `hitSlop={8}` minimum on icon-only buttons, all touch targets ≥ 44×44pt, ≥ 8dp spacing between adjacent touchables, every icon-only button gets `accessibilityLabel` + `accessibilityRole="button"`.
- **Safe areas:** every screen root wrapped in `SafeAreaView` (`react-native-safe-area-context`), no tappable content under the status bar/notch or the bottom gesture bar.
- **Accessibility:** visible `<Text>` label paired with every `TextInput` (never placeholder-only, per the existing `TextField` component — keep this), `accessibilityLiveRegion="polite"` on async status/error banners, decorative icons marked `accessible={false}`.

## Anti-Patterns (Do NOT Use)

- ❌ Playful design
- ❌ Unclear fees
- ❌ AI purple/pink gradients

### Additional Forbidden Patterns

- ❌ **Emojis as icons** — Use SVG icons (Heroicons, Lucide, Simple Icons)
- ❌ **Missing cursor:pointer** — All clickable elements must have cursor:pointer
- ❌ **Layout-shifting hovers** — Avoid scale transforms that shift layout
- ❌ **Low contrast text** — Maintain 4.5:1 minimum contrast ratio
- ❌ **Instant state changes** — Always use transitions (150-300ms)
- ❌ **Invisible focus states** — Focus states must be visible for a11y

---

## Pre-Delivery Checklist

Before delivering any UI code, verify:

- [ ] No emojis used as icons (use SVG instead)
- [ ] All icons from consistent icon set (Heroicons/Lucide)
- [ ] `cursor-pointer` on all clickable elements
- [ ] Hover states with smooth transitions (150-300ms)
- [ ] Light mode: text contrast 4.5:1 minimum
- [ ] Focus states visible for keyboard navigation
- [ ] `prefers-reduced-motion` respected
- [ ] Responsive: 375px, 768px, 1024px, 1440px
- [ ] No content hidden behind fixed navbars
- [ ] No horizontal scroll on mobile
