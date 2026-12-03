# ProductivityTools.Spendings.WebApp

Angular web application for **ProductivityTools Spendings** (Family Expenses), providing desktop and mobile views for managing personal and family finances.

## Tech Stack

- **Angular 21** (standalone components, signals, `OnPush` change detection, lazy-loaded routes)
- **TypeScript** & **Vitest** (unit tests)
- **Firebase Authentication** (Google sign-in + Bearer token HTTP interceptor)
- **Firebase Hosting** (automated CI/CD via GitHub Actions)

## Key Views & Features

- **Transactions (`/spendings`, `/spendings/:id`)**
  - Filterable transaction list (date, type, text search, amount, account, category, Allegro link, refund status) with inline category/note editing and responsive mobile cards.
  - Transaction details view with linked Allegro items, refund pairing, and raw e-mail/statement context.
- **Reports (`/reports` & mobile `/m/reports`)**
  - Desktop dashboard: cumulative daily spending with end-of-month forecast and category donut, data hygiene counters, category × month pivot table and stacked bar chart (by category or group), category share donut, 12-month moving average (MAT), and recurring payments.
  - Mobile reports (`/m/reports`, lazy-loaded): monthly cumulative spending donut with legend, plus a sliding 3-month "Wydatki wg kategorii" stacked bar chart with button/swipe navigation and interactive category/group filter chips.
- **Statement Import (`/statement-import`)**
  - Upload mBank HTML statements, inspect reconciliation matches/candidates, link or import missing operations, and ignore non-relevant rows.
- **Source Data Browsers (`/browse/...`)**
  - Browse raw mBank e-mails (calendar overview, HTML preview, and delete-for-reimport), Allegro e-mails, Allegro purchases, and card authorizations.
- **Configuration (`/settings/...`)**
  - Manage accounts dictionary, category groups, category colors, name-to-category mappings, and account-based category rules.
- **Runtime Status Bar**
  - Displays session/online status, recent API activity, and a browser-persisted backend environment selector.

## Local Development

```bash
npm ci
npm start        # Dev server on http://localhost:4200
npm test -- --watch=false   # Run Vitest unit tests
npm run build    # Production build
```

## Related Repositories

- **Architecture Overview:** [ProductivityTools-Spendings.github.io](https://github.com/ProductivityTools-Spendings/ProductivityTools-Spendings.github.io)
- **Backend API:** [ProductivityTools.Spendings.WebApi](https://github.com/ProductivityTools-Spendings/ProductivityTools.Spendings.WebApi)
- **mBank Importer:** [ProductivityTools.Spendings.mBank](https://github.com/ProductivityTools-Spendings/ProductivityTools.Spendings.mBank)
- **Allegro Importer:** [ProductivityTools.Spendings.Allegro](https://github.com/ProductivityTools-Spendings/ProductivityTools.Spendings.Allegro)
