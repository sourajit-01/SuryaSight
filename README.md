<div align="center">
  <img src="public/suryasight.svg" width="88" height="88" alt="SuryaSight logo" />
  <h1>SuryaSight</h1>
  <p><strong>Before you buy solar, run the numbers.</strong></p>
  <p>A rooftop solar comparison tool for Odisha households.</p>
  <a href="https://suryasight.vercel.app/"><img src="https://img.shields.io/badge/Launch_SuryaSight-FFB703?style=for-the-badge&logo=vercel&logoColor=14213D" alt="Launch SuryaSight"></a>
  <br><br>
  <img src="https://img.shields.io/badge/Next.js-14213D?style=flat-square&logo=nextdotjs" alt="Next.js">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Tailwind_CSS-087F72?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS">
  <img src="https://img.shields.io/badge/License-MIT-7a4a0a?style=flat-square" alt="MIT license">
</div>

## ☀️ What it does

A larger rooftop system can generate more electricity, but more generation doesn’t necessarily mean better value. SuryaSight shows how much power you might use at home, how much you might send to the grid, and how those two figures affect savings and payback.

Start with your monthly electricity usage and import rate. Open the full calculator to compare two system sizes, change costs and export credits, or enter all 12 months of consumption. **No login or electricity bill upload is required.**

## 🧰 Features

| Feature | What you can do |
| --- | --- |
| ⚡ **Quick estimate** | Change your monthly usage and grid rate on the homepage, then carry those inputs into the full calculator. |
| 📊 **Side-by-side comparison** | Compare generation, home use, grid imports and exports, bill benefit, maintenance, and simple payback. |
| 📆 **Monthly charts** | Switch between energy and bill benefit. Open the numeric table to see each month’s figures. |
| 💰 **25-year payback planner** | See how both systems’ cumulative cash flow changes over time and test 10% or 20% installation cost increases against your budget. |
| 💾 **Saved plans** | Save, reopen, search, rename, and delete comparisons in the current browser. Device saves don’t sync across browsers. |
| 📤 **Reports** | Download a CSV or use the print view to save a PDF. |
| 🌐 **English and Odia** | Switch the navigation and key calculator controls between English and Odia. |

## 🧪 Worked example

For a home using **300 kWh/month**, a **3 kW** system in SuryaSight’s illustrative model produces **3,600 kWh/year**. If the home uses **60%** of that generation directly, it avoids buying **2,160 kWh** from the grid and exports **1,440 kWh**.

| Component | Assumption | Annual bill benefit |
| --- | ---: | ---: |
| Electricity used at home | 2,160 kWh × ₹6 | ₹12,960 |
| Electricity exported | 1,440 kWh × ₹2.50 | ₹3,600 |
| **Total before maintenance** | | **₹16,560** |

These are **illustrative inputs**, not official Odisha tariffs, an installer quote, or guaranteed savings. Production uses the same synthetic yield profile for every district. Fixed charges, slab rates, billing settlement, subsidies, financing, and roof conditions are outside this model. The 25-year view assumes unchanged rates, generation, and maintenance.

## 🛠️ Tech stack

- **Application:** Next.js App Router, React, TypeScript
- **UI:** Tailwind CSS, CSS Modules, Lucide icons, Recharts
- **Calculation:** Node.js route handlers, Zod validation, versioned flat-rate model
- **Guest storage:** Browser-local storage for saved plans; estimates are not saved to a database
- **Hosting:** Vercel
- **Optional:** Supabase Auth and PostgreSQL for cloud accounts in a separately configured deployment; FastAPI and scikit-learn for local synthetic-model experiments. Neither is required by the public site.

## 🚀 Run locally

You’ll need **Node.js 22+** and npm.

```bash
git clone https://github.com/sourajit-01/SuryaSight.git
cd SuryaSight
npm ci
npm run dev
```

Open the URL in your terminal (normally `http://localhost:3000`). The no-login calculator and device saves work without environment variables or a Python server.

For Supabase configuration, migrations, test email, and deployment steps, see [Setup and deployment](docs/SETUP.md). For the optional Python service, see [Modeling workflow](modeling/README.md).

## 📁 Project layout

| Path | Purpose |
| --- | --- |
| `app/` | Homepage, calculator, saved plans, methodology, and route handlers |
| `lib/solar.ts` | Input validation, solar estimate, and sensitivity calculations |
| `lib/planner-insights.ts` | Payback projections, budget checks, and device saves |
| `supabase/` | Optional database migrations, seed, and ownership checks |
| `modeling/` | Independent Python workflow with reproducible synthetic data |
| `tests/` | Calculator, exports, persistence helpers, and request guards |

## ✅ Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

The production calculator, updated grid rate, and payback planner were checked on the live site. Device save and reopen were verified in a browser preview. Optional cloud signup, password reset, and synced storage require a configured Supabase instance. See [verification notes](TESTING.md) for details.

## 📄 License

Source code is released under the [MIT License](LICENSE). No organizer data, real household data, credentials, or trained models are included.
