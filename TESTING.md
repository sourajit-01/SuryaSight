# Verification notes

**Stack:** Next.js App Router, TypeScript, Tailwind CSS, Recharts, Zod, Supabase SSR/Postgres, and a stand-alone Python/FastAPI/scikit-learn workflow.

## Checked in this build
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
- TypeScript unit coverage includes the reference fixture, zero output/export credit, home-use cap, rate validation, payback, precision, CSV, estimate route, safe auth redirects, request guards, and protected endpoints with no database settings.
- Browser: loaded the homepage, opened the prefilled guest comparison, observed the 3 kW result **₹16,560**, changed import rate from ₹6 to ₹7/kWh and observed **₹18,720**, switched the chart to Bill benefit, downloaded a CSV, and confirmed the logged-out dashboard leads to Sign in without claiming a session. Guest calculation ran with the Python service stopped.
- Browser: checked homepage and populated calculator at 360, 768, and 1440 CSS-pixel frame widths; no horizontal page overflow, including the comparison charts.
- PostgreSQL: ran the migration, seed, and `supabase/tests/ownership.sql` on an embedded PostgreSQL test instance. This exercised RLS and ownership boundaries in SQL with Supabase role and identity stubs. It did not exercise the hosted auth or PostgREST infrastructure.
- `python -m unittest discover -s modeling/tests -v`: five synthetic modeling/API tests. The optional baseline vs Ridge evaluation was run on the reproducible invented dataset, never on organizer data.

## Not yet verified against a real Supabase instance
Real signup, email confirmation, sign-in and reset with delivered mail, PostgREST session refresh, and actual browser save/reopen/rename/delete/export flows need a configured project or Docker-based local Supabase. The bundled account UI explicitly reports when account infrastructure is unavailable. The code does not pretend to authenticate or simulate saved scenarios when this happens.

The printable report uses the browser’s print dialog rather than generating a PDF server-side. The site is published at https://suryasight.vercel.app/. The production calculator and payback planner were checked using illustrative inputs. Guest saves were verified through save, reopen and delete in a browser preview. Cloud accounts are not enabled on the public site.
