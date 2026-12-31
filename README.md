# goals-client

The web app of [Goals](https://app.goalssis.org), a personal finance app: dashboard, transactions, accounts and cards, budgets, savings plans, debts, scheduled payments, charts and a closed-beta investments module. It is a single-page app that talks to the [goals-server](https://github.com/fernandofedora/goals-server) API, and it installs as a PWA. User guides are at [fernandofedora.github.io/goal-document](https://fernandofedora.github.io/goal-document/).

## Contents

1. [Overview](#overview)
2. [Quick start](#quick-start)
3. [Scripts](#scripts)
4. [Project structure](#project-structure)
5. [Architecture](#architecture)
6. [Internationalization](#internationalization)
7. [Deployment](#deployment)
8. [Troubleshooting](#troubleshooting)

Contributing: see [CONTRIBUTING.md](CONTRIBUTING.md).

## Overview

| | |
|---|---|
| UI | React 19, React Router 7 |
| Build | Vite 8, `@vitejs/plugin-react` |
| Styles | Tailwind CSS 4 (`@tailwindcss/vite`, CSS-first config in `src/index.css`), theme colors as CSS variables |
| Components | Small shadcn-style primitives in `src/components/ui/` on Radix (dialog, select) |
| Charts | Recharts 3 |
| HTTP | Axios, one shared instance (`src/api.js`) |
| i18n | i18next + react-i18next, English and Spanish |
| Other | sonner (toasts), react-day-picker (date ranges), dnd-kit (Dashboard card order) |
| PWA | `vite-plugin-pwa` (Workbox), update on prompt |
| Lint | ESLint 9 flat config |

There is no test runner; `npm run lint` and `npm run build` are the checks.

## Quick start

Requirements: **Node.js 20.19 or later** (Vite 8 needs it; 24 LTS recommended), npm 10+, and a running [goals-server](https://github.com/fernandofedora/goals-server) (by default on `http://localhost:4000`).

```bash
git clone https://github.com/fernandofedora/goals-client.git
cd goals-client
npm ci
npm run dev        # http://localhost:5173
```

Sign up in the app, or create a super admin on the server with `npm run create-admin`. With the server's mail pointed at a closed port, new accounts can't be verified by email; a super admin account works right away.

### `VITE_API_URL`

The only setting. It is read **at build time** (`import.meta.env`), so changing it needs a new build.

| Value | Requests go to |
|---|---|
| not set or empty | `http://localhost:4000/api` |
| `https://api.example.com` | `https://api.example.com/api` |
| `https://app.example.com` (API on the same domain) | `https://app.example.com/api` |

Use the **full origin**, with no trailing slash and **without `/api`**: `src/api.js` appends `/api` itself, so `https://api.example.com/api` would request `/api/api/...`. Don't use `/` either: it builds `//api/...`, which the browser reads as a host called `api`.

Put it in `.env.production` for builds (git-ignored here) or `.env.local` for development (`*.local` is git-ignored).

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server on port 5173 with hot reload and the `/api` proxy |
| `npm run build` | Production build to `dist/`, including the service worker and manifest |
| `npm run preview` | Serves `dist/` locally to check a build (the service worker works here too) |
| `npm run lint` | ESLint over the project |

`scripts/mobile-audit.js` is a responsive check for [playwright-cli](https://github.com/microsoft/playwright-cli): for each route and width it reports page overflow, `<h1>` count, nested buttons and small touch targets. Edit the email and password at the top to a user of your **local** database before running it.

## Project structure

```
src/
├── main.jsx            Mounts <App> inside BrowserRouter; loads i18n and CSS
├── App.jsx             Providers, route table and route guards
├── api.js              The one axios instance (base URL, token, 401 handling)
├── i18n.js             i18next setup
├── index.css           Tailwind, theme variables (light and dark), base styles
├── locales/            en.json, es.json
├── pages/              One component per route; settings/ holds the Settings sub-pages
├── components/         Shared components
│   ├── ui/             Primitives: button, input, select, dialogs, switch, row menu…
│   ├── dashboard/      Dashboard cards, registry.jsx, layout.js, Customize dialog
│   ├── accounts/ budgets/ debts/ investments/ profile/ settings/ auth/
│   └── AppShell.jsx    Navigation (sidebar, phone tab bar), top bar, help links
├── context/            CurrencyProvider, LanguageProvider (+ their contexts)
├── hooks/              useTheme, useAuth, useDashboardData, useInvestmentsAccess…
├── utils/              session, userStorage, format, budgets, debts, csv…
└── lib/utils.js        cn() class joiner
public/                 Favicons and PWA icons
scripts/                mobile-audit.js
```

### Routes

Defined in `src/App.jsx`. The guards check the session **on the client** for a quicker redirect; the server checks every request again.

| Path | Page | Guard |
|---|---|---|
| `/login` | `Login` | public |
| `/register` | `Register` | public |
| `/reset-password` | `ResetPassword` (reads `?token=`) | public |
| `/verify-email/:token` | `VerifyEmail` | public |
| `/unsubscribe` | `Unsubscribe` (email link) | public |
| `/` | `Dashboard` | `ProtectedRoute` |
| `/transactions/add` | `AddTransaction` (transactions list and form) | `ProtectedRoute` |
| `/transactions/budget` | `Budget` | `ProtectedRoute` |
| `/transactions/budget/:budgetId` | `BudgetDetail` | `ProtectedRoute` |
| `/plans/savings` | `SavingPlan` | `ProtectedRoute` |
| `/plans/debts` | `Debts` (reads `?debt=` from email links) | `ProtectedRoute` |
| `/plans/accounts` | `Accounts` | `ProtectedRoute` |
| `/plans/accounts/:kind/:id` | `AccountDetail` (`kind` is `account` or `card`) | `ProtectedRoute` |
| `/plans/scheduled-payments` | `ScheduledPayments` | `ProtectedRoute` |
| `/plans/investments` | `Investments` | `InvestmentsRoute` |
| `/graphics/cashflow` | `Cashflow` | `ProtectedRoute` |
| `/graphics/categories` | `GraphicsByCategories` | `ProtectedRoute` |
| `/profile` | `Profile` | `ProtectedRoute` |
| `/settings/currency` | `SettingsCurrency` | `ProtectedRoute` (on `SettingsLayout`) |
| `/settings/accounts` | `SettingsAccounts` | `ProtectedRoute` |
| `/settings/categories` | `SettingsCategories` | `ProtectedRoute` |
| `/settings/rules` | `SettingsRules` | `ProtectedRoute` |
| `/settings/tags` | `SettingsTags` | `ProtectedRoute` |
| `/settings/cards` | `SettingsCards` | `ProtectedRoute` |
| `/admin/users` | `UserManager` | `SuperAdminRoute` |

Redirects: `/transactions` → `/transactions/add`; `/saving-plan` and `/plans` → `/plans/savings`; `/graphics` → `/graphics/categories`; `/settings` → `/settings/currency`; any unknown path → `/`.

| Guard | Lets in | Otherwise |
|---|---|---|
| `ProtectedRoute` | A token that isn't expired | Clears the session and goes to `/login`, remembering the page asked for so login can return there |
| `SuperAdminRoute` | Same, and `user.isSuperAdmin` in `localStorage` | `/` |
| `InvestmentsRoute` | Same, and investments access from `useInvestmentsAccess` (super admin or granted) | `/` (renders nothing while checking) |

The public pages render without navigation (`PublicFrame`); every other page renders inside `AppShell`. Each page is wrapped in an `ErrorBoundary` keyed by path, whose error screen offers **Report on GitHub**.

## Architecture

### API access

Always go through `src/api.js`; never call `fetch` or a new axios instance.

- Base URL: `${VITE_API_URL || 'http://localhost:4000'}/api`. Request paths leave out `/api`: `api.get('/transactions')`.
- A request interceptor adds `Authorization: Bearer <token>` from `localStorage.token`.
- A response interceptor calls `forceLogout()` on **any 401** except from `/auth/*` (so a wrong password never bounces the login page). The server answers 401 only for a missing or invalid token and 403 for "not allowed", and the client depends on that.
- `forceLogout()` (`utils/session.js`) clears `token` and `user`, sets a one-shot "session expired" flag for the login page, and does a hard `location.replace('/login')` so no financial data stays in memory. It runs once per burst of 401s.
- Creates that must not be duplicated on a flaky connection send a `requestId` UUID (`utils/requestKey.js`); the server returns the first saved row on a retry.
- `utils/serverError.js` maps the server's exact `message` strings (English or Spanish) to translation keys under `errors.server.*`; unknown messages are shown as they come. Add a mapping when the server gains a message users can see.

### Session

- `token` (JWT, 7 days) and `user` (JSON: `publicId`, `name`, `email`, `isSuperAdmin`, `canAccessInvestments`, `userCode`…) are **global** `localStorage` keys: they are the identity everything else is scoped by.
- `isTokenExpired()` decodes `exp` without verifying it, with 60 s of leeway, and fails closed. It only decides whether to redirect early.
- After login, `safeReturnPath()` sends the user back to the page they asked for, accepting only same-app paths.

### Preferences per user

UI preferences (filters, periods, tabs, collapsed panels, privacy mode, cached currency, language and Dashboard layout) go through `getPref` / `setPref` / `getPrefJSON` / `setPrefJSON` in `src/utils/userStorage.js`, **never raw `localStorage`**. Keys look like `pref:v1:<publicId>:<key>` (`anon` when signed out), so two people on the same browser never share preferences, and every access is wrapped in `try/catch` (private mode, full quota).

The one exception is the theme (`theme`, light or dark): it belongs to the browser and is applied before anyone signs in.

Preferences that should follow the user to other devices are also saved on the server: language and currency through `PUT /user/profile`, the Dashboard layout through `PUT /user/me/dashboard-layout`. The local copy draws the first frame; the server's value wins once it arrives.

### Providers

```
<BrowserRouter>
  <App>
    <CurrencyProvider key={currentUserId()}>   remounts on login/logout
      <LanguageProvider>
        <AppShell | PublicFrame>
          <ErrorBoundary key={pathname}>
            <Routes/>
    <Toaster/> <PwaUpdatePrompt/>
```

- **CurrencyProvider** holds the user's currency and **privacy mode** (hides every amount on screen; exports are unaffected) and exposes `money(value)` for formatting. It is keyed by the signed-in user's id, so logging in or out remounts it with that user's cache and re-syncs from the server: no value can leak between accounts.
- **LanguageProvider** wraps the global i18next instance. It remounts with the currency provider, applies the user's stored language, then syncs from `GET /user/me`. `setLanguage()` updates i18next, the local preference and the server.

### UI building blocks

- `src/components/ui/` holds the primitives: `button`, `icon-button`, `input`, `label`, `select` (Radix), `sheet-dialog` and `confirm-dialog` (Radix dialog), `switch`, `row-menu`, `page-header`, `month-stepper`, `date-range-picker`, `tag-picker`, `category-multi-select`, `chart` and `sonner` (toasts). Reuse them before writing a new control.
- `cn()` in `src/lib/utils.js` only joins class names (no tailwind-merge), so don't rely on a later class overriding an earlier one.
- Colors come from CSS variables in `src/index.css` (`--background`, `--foreground`, `--card`, `--border`, `--primary`, `--destructive`…), with a dark set under `[data-theme='dark']`. `useTheme()` toggles the attribute on `<html>`. Use the variables (`bg-[var(--card)]`), not fixed colors, so both themes work.
- `AppShell` is the navigation: a collapsible sidebar on desktop, a bottom tab bar with **More** on phones, the top bar (privacy toggle, theme, notifications, language), the **Help** link to the user guides in the current language, and **Report Issue**.

### Dashboard cards

The Dashboard is a list of cards the user can hide and reorder (**Customize**).

- `components/dashboard/layout.js`: `DASHBOARD_CARD_DEFS`, every card id in default order with its width (`full`, `half`, `third`), and `normalizeLayout()`, which drops unknown ids and appends new cards.
- `components/dashboard/registry.jsx`: `CARD_COMPONENTS` (id → component) and `CARD_TITLES` (id → i18n key, reused by the Customize dialog).
- `hooks/useDashboardLayout.js`: loads the local copy, then the server's, and saves both.

**To add a card:** add its id to `DASHBOARD_CARD_DEFS`, its component to `CARD_COMPONENTS`, its title to `CARD_TITLES` and `dashboard.customize.cards.<id>` to both locale files, and add the same id to the server's list in `goals-server/src/utils/dashboardLayout.js`, or saving a layout with it is rejected.

### PWA

`vite-plugin-pwa` builds the manifest and a Workbox service worker that precaches only the built static files (`js`, `css`, `html`, icons). **API responses are never cached**, and `/api/*` is excluded from the navigation fallback. Updates use `registerType: 'prompt'`: `PwaUpdatePrompt` checks for a new build every hour and shows a toast with **Reload** instead of swapping the app mid-session.

## Internationalization

- Every string the user sees goes through `t('…')` (`useTranslation()`), with its text in **both** `src/locales/en.json` and `src/locales/es.json`. English is the default and the fallback.
- Keys are nested by screen or feature (`dashboard.customize.cards.netWorth`, `settings.categories.addSub`). Look for an existing key before adding one.
- **Adding a key:** add it to `en.json` and `es.json` in the same commit, at the same path. A key missing in Spanish shows the English text; a key missing in both shows the raw key.
- Interpolation: `t('settings.categories.addSub', { name })` with `"Add subcategory to {{name}}"`. Plurals use i18next suffixes with `count`: `settings.inUse.transactions_one` / `_other`.
- Dates use the locale from `utils/dateLocale.js`; amounts use `money()` from the currency context.
- The user guides copy button and menu names from these files, so renaming a visible label means updating the guide in [goal-document](https://github.com/fernandofedora/goal-document) too.

To check that both files have the same keys:

```bash
node -e "const f=(o,p='')=>Object.entries(o).flatMap(([k,v])=>v&&typeof v==='object'?f(v,p+k+'.'):[p+k]);const a=new Set(f(require('./src/locales/en.json'))),b=new Set(f(require('./src/locales/es.json')));console.log('only en:',[...a].filter(k=>!b.has(k)));console.log('only es:',[...b].filter(k=>!a.has(k)))"
```

## Deployment

The build is static files; any static host or CDN works.

1. Set `VITE_API_URL` to the API's full origin (without `/api`), then `npm ci && npm run build`.
2. Serve `dist/` with a **single-page-app fallback**: unknown paths must return `index.html` (React Router handles them), except `/api/*` if the API shares the domain.
3. Serve `sw.js` and `index.html` without long cache headers, so users get new versions; hashed files in `assets/` can be cached for a long time.
4. Serve over HTTPS (needed for the service worker and installation).
5. The API must allow the app's origin (goals-server enables CORS) and its `FRONTEND_URL` must point at the deployed app, for links in emails.

Release the server first when the client depends on a new endpoint.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| Requests go to `/api/api/...` | `VITE_API_URL` ends in `/api` |
| Requests go to `localhost:4000` in production | `VITE_API_URL` wasn't set **when building** |
| Requests go to `https://api/...` | `VITE_API_URL` is `/`; use the full origin |
| `Network Error` / CORS error | The API isn't running, the URL is wrong, or the API doesn't allow this origin |
| Logged out right after an action | The API answered 401 for that request (the interceptor logs out on any 401 outside `/auth/*`) |
| A refresh on a deep link shows 404 | The host has no SPA fallback to `index.html` |
| Users keep seeing an old version | `sw.js` or `index.html` are cached by the host; they need short or no caching. The **Reload** toast appears once the new worker is found. |
| Text shows a raw key like `dashboard.foo` | The key is missing from the locale files |
| Investments menu missing | The user isn't a super admin and wasn't granted access |
| `npm run dev` fails with a Node version error | Vite 8 needs Node 20.19+ |
