# Cofecup Frontend (Mobile & Web)

Cross-platform mobile (iOS & Android) and web application for **Cofecup**, built with Expo, React Native, Expo Router, and TypeScript. Customers can discover local specialty coffee shops, customize pickup orders, and track brew progress in real time, while shop owners can manage storefronts, menus, and incoming order queues from the built-in Coffee Shop Studio.

Companion backend repository: **[BSIT-G-Coders/CoffeeCup-BE](https://github.com/BSIT-G-Coders/CoffeeCup-BE)**

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Expo `~58.1.1` & Expo Router `~58.0.34` (file-based routing, typed routes, `Stack.Protected` guards) |
| UI Runtime | React `19.3.0` (React Compiler enabled), React Native `0.88.1`, React Native Web `~0.21.4` |
| Language | TypeScript `~6.0.3` (`strict: true`) |
| Auth & Storage | `expo-secure-store` (native iOS/Android) / `window.localStorage` (web) |
| Media & Files | `expo-image`, `expo-image-picker`, `expo-file-system` |
| Icons & UI | `@expo/vector-icons` (`Ionicons`), `react-native-safe-area-context`, `react-native-reanimated` |
| Unit Testing | Node.js built-in test runner (`node --test`) |

---

## Core Features

### Customer Discovery & Storefront
- **Coffee Shop Feed**: Debounced keyword search (shop name, city, address, description, or drink name), city filter chips, sorting (`Featured`, `Most Items`, `A–Z`), and paginated load-more with total count tracking.
- **Shop Detail & Menu**: Storefront banner, starting price badge, sanitized clickable contact links (`tel:`, `mailto:`, `https:`), menu search, and sorting (`Featured`, `Price: Low–High`, `Price: High–Low`, `A–Z`).

### Single-Shop Cart & Checkout
- **Single-Shop Cart Guard**: Enforces one coffee shop per cart and prompts for confirmation before replacing items when switching shops.
- **Checkout Customizations**: Quantity controls (capped at 100), undo-remove recovery, pickup window selector (`ASAP`, `In 15 min`, `In 30 min`, `In 45 min`), one-tap barista note presets (`Less ice`, `Less sweet`, `Oat milk`, `Extra hot`, `No sugar`, `Extra shot`), prep-time estimator, and integer-cent Philippine Peso (`₱`) formatting.

### Order History & Live Tracking
- **Orders Dashboard**: Summary cards (active orders, completed orders, total spent excluding cancelled), instant search across order numbers, shop names, and drinks, plus status filter chips.
- **Order Detail**: 4-step progress tracker (`Placed` → `Brewing` → `Ready` → `Picked up`), parsed pickup window tags and barista notes, cancellation for `pending` orders, and one-tap reorder back into the cart.

### My Coffee Shop Studio (Owner Dashboard)
- **KPIs & Storefront Checklist**: Multi-shop switcher, live KPI metrics (menu count, average item price, active order queue, non-cancelled revenue), and a storefront completeness checklist (cover photo, contact info, website, menu items).
- **Menu & Order Management**: Create, edit, and delete coffee shops and products with photo uploads (`expo-image-picker`) and price presets (`₱95`–`₱185`); advance incoming orders through `Start Preparing` → `Mark Ready` → `Complete Order` or cancel.

### Authentication & Account Safeguards
- **Protected Routes**: Automatic session hydration on startup, global `401` unauthorized session reset, and sign-out confirmation warning when items remain in the cart.

---

## Architecture & Project Structure

```text
frontend/
├── assets/                          # App icons, splash icon, adaptive icons, and favicon
├── scripts/
│   └── reset-project.js             # Expo starter reset utility
├── src/
│   ├── global.css                   # Web font/style entry imported by theme
│   ├── app/                         # Expo Router file-based screens
│   │   ├── _layout.tsx              # Root providers (SafeArea, Auth, Cart) & Stack.Protected routes
│   │   ├── auth.tsx                 # Sign-in and account registration screen
│   │   ├── cart.tsx                 # Cart review, pickup window, barista notes & checkout
│   │   ├── shop-form.tsx            # Modal form to create/edit a coffee shop + cover upload
│   │   ├── product-form.tsx         # Modal form to create/edit a menu item + photo upload
│   │   ├── (tabs)/
│   │   │   ├── _layout.tsx          # Bottom tab bar (Feed, Orders, My Shop, Profile)
│   │   │   ├── index.tsx            # Coffee shop discovery feed
│   │   │   ├── orders.tsx           # Customer order history, stats & search
│   │   │   ├── my-shop.tsx          # Coffee Shop Studio (menu + order queue)
│   │   │   └── profile.tsx          # Account overview, quick links & sign-out
│   │   ├── shop/
│   │   │   └── [id].tsx             # Shop storefront & interactive menu
│   │   └── orders/
│   │       └── [id].tsx             # Order tracking timeline, cancel & one-tap reorder
│   ├── components/
│   │   ├── CoffeeImage.tsx          # Image loader with API URL resolution & shop initials fallback
│   │   ├── FormField.tsx            # Reusable labeled TextInput with required & error states
│   │   ├── StateView.tsx            # Loading, empty, and error state view with action buttons
│   │   └── StatusBadge.tsx          # Color-coded order status pill with Ionicons
│   ├── constants/
│   │   └── theme.ts                 # Warm coffee palette (Colors), Fonts, Spacing, Radius & Shadow
│   ├── context/
│   │   ├── AuthContext.tsx          # Auth state, token hydration, signIn/register/signOut/refreshUser
│   │   └── CartContext.tsx          # Cart reducer state, pickup window, notes & undo restore
│   └── lib/
│       ├── api.ts                   # Fetch wrapper, timeouts, ApiError, multipart uploads & API clients
│       ├── checkout.ts              # Pickup windows, note presets, prep-time estimator & note composer
│       ├── confirm.ts               # Cross-platform confirm dialog (Alert.alert / window.confirm)
│       ├── core.ts                  # Currency formatting (₱), API/image URL resolution, cartReducer, status meta
│       ├── discovery.ts             # Shop/menu sorting, starting price, safe contact URLs & pagination merge
│       ├── orders.ts                # Order stats, query filtering, relative times, note parsing & reorder helpers
│       ├── storage.ts               # Token persistence (SecureStore on native, localStorage on web)
│       ├── studio.ts                # Studio KPIs, storefront checklist, URL normalization & form validation
│       ├── types.ts                 # Shared TypeScript domain interfaces
│       └── *.test.mjs               # Node unit test suites (core, discovery, checkout, orders, studio)
├── app.json                         # Expo config (scheme `cofecup`, web server output, typedRoutes, reactCompiler)
├── tsconfig.json                    # Strict TypeScript config with `@/*` and `@/assets/*` aliases
├── package.json
└── .env.example
```

---

## Navigation & Route Map

Root navigation in `src/app/_layout.tsx` wraps the app in `SafeAreaProvider` → `AuthProvider` → `CartProvider` and gates routes using Expo Router's `Stack.Protected`:

| Route | Guard | Presentation | Purpose |
| --- | --- | --- | --- |
| `/auth` | `!isAuthenticated` | Stack | Sign in or create a new account |
| `/(tabs)` (`index`, `orders`, `my-shop`, `profile`) | `isAuthenticated` | Tab Bar | Main 4-tab experience: Feed, Orders, My Shop, Profile |
| `/shop/[id]` | `isAuthenticated` | Stack | Shop storefront, contact links, and menu (supports `?highlight=` query param) |
| `/cart` | `isAuthenticated` | Stack | Cart summary, pickup window, barista notes, and order placement |
| `/orders/[id]` | `isAuthenticated` | Stack | Live order status stepper, notes, cancel, and reorder |
| `/shop-form` | `isAuthenticated` | Modal | Create or edit a coffee shop |
| `/product-form` | `isAuthenticated` | Modal | Create or edit a menu product |

---

## State Management, API Layer & Domain Modules

### Contexts (`src/context/`)
- **`AuthContext.tsx`**: Loads the persisted Bearer token from `storage.ts` on mount and verifies it via `GET /api/me`. Registers a global 401 unauthorized handler in `api.ts` to automatically clear stale sessions.
- **`CartContext.tsx`**: Manages single-shop cart state via `cartReducer`, tracks `pickupWindow` and `notes`, and exposes `restoreItem` for undo-remove support.

### HTTP Client & Multipart Uploads (`src/lib/api.ts`)
- **`apiFetch`**: Applies `Accept: application/json`, Bearer token headers, a **12s timeout** for JSON calls, and a **30s timeout** for `FormData` uploads. Parses Laravel `422` `errors` dictionaries into `ApiError.fieldErrors`.
- **Cross-Platform Image Uploads (`appendImageToFormData`)**: Reads selected images as a `Blob` on web or via `new ExpoFile(uri).bytes()` on native, and appends `_method=PUT` on `POST` requests so Laravel accepts multipart updates cleanly.
- **Namespaced API Modules**: `authApi`, `feedApi`, `shopApi`, `productApi`, `orderApi`, and `shopOrderApi`.

### Pure Domain Helpers (`src/lib/`)
Business rules are isolated in pure TypeScript modules with zero React Native UI dependencies so they can be unit-tested directly with Node:
- `core.ts` — `toCents`, `formatPrice`, `formatCents`, `resolveApiBaseUrl`, `resolveImageUrl`, `ensureImageFilename`, `getHttpErrorMessage`, `classifyClientFetchError`, `ORDER_STEPS`, `ORDER_STATUS_META`, `getNextOwnerStatus`, `cartReducer`, `getCartSummary`, `getShopInitials`.
- `discovery.ts` — `getShopStartingPriceCents`, `sortCoffeeShops`, `filterAndSortProducts`, `buildContactUrl`, `hasMorePages`, `mergeUniqueShops`.
- `checkout.ts` — `PICKUP_WINDOW_OPTIONS`, `BARISTA_NOTE_PRESETS`, `estimatePrepMinutes`, `hasNotePreset`, `toggleNotePreset`, `composeOrderNotes`, `getLineItemSubtotalCents`.
- `orders.ts` — `isActiveOrderStatus`, `getOrderStats`, `filterOrdersByQuery`, `formatOrderRelativeTime`, `parseOrderNotes`, `getReorderableItems`.
- `studio.ts` — `PRODUCT_PRICE_PRESETS`, `getShopStudioMetrics`, `getStorefrontChecklist`, `normalizeWebsiteInput`, `validateShopFormInput`, `validateProductFormInput`.

---

## Backend Connection & Environment Configuration

Copy `.env.example` to `.env` to explicitly configure the backend URL if needed:

```dotenv
# Set this to your computer's LAN IP when testing on a physical phone (e.g. http://192.168.1.50:8000)
EXPO_PUBLIC_API_URL=http://localhost:8000
```

`resolveApiBaseUrl()` in `src/lib/core.ts` determines `API_BASE_URL` in this order:
1. **`EXPO_PUBLIC_API_URL`** if defined and non-empty.
2. **Expo LAN host auto-detection** on non-web targets: extracts the host IP from `Constants.expoConfig?.hostUri` / `debuggerHost` (ignoring `localhost`, `127.0.0.1`, and `*.exp.direct`) and targets `http://<host>:8000`.
3. **Platform fallback**: `http://10.0.2.2:8000` on Android emulator, or `http://localhost:8000` on iOS simulator / web.

In addition, `resolveImageUrl()` automatically rewrites `localhost`, `127.0.0.1`, and relative `/storage/...` image URLs returned by Laravel to match the active `API_BASE_URL` so shop and product photos render on Android emulators and physical phones.

---

## Getting Started (Local Development)

### Prerequisites
- Node.js (v22+ recommended for native TypeScript execution with `node --test`) and npm
- Expo Go app (physical device) or Android Studio / Xcode simulator
- Running [Cofecup Laravel Backend](https://github.com/BSIT-G-Coders/CoffeeCup-BE) (`php artisan serve --host=0.0.0.0 --port=8000`)

### Installation & Run

```bash
git clone https://github.com/BSIT-G-Coders/Coffeecup-Fe.git
cd Coffeecup-Fe
npm install
cp .env.example .env
```

If testing on a physical phone over Wi-Fi, update `EXPO_PUBLIC_API_URL` in `.env` to your computer's LAN IP (e.g., `http://192.168.1.50:8000`).

Start the app:

```bash
npm start          # Start Expo dev server (npx expo start)
npm run android    # Open on Android emulator/device
npm run ios        # Open on iOS simulator
npm run web        # Open in web browser
```

### Demo Accounts (from Backend Seeder)

If you seeded the Laravel backend with `php artisan migrate --seed`, you can sign in using:
- **Shop Owner**: `owner@cofecup.test` / `password`
- **Customer**: `customer@cofecup.test` / `password`

---

## Testing, Linting & Typechecking

### Unit Tests

Run all pure domain unit tests (27 tests across 5 suites):

```bash
node --test src/lib/*.test.mjs
```

Included test suites:
- `src/lib/core.test.mjs` — currency formatting, URL/image resolution, cart reducer, error diagnostics
- `src/lib/discovery.test.mjs` — shop/menu sorting, starting price, safe contact URLs, pagination merge
- `src/lib/checkout.test.mjs` — prep-time estimation, note presets, pickup window note formatting
- `src/lib/orders.test.mjs` — order statistics, search filtering, relative timestamps, note parsing, reorder grouping
- `src/lib/studio.test.mjs` — studio KPI metrics, storefront checklist, form validation

### Lint & Typecheck

```bash
npm run lint         # Runs npx expo lint
npx tsc --noEmit     # Strict TypeScript typechecking
```
