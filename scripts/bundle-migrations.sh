#!/usr/bin/env bash
set -euo pipefail
out="${1:-supabase/migrations_bundle.sql}"
cat supabase/migrations/*.sql > "$out"
echo "Wrote $out"