import { requireSupabase } from './client';

export async function listNotifications(userId: string) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function createNotification(
  orgId: string,
  userId: string,
  title: string,
  body?: string,
  type = 'system',
  link?: string,
  module?: string,
  entityType?: string,
  entityId?: string,
) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('create_notification', {
    p_org: orgId,
    p_user: userId,
    p_title: title,
    p_body: body ?? null,
    p_type: type,
    p_link: link ?? null,
    p_module: module ?? null,
    p_entity_type: entityType ?? null,
    p_entity_id: entityId ?? null,
  });
  if (error) throw error;
  return data as string;
}

export async function markNotificationsRead(notificationId?: string, all = false) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('mark_notifications_read', {
    p_notification_id: notificationId ?? null,
    p_all: all,
  });
  if (error) throw error;
  return (data ?? 0) as number;
}
