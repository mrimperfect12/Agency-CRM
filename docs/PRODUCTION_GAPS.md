# Production Gaps

Service exports that still use `respond()` from `src/services/http.ts` (stub/empty data). These need real Supabase-backed implementations or feature flags before production.

## clients.service.ts
- `list` (real, Supabase) but `feedback` list uses respond([]) (stub).

## dashboard.service.ts
- KPI aggregation uses respond(...) with zeros (stub). Dashboard should show "Not available yet" until real KPIs are implemented.

## sales.service.ts
- Several list helpers still use respond([]) (stubs): follow-ups, meetings, pipeline, proposals.

## finance.service.ts
- `transactions`, `expenses` and report helpers use respond([]) (stubs).

## operations.service.ts
- `documents`, `employees`, `events` use respond([]) (stubs).

## commercial.service.ts
- `adSeries`, `content`, and marketing helpers use respond([]) (stubs).

## portal.service.ts
- Returns empty defaults via respond(...).

## system.service.ts
- `search` uses respond([]) (stub).

Document uploads are not yet wired; the Documents page keeps upload disabled.