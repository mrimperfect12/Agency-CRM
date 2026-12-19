import { adminClient, requireUser } from '../_shared/auth.ts';
import { error, json } from '../_shared/responses.ts';
import { handlePreflight } from '../_shared/cors.ts';
import { getEnv } from '../_shared/env.ts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_ROLES = ['admin', 'manager', 'sales', 'developer', 'designer', 'marketing', 'accountant'];

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value);
}

function logError(context: string, err: unknown) {
  console.error(context, err instanceof Error ? err.message : String(err));
}

Deno.serve(async (req) => {
  try {
    getEnv('ALLOWED_ORIGIN');
    getEnv('SITE_URL');
  } catch {
    return error('NOT_CONFIGURED', 'Service not configured', 500);
  }
  const preflight = handlePreflight(req);
  if (preflight) return preflight;

  if (req.method !== 'POST') return error('METHOD_NOT_ALLOWED', 'POST only', 405);

  const authHeader = req.headers.get('Authorization');
  const { client, user } = await requireUser(authHeader);
  if (!user) return error('UNAUTHENTICATED', 'Sign in required', 401);

  let body: Record<string, unknown>;
  try { body = (await req.json()) as Record<string, unknown>; } catch { return error('INVALID_JSON', 'Invalid JSON body', 400); }

  const orgId = body?.organization_id;
  const role = body?.role;
  const rawEmail = body?.email;
  const fullName = body?.full_name;
  const isClient = body?.is_client;
  const clientId = body?.client_id;

  // Validation
  if (!isUuid(orgId)) return error('INVALID_ORGANIZATION', 'Invalid organization_id', 400);
  if (typeof isClient !== 'boolean') return error('INVALID_CLIENT_FLAG', 'is_client must be a boolean', 400);
  if (typeof rawEmail !== 'string') return error('INVALID_EMAIL', 'Invalid email', 400);
  const email = rawEmail.trim().toLowerCase();
  if (email.length === 0 || email.length > 254 || !EMAIL_RE.test(email)) return error('INVALID_EMAIL', 'Invalid email', 400);

  let safeFullName = '';
  if (fullName !== undefined && fullName !== null) {
    if (typeof fullName !== 'string') return error('INVALID_NAME', 'Invalid full_name', 400);
    safeFullName = fullName.trim();
    if (safeFullName.length > 120) return error('INVALID_NAME', 'full_name is too long', 400);
  }

  if (isClient) {
    if (!isUuid(clientId)) return error('INVALID_CLIENT', 'Invalid client_id', 400);
  } else {
    if (typeof role !== 'string' || !ALLOWED_ROLES.includes(role)) return error('INVALID_ROLE', 'Invalid role', 400);
    if (role === 'admin' || role === 'manager') {
      // permission checked below against caller
    }
  }

  // Permission check via caller JWT + RLS
  const { data: permRows } = await client
    .from('organization_members')
    .select('id, role, status')
    .eq('organization_id', orgId)
    .eq('user_id', user.id)
    .eq('status', 'active')
    .limit(1);
  const member = permRows?.[0];
  if (!member) return error('NOT_A_MEMBER', 'You are not an active member of this organization', 403);
  if (member.role !== 'admin' && member.role !== 'manager') {
    return error('PERMISSION_DENIED', 'Only admins and managers can invite users', 403);
  }
  if ((role === 'admin' || role === 'manager') && member.role !== 'admin') {
    return error('PERMISSION_DENIED', 'Only admins can invite admins or managers', 403);
  }

  const admin = adminClient();

  // Client invite: validate client belongs to org
  if (isClient) {
    const { data: clientRow } = await admin
      .from('clients')
      .select('id')
      .eq('id', clientId)
      .eq('organization_id', orgId)
      .limit(1);
    if (!clientRow || clientRow.length === 0) return error('NOT_FOUND', 'Client not found', 404);
  }

  // Reject emails already active in this organization
  const { data: existingProfile } = await admin.from('profiles').select('id').eq('email', email).limit(1);
  const existingUserId = existingProfile?.[0]?.id;
  if (existingUserId) {
    const { data: existingMember } = await admin
      .from('organization_members')
      .select('id, status')
      .eq('organization_id', orgId)
      .eq('user_id', existingUserId)
      .eq('status', 'active')
      .limit(1);
    const { data: existingClientUser } = await admin
      .from('client_users')
      .select('id, status')
      .eq('organization_id', orgId)
      .eq('user_id', existingUserId)
      .eq('status', 'active')
      .limit(1);
    if ((existingMember && existingMember.length > 0) || (existingClientUser && existingClientUser.length > 0)) {
      return error('EMAIL_ALREADY_ACTIVE', 'This email is already a member of the organization', 409);
    }
  }

  // Rate limit: 20 invites per hour per caller
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count: memberInviteCount } = await admin
    .from('organization_members')
    .select('id', { count: 'exact', head: true })
    .eq('invited_by', member.id)
    .gte('invited_at', oneHourAgo);
  const { count: clientInviteCount } = await admin
    .from('client_users')
    .select('id', { count: 'exact', head: true })
    .eq('invited_by', member.id)
    .gte('invited_at', oneHourAgo);
  if ((memberInviteCount ?? 0) + (clientInviteCount ?? 0) >= 20) {
    return error('RATE_LIMITED', 'Too many invites, try again later', 429);
  }

  // Invite via Supabase Auth (single call)
  const siteUrl = getEnv('SITE_URL');
  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { full_name: safeFullName },
    redirectTo: `${siteUrl}/accept-invite`,
  });
  if (!inviteError && invited?.user) {
    await admin.auth.admin.updateUserById(invited.user.id, {
      app_metadata: { is_portal_user: isClient },
    });
  }
  if (inviteError || !invited?.user) {
    logError('invite-user invite failed', inviteError);
    return error('INVITE_FAILED', 'Could not send invite', 400);
  }
  const newUserId = invited.user.id;

  // Insert membership / client link; rollback auth user on failure
  try {
    if (isClient) {
      const { error: linkError } = await admin
        .from('client_users')
        .insert({ organization_id: orgId, client_id: clientId, user_id: newUserId, status: 'invited', invited_by: member.id, invited_at: new Date().toISOString() });
      if (linkError) throw linkError;
    } else {
      const { error: memberError } = await admin
        .from('organization_members')
        .insert({ organization_id: orgId, user_id: newUserId, role, status: 'invited', invited_by: member.id, invited_at: new Date().toISOString() });
      if (memberError) throw memberError;
    }
    await admin.from('profiles').update({ is_portal_user: isClient }).eq('id', newUserId);
  } catch (e) {
    logError('invite-user link failed', e);
    await admin.auth.admin.deleteUser(newUserId).catch(() => {});
    return error('LINK_FAILED', 'Could not link invited user', 400);
  }

  return json({ user_id: newUserId, invite_sent: true }, 201);
});