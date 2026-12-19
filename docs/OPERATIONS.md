# Operations

## Environments
- Local, staging, and production use separate Supabase projects.
- Vercel preview uses staging credentials only.

## Vercel environment variables (by name only)
- VITE_SUPABASE_URL
- VITE_SUPABASE_PUBLISHABLE_KEY
- VITE_ENABLE_PREVIEW=false in production

## Supabase
- Site URL and redirect URLs are set per environment with no wildcards and no localhost in production.
- Local-only values may be noted in config.toml.

## Backups
- Enable daily backups or PITR.
- Keep documented retention.
- Run a quarterly restore drill.

## Migrations
- Apply with `supabase db push` from CI on main after review.
- Destructive migrations require a rollback note.

## Monitoring
- Name an owner for alerts and uptime.

## Key rotation
- Rotate keys and revoke sessions using the runbook.