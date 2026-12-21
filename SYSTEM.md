# QL System (logged-in app)

The system that opens after log in. It is built from **QL Template 1 - Food Costing**, **QL Template 2 - Full Menu** and **QL Template 3 - Full Package** (Template 3 holds everything in 1 and 2), with the dashboard modelled on the **DASHBOARD** sheet of **QL Template 4 - Opening**. Every workspace starts empty: no items, prices or suppliers from the template files.

The marketing pages, Recipe Books and prices in `index.html` are unchanged.

## Files

| File | What it does |
| --- | --- |
| `app/ql-core.js` | Accounts, roles, storage and the calculation engine. The engine follows the template formulas sheet by sheet. |
| `app/ql-ui.js` | The shell (header, Master Details menu) and every screen. |
| `app/ql-i18n.js` | English / Arabic switch with right-to-left layout, for the website and the system. |
| `app/ql-system.css` | Styles, in the site's own colours. |

## Screens (Master Details menu)

- **Overview:** Charts, How to use
- **Items & setup:** Items, Suppliers (with contact details), Yield test, Costing automatic, Conversion, Lists & settings
- **Recipes:** Sub recipes, Main recipes, Recipe cards (photo, steps, print, download, share), Recipe index, Sub index, Allergen matrix, Recipe lines
- **Daily work:** Daily purchases, Purchasing (orders by email or WhatsApp), Receiving & credit notes, Daily sales, Wastage, Complimentary, Labour, Prep list, Food safety (temperatures, opening and closing checks, HACCP records, equipment), POS connection
- **Month-end reports:** Inventory, Order list, Price alerts, Price history, Consumption (From/To dates, print), Food cost, P&L, Variance, Menu engineering
- **Automatic helpers:** Changes log
- **Account:** Users & roles, Plan & billing

The month picked at the top filters every screen, so months never mix. Currency (USD or QAR) changes the labels only, as in the templates.

## Roles

Owner plus 5 users per subscription.

| | Owner | General Manager | Executive Chef | Head Chef | Sous Chef | Purchasing Manager |
| --- | --- | --- | --- | --- | --- | --- |
| Daily screens, Consumption | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| P&L and Labour (salaries) | ✓ | ✓ | ✓ | – | – | – |
| Delete items, recipes, rows | ✓ | – | ✓ | ✓ | – | – |
| Users and subscription | ✓ | – | – | – | – | – |

## What needs the live server

This is a static site, so in this version accounts and data are kept in the visitor's browser (`localStorage`). Before real customers use it, connect a backend (for example Supabase, Firebase or Netlify Identity + a database). The places to connect are:

- **Accounts and log in:** `QL.signup`, `QL.login`, `QL.findUser` in `app/ql-core.js`.
- **Subscription status:** `restaurant.status` (`pending` / `active`). QL activates it after payment. The "Activate for testing" button on Plan & billing is for the preview only and should be removed when the server is connected.
- **Login email to the owner:** every login calls `QL.recordLogin`, which queues the email and calls `QL.backend.notifyLogin(mail)` when it exists. Implement that function on the server side (send `mail.to`, `mail.subject`, `mail.body`).
- **Workspace data:** saved with `save()` / `loadWS()` in `app/ql-ui.js` under the key `qls-ws-<restaurant id>`.
- **POS automatic connection:** the POS screen documents a `POST /api/pos/sales` endpoint. It needs the server and the POS provider's keys. Until then, sales come in by CSV or Excel file import with column mapping.

Purchase orders open the user's own mail app (`mailto:`) or WhatsApp (`wa.me`); nothing is sent by the site itself.

## Recipe Books (subscribers only)
- Removed from the public home page. They open from the system menu, next to Dashboard, only for an active subscription (the free demo shows them locked).
- Each restaurant sees one book, for the restaurant type picked at sign-up (Lebanese, French, Mediterranean, Turkish, Coffee shop / bites / bistro). The owner, GM or Executive Chef can change the type on the Recipe Books screen.
- Books kept: Lebanese, French, Mediterranean, Turkish, Coffee & Bistro (100 each). Greek, Spanish and Mexican were removed. 
- Inside a book, recipes are split by section (Soups, Salads, Starters, Main Courses; the coffee book uses Bites, Small Plates, Salads & Bowls, Sandwiches & Toasts, Sweet Bites).
- The recipes live in app/ql-recipes.js and load only when a subscriber opens the screen. On a static site that file can still be fetched by anyone who knows its address; the live server should serve it only to signed-in, active accounts.
- Photo slot: a recipe row can carry a photo URL at index 8 and a photo credit at index 9. Use only photos with a licence that allows commercial use, and record each credit.

## Menu layout
- Dashboard, with the cost screens under it: Food cost, P&L, Variance, Menu engineering.
- Recipe Books.
- Reports: Sales report, Consumption, Inventory, Order list, Price alerts, Price history.
- Master Details: everything else (setup, recipes, daily work, helpers).

## Food Safety (top menu)
- HACCP reference by country, chosen at sign-up and changeable on the screen.
  - Qatar: limits and section numbers from the Ministry of Public Health's Food Safety Code of Practice for Food Services, Revision 0, October 2020 (read from a copy of that document; the MoPH site blocks automated download).
  - Lebanon: Food Safety Law No. 35 of 2015 is cited as the framework. It does not state temperature limits, and no official Lebanese figures were confirmed, so the screen shows none until the restaurant enters its own.
  - Each restaurant can set its own limit per step; on-screen records are checked against it.
- Daily logs (temperatures, opening and closing checks, HACCP records, equipment), 13 record types to print blank or fill in on screen, a daily / weekly / monthly cleaning schedule, 9 SOP templates, certificates and licences with files, sick-leave certificates (optionally added to the vacation tracker), and 4 wall posters.
- Posters are QL's own design written from official guidance (WHO hand hygiene guidance, MoPH code sections 6.5 and 6.7); no third-party poster artwork is copied.
