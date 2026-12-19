import { adminClient, requireUser } from '../_shared/auth.ts';
import { error, json } from '../_shared/responses.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return error('METHOD_NOT_ALLOWED', 'POST only', 405);

  const authHeader = req.headers.get('Authorization');
  const { client, user } = await requireUser(authHeader);
  if (!user) return error('UNAUTHENTICATED', 'Sign in required', 401);

  let body: Record<string, unknown>;
  try { body = (await req.json()) as Record<string, unknown>; } catch { return error('INVALID_JSON', 'Invalid JSON body', 400); }

  const orgId = body?.organization_id as string | undefined;
  const role = body?.role as string | undefined;
  const email = body?.email as string | undefined;
  const fullName = body?.full_name as string | undefined;
  const isClient = Boolean(body?.is_client);
  const clientId = body?.client_id as string | undefined;

  if (!orgId || !email || !role) return error('MISSING_FIELDS', 'organization_id, role and email are required', 400);

  // Ask the DB directly via the caller's JWT + RLS.
  const { data: permRows } = await client
    .from('organization_members')
    .select('id, role, status')
    .eq('organization_id', orgId)
    .eq('user_id', user.id)
    .eq('status', 'active')
    .limit(1);
  const member = permRows?.[0];
  if (!member) return error('NOT_A_MEMBER', 'You are not an active member of this organization', 403);
  if (member.role !== 'admin' && !(member.role === 'manager')) {
    return error('PERMISSION_DENIED', 'Only admins and managers can invite users', 403);
  }

  const admin = adminClient();

  // Create the auth user (invite-only; no public signup).
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { full_name: fullName ?? '', is_portal_user: isClient },
  });
  if (createError || !created.user) {
    return error('USER_CREATE_FAILED', createError?.message ?? 'Could not create user', 400);
  }
  const newUserId = created.user.id;

  if (isClient) {
    if (!clientId) return error('MISSING_CLIENT', 'client_id is required for client invites', 400);
    const { error: linkError } = await admin
      .from('client_users')
      .insert({ organization_id: orgId, client_id: clientId, user_id: newUserId, status: 'invited' });
    if (linkError) return error('LINK_FAILED', linkError.message, 400);
  } else {
    const { error: memberError } = await admin
      .from('organization_members')
      .insert({ organization_id: orgId, user_id: newUserId, role, status: 'invited', invited_by: member.id, invited_at: new Date().toISOString() });
    if (memberError) return error('MEMBER_CREATE_FAILED', memberError.message, 400);
  }

  // Send the invite email via Supabase Auth (magic link / recovery).
  const { error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${Deno.env.get('SITE_URL') ?? 'http://localhost:5173'}/accept-invite`,
  });
  if (inviteError) {
    // Non-fatal: the user exists; the invite link can be re-sent.
    return json({ user_id: newUserId, invite_sent: false, warning: inviteError.message }, 201);
  }

  return json({ user_id: newUserId, invite_sent: true }, 201);
});
