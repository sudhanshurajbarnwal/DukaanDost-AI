# DukaanDost AI 

### Your Shop's Intelligent AI Agent

**Aapki Dukaan, Ab AI Ke Saath.**

DukaanDost AI is a Hindi-first AI business assistant designed to help small Indian shopkeepers manage their daily business through natural Hindi and Hinglish conversations.

Instead of navigating complicated forms and manually calculating business figures, shopkeepers can simply talk to their AI assistant to record sales, manage inventory, track expenses and understand business performance.

---

## 💡 Problem

Millions of small Indian retailers still manage their businesses using notebooks, memory and manual calculations.

Common challenges include:

- Difficulty maintaining daily sales records.
- Limited visibility into actual business profit.
- Manual inventory tracking.
- Unexpected stock shortages.
- Complicated digital business management tools.

DukaanDost aims to make business management simpler and more accessible through AI.

## 🚀 Our Solution

DukaanDost AI converts everyday shopkeeper conversations into structured and verified business operations.

**Example:**

A shopkeeper says:

> "Aaj 5 Surf aur 3 sabun bike."

DukaanDost AI:

1. Understands the Hindi/Hinglish command.
2. Identifies products from the shop's inventory.
3. Retrieves their saved selling prices.
4. Validates available stock.
5. Calculates the transaction.
6. Asks the shopkeeper for confirmation.
7. Updates sales and inventory after approval.

If product details are ambiguous, the assistant asks for clarification instead of guessing.

## ✨ Key Features

### 1. Hindi Voice-First AI Assistant

- Natural Hindi and Hinglish interaction.
- Voice input and text fallback.
- AI-powered command understanding.
- Conversational business assistance.

### 2. Smart Inventory Management

- Add and manage products.
- Track stock quantities.
- Monitor low-stock products.
- Maintain stock movement history.

### 3. Sales Management

- Record sales using natural language.
- Support multiple products in one transaction.
- Maintain sales history.
- Update inventory after confirmation.

### 4. Expense Management

- Record daily business expenses.
- Categorize expenses.
- View expense history.

### 5. Business Analytics

- Daily and weekly sales.
- Revenue and gross profit.
- Operating expenses.
- Net operating profit.
- Product performance and stock insights.

### 6. AI Business Advisor

- Ask questions about business performance.
- Identify products that need restocking.
- Receive understandable business insights.

## 🧠 AI Architecture

DukaanDost uses an AI agent workflow:

**Understand → Select Tools → Validate → Request Approval → Execute → Analyze**

The AI assistant uses registered tools to interact with business data.

Planned tools include:

- `get_inventory`
- `get_sales_summary`
- `draft_sale`
- `draft_expense`
- `suggest_reorder`
- `calculate_profit`

Financial calculations and inventory validation are handled by deterministic application logic, not AI-generated arithmetic.

No sale or expense is committed without appropriate user approval.

## 🛠️ Technology Stack

| Technology          | Purpose                       |
| ------------------- | ----------------------------- |
| React + Vite        | Frontend                      |
| Tailwind CSS        | UI styling                    |
| Node.js + Express   | Backend                       |
| Google Gemini API   | AI reasoning and tool calling |
| Web Speech API      | Voice-to-text                 |
| SpeechSynthesis API | Text-to-speech                |
| Supabase PostgreSQL | Database                      |
| Recharts            | Analytics and charts          |
| GitHub              | Version control               |

##  Project Architecture

```text
dukaandost-ai/
│
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── hooks/
│   │   ├── services/
│   │   └── utils/
│   └── package.json
│
├── server/
│   ├── src/
│   │   ├── agent/
│   │   ├── services/
│   │   ├── routes/
│   │   └── validators/
│   └── package.json
│
├── supabase/
│   └── migrations/
│
├── .gitignore
├── README.md
└── .env.example
```


## 🔗 Project Links

- **GitHub:** (https://github.com/sudhanshurajbarnwal/DukaanDost-AI)
- **Live Demo:** To be added
- **Demo Video:** To be added

## 👨‍💻 Mission

Our mission is to make AI-powered business management accessible to small shopkeepers across India.

**DukaanDost AI — Talk to Your Shop. Manage It Intelligently.**

---

## Project Structure

```text
dukaandost-ai/
├── client/                     # React + Vite + Tailwind CSS responsive PWA web application
├── server/                     # Node.js + Express backend API + Gemini Interactions + Supabase auth
├── supabase/
│   ├── migrations/             # PostgreSQL schema, RLS policies, atomic RPC, per-shop demo seeding
│   └── README.md
├── .env.example                # Root environment variable template
├── .gitignore
└── README.md
```

## Implemented Phases

- **Phase 1 — Foundation**: Responsive mobile-first SaaS dashboard (`Dashboard`, `AI Assistant`, `Inventory`, `Sales`, `Expenses`, `Reports`), Hindi/English UI (`हिंदी` / `EN`), INR formatting, PWA manifest & service worker.
- **Phase 2 — Gemini AI Agent + Voice**: `@google/genai` (`interactions.create`) integration, Zod-validated whitelisted tools, deterministic paise calculations, Web Speech API (`hi-IN`) voice input & `speechSynthesis` voice output.
- **Phase 3 — Supabase Auth, Onboarding & Database**:
  - Supabase Auth (`Sign Up`, `Login`, `Logout`, `Forgot Password`, `Reset Password`, email verification support, persistent sessions, protected routes).
  - One-time Shop Onboarding (`Owner Name`, `Shop Name`, `Phone`, `Business Category`, `Address`, optional `GST Number`).
  - PostgreSQL schema with Row Level Security (`auth.uid()` ownership isolation across `profiles`, `shops`, `products`, `sales`, `sale_items`, `expenses`, `stock_movements`).
  - Atomic PostgreSQL sale RPC (`record_sale_atomic`) with row locking, stock validation, deterministic totals/profit, `stock_movements` audit rows, and idempotency protection.
  - Per-shop isolated demo data seeding (`is_demo = TRUE`) with **Reset Demo** and **Clear Demo Data** controls.

---

## Supabase Project Setup (Phase 3)

### 1. Create a Supabase Project
1. Create a new project in [Supabase Dashboard](https://supabase.com/dashboard).
2. Open **Project Settings → API** and copy:
   - **Project URL** (`https://<project-ref>.supabase.co`)
   - **anon / public key**

### 2. Run SQL Migrations
In your Supabase **SQL Editor**, run the files under `supabase/migrations/` in exact numeric order:
1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_rls_policies.sql`
3. `supabase/migrations/003_atomic_sales_rpc.sql`
4. `supabase/migrations/004_demo_seeding.sql`

### 3. Configure Email Authentication in Supabase
1. In Supabase Dashboard, go to **Authentication → Providers → Email** and ensure **Email** is enabled.
2. Under **Authentication → URL Configuration**:
   - **Site URL**: `http://localhost:5173`
   - **Redirect URLs**: add `http://localhost:5173/login` and `http://localhost:5173/reset-password`

### 4. Configure Environment Variables

**Backend (`server/.env`)** — copy from `server/.env.example`:
```env
PORT=5001
NODE_ENV=development
CLIENT_URL=http://localhost:5173
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.8-flash
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=your_supabase_anon_key_here
```

**Frontend (`client/.env`)** — copy from `client/.env.example`:
```env
VITE_API_BASE_URL=http://localhost:5001
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key_here
```

> Never put `SUPABASE_SERVICE_ROLE_KEY`, database passwords, or `GEMINI_API_KEY` into `client/.env` or commit any `.env` files to Git.

---

## Running Locally

### 1. Install Dependencies

```bash
cd server && npm install
cd ../client && npm install
```

### 2. Start Backend & Frontend

Terminal 1 (Backend):
```bash
cd server
npm run dev
```

Terminal 2 (Frontend):
```bash
cd client
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend Health Check: `http://localhost:5001/api/health`

### 3. Run Automated Backend Tests & Frontend Build

```bash
cd server && node --test tests/phase2.test.js tests/phase3.test.js
cd ../client && npm run build
```

### 4. Testing Account Creation & Multi-User Isolation
1. Open `http://localhost:5173/signup` and register **User A** (verify email if enabled in Supabase).
2. Complete Shop Onboarding for **User A** (with sample demo data enabled).
3. Verify Dashboard, Inventory, Sales, Expenses, and Reports load User A's isolated data (`DEMO` badges shown on sample records).
4. Record a product, sale, and expense; optionally click **Clear Demo Data** to remove `is_demo` records cleanly.
5. Sign out and register **User B** in a separate session — verify User B sees only their own shop and zero records from User A.

---

## Single-Platform Vercel Deployment

DukaanDost AI deploys both the React + Vite frontend (`client/dist`) and Express API (`/api/*` via `api/index.js`) from a single GitHub repository on Vercel using root [vercel.json](vercel.json).

### 1. Vercel Project Settings
- **Framework Preset**: `Other` (handled by `vercel.json`)
- **Root Directory**: `./` (repository root)
- **Install Command**: `npm install && npm --prefix client install`
- **Build Command**: `npm --prefix client run build`
- **Output Directory**: `client/dist`
- **Node.js Version**: `20.x` (or newer)

### 2. Required Vercel Environment Variables
Add these in **Vercel Project → Settings → Environment Variables** (Production & Preview):

**Server-only variables (NOT prefixed with `VITE_`, never exposed to browser):**
- `NODE_ENV` = `production`
- `GEMINI_API_KEY` = your Google Gemini API key
- `GEMINI_MODEL` = `gemini-3.8-flash`
- `SUPABASE_URL` = `https://<your-project-ref>.supabase.co`
- `SUPABASE_ANON_KEY` = your Supabase anon/publishable key
- `CLIENT_URL` = `https://<your-production-domain>` *(optional if same-origin; helpful for custom domains)*

**Frontend build variables (public client config only):**
- `VITE_SUPABASE_URL` = `https://<your-project-ref>.supabase.co`
- `VITE_SUPABASE_ANON_KEY` = your Supabase anon/publishable key
- Leave `VITE_API_BASE_URL` unset so Vite builds same-origin `/api/*` requests.

> Never add `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, or database/SMTP passwords to `VITE_*` variables.

### 3. Supabase Auth Redirect URLs for Production
After your first Vercel deployment URL is generated (`https://<your-app>.vercel.app`):
1. Open **Supabase Dashboard → Authentication → URL Configuration**.
2. Set **Site URL** to `https://<your-app>.vercel.app`.
3. Add **Redirect URLs**:
   - `https://<your-app>.vercel.app/login`
   - `https://<your-app>.vercel.app/reset-password`
   - Optional preview wildcard: `https://*.vercel.app/**`

### 4. Serverless Notes
- `api/index.js` exports `server/src/app.js` without calling `app.listen()`.
- `vercel.json` configures `maxDuration: 30` seconds on `api/index.js` for Gemini tool calls and rewrites `/api/*` to `/api/index.js` while falling back non-API paths to `/index.html` for React Router.
- Express enables `trust proxy` (`1`) so `express-rate-limit` reads client IPs cleanly behind Vercel's edge proxy.
