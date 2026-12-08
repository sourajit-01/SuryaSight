# ☀️ SuryaSight
**Find the right solar size for your home.** A rooftop solar comparison tool for Odisha households, built as a synthetic demonstration for Problem 5. Compare two system sizes, see what you would use at home or export to the grid, and check the payback under your own rates and costs.

## Run the no-login app locally
Requirements: Node.js 22+ and npm. No Supabase key, Python service, or account is needed for the guest path.

```sh
npm ci
npm run dev
```

Open the local URL shown in your terminal (normally http://localhost:3000). Choose **Try sample household**. For the 300 kWh/month example with 60% assumed home use and ₹6/₹2.50 import/export rates, the 3 kW option produces 3,600 kWh/year and ₹16,560 in estimated annual bill benefit before maintenance. Test the two rates, open the monthly table, download CSV, or choose **Print / Save as PDF** and select Save as PDF in your browser.

## Optional: enable accounts and cloud saves in your own deployment
1. Install the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) and run Docker. From this repository, run `supabase start` then `supabase db reset` for the first setup. Reset applies the migration and synthetic tariff seed to your **local development database**. It wipes local development data: do not run it against a database you want to keep.
2. Copy `.env.example` to `.env.local`. Use the API URL and publishable (or legacy anon) key shown by `supabase status`. Set `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY` with the corresponding server-only key. Never add a server credential to browser code, commit it, or send it in chat. Restart Next after changing the file.
3. Use `http://localhost:3000` consistently as the app origin. Local email confirmation is enabled in `supabase/config.toml`. Create a test account, open the captured inbox at http://localhost:54324, and follow the link in the same browser. Supabase captures local signup and recovery mail in [Mailpit](https://supabase.com/docs/guides/auth/testing-auth-flows). Keep the default `{{ .ConfirmationURL }}` link for signup and recovery. With the PKCE session, the browser that started signup/reset should open the resulting link.
4. For a hosted test project, set Authentication → URL Configuration **Site URL** to the exact app origin. Allow its `/auth/callback` route; when needed, allow that route with its query variants (for local development, `http://localhost:3000/auth/callback**`). Use narrow, host-specific redirect entries; do not allow arbitrary hosts. The signup flow uses `next`; reset uses `intent=recovery`. See [Supabase redirect configuration](https://supabase.com/docs/guides/auth/redirect-urls). Apply the migrations with `supabase link --project-ref YOUR_PROJECT_REF` and `supabase db push`; apply the illustrative seed only if wanted.
5. Grant tariff administration only to an authorized test account. Find its actual Auth UUID, then run this from the project’s SQL editor as a database owner: `insert into public.admin_memberships (user_id) values ('YOUR_AUTH_USER_UUID');`. Normal accounts cannot add themselves to this table.

## Architecture
- **Next.js App Router + TypeScript**: public landing page, calculator, methodology, real email/password auth, saved comparisons, settings, and restricted tariff admin.
- **Tailwind CSS + scoped CSS**: mobile calculator steps, accessible focus and labels, table alternatives, print styling, and English/Odia key labels. Recharts draws energy and bill-benefit breakdowns; numeric tables and CSV serve the same calculation.
- **Zod + Route Handlers**: the estimate endpoint validates request values and applies the versioned synthetic model. Creating or recalculating a scenario reruns the estimator on the server. Opening a saved comparison returns the original result.
- **Supabase Auth + PostgreSQL**: RLS isolates user-owned records. Narrow database functions version scenario changes transactionally, and service credentials stay server-side. Admin membership is verified separately, and admin UI handles only tariff presets.
- **Python**: the optional local FastAPI and scikit-learn evaluation workflow is documented in [modeling/README.md](../modeling/README.md). The site neither calls this service nor needs it running.

| Route | Purpose |
| --- | --- |
| `POST /api/estimate` | Guest, server-validated calculation |
| `GET/POST /api/scenarios` | List owned scenarios or calculate and save a new one |
| `GET/PATCH/DELETE /api/scenarios/:id` | Open, update, duplicate, or delete an owned scenario |
| `GET /api/scenarios/:id/export` | Download an authorized scenario as CSV |
| `GET/PATCH /api/profile` | Read or update the signed-in user’s profile |
| `GET /api/tariff-presets` | Published presets; administrator changes require authorization |

## Checks and real-auth acceptance
```sh
npm run lint
npm run typecheck
npm test
npm run build
python -m unittest discover -s modeling/tests -v
```

With local Supabase running and the migrations applied, validate database isolation with:

```sh
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -v ON_ERROR_STOP=1 -f supabase/tests/ownership.sql
```

For a complete connected run, use two test accounts and the captured mail inbox: sign up and verify, sign in, save a guest calculation, refresh, rename and reopen the original result, export it, sign out, then repeat with password recovery. Verify an anonymous session cannot open the dashboard or call protected APIs. From the second account, confirm that the first account’s known scenario URL, edit, export, and deletion are denied. Confirm a normal user cannot publish a tariff. Do not use actual household data for testing.

## Vercel deployment
Import the approved source into a Next.js project on Vercel, or use the [Vercel CLI](https://vercel.com/docs/projects/deploy-from-cli). Leave the framework preset as Next.js and use the project root containing `package.json`. The synthetic guest demo does not need environment variables. Configure Supabase project credentials for each environment where accounts must work, then redeploy and add the exact production origin/callback to Supabase Auth. Verify the production URL and all enabled flows before claiming a live deployment or working accounts.

## Data boundary
Every bundled rate, cost and monthly yield is illustrative. All districts share the same synthetic yield profile. The result excludes fixed charges, actual tariff slabs, financing, subsidy eligibility, billing settlement and local roof conditions. Do not upload electricity bills or commit organizer datasets, restricted outputs, credentials, or trained model artifacts.

## Browser-local planning tools
The homepage quick estimate hands your inputs to the full calculator in the current browser session. The calculator includes a 25-year straight-line cash-flow view and budget-fit comparisons. Use Saved plans to reopen, rename, or export a device copy without a login. These saves are not synced. Download a CSV if you want a portable copy.
