# Manual Steps

## F-02 Default admin credential
- Check production auth.users for the seeded admin email; if present reset or delete it.
- Revoke sessions and rotate any password used.

## F-04 Exposed schemas
- Dashboard > Settings > API > Exposed schemas must be only public (plus storage/graphql_public if needed).

## F-08 CSP
- Switch Content-Security-Policy-Report-Only to enforcing after a clean preview run.

## F-10 History (optional)
- Optional git filter-repo steps with warnings; no secret values found.

## F-11 Passwords
- Match dashboard settings to minimum 10 characters and lower+upper+digit.
- Enable leaked-password protection if the plan supports it.
- Review session timeouts.
- Plan TOTP MFA for admin and finance as follow-up.

## F-23 Operations
- Configure separate Supabase projects for local/staging/production.
- Set Vercel env vars by name only.
- Enable backups/PITR and restore drill.
- Set monitoring owner.