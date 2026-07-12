# Envoya Dashboard

A multi-page Express + EJS + Bootstrap 5 app. Top navigation (not a sidebar),
colors sampled directly from your logo, a Home page, and full CRUD (Create,
Read, Update, Delete) on every list-based page.

## Run it

```bash
npm install
npm start
```

Open **http://localhost:3000**.

## Pages

| Route | What's there |
|---|---|
| `/` | **Home** — intro to Envoya, plus the full filterable pillar grid (formerly a separate Product page) |
| `/overview` | Metrics, the morning digest, and the overnight action feed (full CRUD) |
| `/integrations` | Node toggle board + one query-to-action example per platform |
| `/inventory` | Suppliers & inventory — stock on hand, availability, and purchase order progress (full CRUD) |
| `/marketing` | Campaigns by channel, status, reach, and engagement (full CRUD) |
| `/support` | Satisfaction stats + customer feedback (full CRUD) |
| `/assistant` | Live chat (talks to your n8n workflow) + connection status + FAQ accordion |

There's no Settings page and no Botpress — see "Chat / n8n connection" below.

## What changed from the last version

- **Found and fixed the actual reason the chat bubble wasn't clickable.**
  `views/partials/scripts.ejs` had picked up its own duplicate inline
  `<script>` blocks — separate from `public/js/app.js` — that re-bound a
  *second* click handler to the same launcher element. Two listeners both
  toggling the same CSS class on one click meant the class got added then
  immediately removed, so the panel could never visibly open. Removed the
  duplicates; all chat behavior now lives only in `app.js`.
- **Chat history now persists across page navigation.** Both the floating
  widget and the Assistant page's box save their conversation to
  `sessionStorage` after every message and restore it on load — so
  clicking between Home → Overview → Assistant etc. no longer resets the
  conversation back to the greeting. A manual refresh clearing it is fine
  (and in most browsers it won't even do that, since sessionStorage
  survives refreshes too — it only clears when the tab closes).
- **Chat interface is bigger.** Toggle button 56px → 68px, panel width
  330px → 420px, message area 220px → 400px tall, larger input/send
  button and text size. Same changes applied to the Assistant page's inline
  box (340px → 480px tall panel).
- **Quick-reply buttons added.** Both the floating widget and the
  Assistant page box now show a row of buttons ("Track my order", "Check
  availability", "Book a fitting", "Talk to a human") above the input —
  click one and it sends that message the same way typing and hitting
  Send would. The text input is still there for anything not covered by
  a button.

- **Supplier Details and Our Inventory are now separate.** `/inventory`
  has two independent sections/tables, each with its own CRUD:
  - **Supplier Details** — supplier name, product, PO status, progress
    (the procurement pipeline).
  - **Our Inventory** — product, stock on hand, availability (what's
    actually on the shelf right now). A product can show "In Stock" here
    even while its supplier record is still mid-PO — they're decoupled on
    purpose, same as in a real ops setup.
  Backed by two separate arrays in `server.js` (`suppliers` and
  `inventory`) with their own ID sequences and `/api/suppliers/*` /
  `/api/inventory/*` routes.
- **Marketing's suggested template is now driven by campaign reach, not a
  separate product list.** It looks at the `campaigns` array, finds
  whichever has the highest `reach`, and matches it against
  `templateLibrary` (by keyword) — with "Aurora Knit Restock Teaser"
  currently your top campaign at 12,400 reach, it suggests the **Aurora
  Knit Spotlight Template**, and shows your actual product photo
  (`public/assets/products/aurora-knit.jpg`) instead of a generic icon.
  Other products still fall back to an emoji icon until you add their own
  photo the same way. "Use This Template" opens the Add Campaign modal
  pre-filled with that template's name.
- **Fixed a chat routing bug from the n8n split.** `server.js` already had
  separate `faqWebhook` (big assistant box) and `bubbleWebhook` (floating
  bubble) with matching `/api/faq-chat` and `/api/chat` routes, but the
  front-end was sending both chats to `/api/chat`. Now the Assistant page's
  box correctly hits `/api/faq-chat`.
- **Fixed a duplicate click-handler bug.** `chatbubble.ejs` had picked up
  its own inline toggle script in addition to the one already in `app.js`
  — two listeners toggling the same class meant a click could cancel
  itself out and the panel wouldn't reliably open. Removed the duplicate;
  toggle behavior (including opening via the label pill) now lives only
  in `app.js`.

- **Colors fixed to match the logo exactly.** Previous values were an
  approximation; these are sampled directly from `logo-mark.png`:
  `--ink: #000E41`, `--blue: #0D99FE`, `--violet: #A47AFD`.
- **Navigation moved to the top** — no more left sidebar.
- **Home page added** — `/` now renders a real intro page instead of
  redirecting straight to the dashboard.
- **Settings page removed.** Chat config now lives directly in `server.js`
  as a plain object (see below).
- **"Active Automation Nodes" removed** from the Overview metrics; replaced
  with **Avg. Customer Satisfaction**, computed live from the Support page's
  feedback data.
- **CRUD actually works now.** Previously "Edit" on the action feed did
  nothing useful. Every list (Action Feed, Inventory, Marketing, Support)
  now has working Add / Edit / Delete via a modal form and real server
  routes — tested end to end.
- **Chat icon fixed.** The floating button used a heart-shaped icon by
  mistake; it's now a clear speech-bubble icon with an "AI" badge and a
  "Chat with Envoya AI" label next to it, so it reads unmistakably as
  support/chat.
- **New pages:** Inventory (suppliers, stock on hand, and PO progress), Marketing
  (campaigns), and Support (satisfaction + feedback) — each backed by its
  own in-memory array with full CRUD.
- **Product page removed** — its 6 pillar cards (with the category filter)
  now live directly on the Home page instead of a separate route.
- **Botpress removed entirely.** The chat widget is now this project's own
  UI, talking directly to your n8n workflow — no third-party bot platform
  in the loop at all.

## Chat / n8n connection

`server.js` has one config object:

```js
const chatbot = {
  n8nWebhook: "https://randyhan45.app.n8n.cloud/webhook-test/812af56e-1398-4dd8-9344-92ba657d16fb/webhook"
};
```

Every chat widget on every page (the floating bubble bottom-right, and the
inline chat on `/assistant`) is this project's own HTML/JS — nothing from
Botpress. When someone sends a message:

1. The browser POSTs `{ message, sessionId }` to **this server's**
   `POST /api/chat` route.
2. `server.js` forwards that message server-side to `chatbot.n8nWebhook`.
3. Whatever n8n returns (checked for a `reply`/`output`/`text`/`message`
   field, or used as plain text) gets sent back to the browser and shown
   as the assistant's response.

The browser never talks to n8n directly, which avoids CORS issues and
keeps the webhook URL out of your page source.

**Two things worth knowing about the URL currently in there:**

- It's a **`/webhook-test/...`** URL. Those only fire once per click of
  "Execute workflow" in the n8n editor, and only while that tab is open
  and listening — so it will *not* respond reliably until you either keep
  the n8n editor armed, or (better) activate the workflow and switch this
  to the **production** URL (same path, `/webhook/` instead of
  `/webhook-test/`).
- If your n8n workflow has an old trigger, test node, or different
  webhook configured from earlier experimentation, that lives inside
  **n8n itself**, not in this codebase — check the workflow's Webhook
  node there to make sure it's the one this URL actually points at.

## How CRUD is wired

Every list page follows the same pattern:

1. A **modal** (Bootstrap) with one form, reused for both Add and Edit.
2. A small inline `<script>` on the page (`openXModal(item)`) that either
   clears the form (Add) or fills it from the row's data and points the
   form's `action` at the `.../update` route (Edit).
3. Plain HTML forms POST to Express routes in `server.js`
   (`/api/suppliers`, `/api/suppliers/:id/update`,
   `/api/suppliers/:id/delete` — these back the Inventory page — and the
   same shape for campaigns, feedback,
   and actions) — no fetch/AJAX needed for these, so there's nothing to
   silently fail. Each route redirects back to the page on success.

## Project structure

```
├── server.js                     # routes, in-memory arrays, n8n chat proxy (/api/chat)
├── package.json
├── views/
│   ├── partials/
│   │   ├── head.ejs              # <head>, Bootstrap, fonts, stylesheet
│   │   ├── topnav.ejs            # logo + top nav (shared across all pages)
│   │   ├── topbar.ejs            # eyebrow/title/subtitle + search
│   │   ├── chatbubble.ejs        # ← the chat widget UI (talks to /api/chat)
│   │   └── scripts.ejs           # closing tags + JS includes
│   ├── home.ejs                  # intro + full pillar grid (filterable)
│   ├── overview.ejs
│   ├── integrations.ejs
│   ├── inventory.ejs             # suppliers + stock on hand + PO progress
│   ├── marketing.ejs
│   ├── support.ejs
│   └── assistant.ejs
└── public/
    ├── css/style.css              # Envoya theme (colors sampled from logo)
    ├── js/app.js                  # search, filters, toggles, chat, digest
    └── assets/logo-mark.png
```
