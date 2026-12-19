# Testing Strategy

> Phase 1 planning document. Status: **Draft — waiting for approval**.
> Last updated: 2026-12-19.

## 1. Goal

Prove that every phase works before it ends. Find critical and high bugs early. Keep a written record in `TEST_REPORT.md`.

## 2. Test levels

| Level | Tool | Scope | When |
| --- | --- | --- | --- |
| Static | TypeScript, ESLint, `vite build` | Types, lint, bundle | Every change (CI) |
| Unit | Vitest + React Testing Library | Pure helpers, formatting, Zod schemas, hooks, small components | Per feature |
| Database | pgTAP (Supabase test) | RLS allow/deny, RPC rules, triggers, constraints | Per migration |
| Integration | Vitest against local Supabase | API functions, query hooks with real DB | Per module |
| End-to-end | Playwright (Chromium; mobile viewport run for key flows) | Full user flows in the browser | Per phase, key flows |
| Manual | Checklist in section 5 | Responsive view, console, visual, edge cases | Per phase |

Rules:
- Every phase adds tests for its new features.
- Bug fixes add a test that fails before the fix, when practical.
- No phase closes with an open Critical or High bug.
- Tests run on a local Supabase with seeded test data, never on production.

## 3. Test data and accounts

Seed (local only):

| Account | Role | Use |
| --- | --- | --- |
| `admin@test.local` | Admin | Full access tests |
| `manager@test.local` | Manager | Manager flow |
| `sales@test.local` | Sales | Lead and conversion tests |
| `dev@test.local` | Developer | Task and project member tests |
| `accountant@test.local` | Accountant | Finance tests |
| `client-a@test.local` | Portal user of Client A | Portal isolation |
| `client-b@test.local` | Portal user of Client B | Portal isolation (must see nothing of A) |

Two organizations in seed (`Org One`, `Org Two`) for cross-org tests. All test emails use `.local` and never receive real mail.

## 4. Per-phase test checklist

Run these for every phase that adds UI or data:

### 4.1 Feature checks
- [ ] Create, read, update, archive (or void) works for each new entity.
- [ ] Required fields, formats, and limits are validated (form and DB).
- [ ] Business rules hold (for example: no second conversion, invoice totals, status flow).
- [ ] Audit row and notification created where specified.
- [ ] Search, filter, sort, and pagination work on new lists.

### 4.2 Navigation and integration
- [ ] Menu link opens the page; breadcrumb and back work.
- [ ] Deep link and page refresh work (SPA rewrite on Vercel).
- [ ] Cross-module links work (lead → converted client, client → project → invoice, and so on).
- [ ] Data change in one place shows in the other place after save.
- [ ] Guarded route redirects to `/login` or shows 403 for the wrong role.

### 4.3 Access control
- [ ] Each role opens only pages allowed by the permission matrix.
- [ ] Action buttons hidden or disabled without permission.
- [ ] Direct API call from a disallowed role fails (RLS or RPC error), tested in SQL or test.
- [ ] Portal user of Client A cannot read or change Client B data by id.
- [ ] Portal user cannot read internal fields (`budget`, `internal_notes`, internal notes, internal documents).
- [ ] Org Two user cannot read Org One rows.

### 4.4 Responsive behavior
- [ ] 375 px width (phone): one column, no horizontal page scroll, menu opens, forms usable.
- [ ] 768 px width (tablet): layout does not break, tables scroll or become cards.
- [ ] 1280 px and wider: full layout, sidebar visible.
- [ ] Dialog, drawer, and dropdown fit the viewport.

### 4.5 Console and build
- [ ] Browser console has no errors and no unexpected warnings on page load and main actions.
- [ ] Network tab has no failed requests except expected 4xx from negative tests.
- [ ] `npm run lint`, `npm run typecheck`, `npm run build` pass.
- [ ] No missing key warnings in lists.
- [ ] No unused or exposed secrets in the bundle.

### 4.6 Error handling
- [ ] Form with bad input shows clear field messages.
- [ ] Server error shows a toast or error state, not a blank page.
- [ ] Unknown route shows the 404 page.
- [ ] Session expiry sends the user back to login without data loss (draft kept where reasonable).
- [ ] Offline or slow network shows loading and retry.

### 4.7 Database
- [ ] Migrations apply clean on an empty DB and on the previous phase DB.
- [ ] Constraints and triggers behave as documented.
- [ ] Generated types are updated and the app compiles against them.
- [ ] pgTAP RLS tests pass.

## 5. Manual review checklist (per phase)

| Area | Check |
| --- | --- |
| Visual | Glass surfaces readable in light and dark; contrast on text and buttons; solid fallback with reduced transparency. |
| Motion | Animations short; `prefers-reduced-motion` stops them. |
| Keyboard | Can reach and operate menus, dialogs, forms, and kanban move menu. |
| Keyboard focus | Visible focus ring on every control. |
| Dates and money | Correct timezone and currency format; tabular numbers align. |
| Empty states | Every list has a helpful empty state. |
| Long text | Long names and notes truncate or wrap without layout break. |

## 6. Bug severity

| Severity | Definition | Action |
| --- | --- | --- |
| Critical | Data loss, data leak across org or client, broken login, app crash, money calculation error | Fix before phase ends. Block next phase. |
| High | Main feature of the phase does not work, wrong permission result, audit or ledger missing | Fix before phase ends. |
| Medium | Workaround exists, UI defect on one screen size, confusing message | Fix in phase if time allows; else log and schedule. |
| Low | Cosmetic, wording, minor alignment | Log as known issue. |

## 7. Test report format

`TEST_REPORT.md` gets one section per phase. Each test row:

| Field | Content |
| --- | --- |
| ID | For example `P2-AUTH-03` |
| Test name | Short action |
| Expected result | What should happen |
| Actual result | What did happen |
| Status | Pass / Fail / Blocked / Not run |
| Bug details | Steps, severity, error text (if fail) |
| Fix applied | Change made and retest result |

Each phase section ends with:
- Summary counts (pass, fail, blocked, not run).
- Open bugs by severity.
- Known issues (accepted, not fixed).
- Evidence notes (commands run, build output, screenshots list if any).

## 8. Definition of done for a phase

1. All planned phase features are built.
2. Phase checklist from section 4 is run and recorded.
3. Unit, DB, and key E2E tests for the phase pass.
4. `lint`, `typecheck`, and `build` pass.
5. No open Critical or High bugs.
6. Docs updated (`DATABASE_SCHEMA.md`, `SECURITY.md`, `TEST_REPORT.md`, `DEVELOPMENT_ROADMAP.md` phase status).
7. User informed with a short summary of results and known issues.

## 9. Command plan (available from Phase 2)

| Command | Does |
| --- | --- |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | Vitest unit and integration |
| `npm run test:e2e` | Playwright |
| `npm run db:test` | pgTAP via Supabase CLI |
| `npm run build` | Production build |

## 10. Phase 1 note

Phase 1 has no app code, no database, and no build. Tests in `TEST_REPORT.md` for Phase 1 cover the deliverables: docs present, required content present, plan consistency, and repository state. No runtime test is possible in this phase.

## Seed data
Run `supabase/seed.sql` only with `app.allow_seed=on`. Use `supabase/seed_admin.sql` with `-v admin_email=...`.
