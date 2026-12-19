-- ============================================================
-- Agency OS · Phase 3 · 0002 permissions catalog + role defaults
-- Source of truth: SECURITY.md section 4.
-- ============================================================

insert into public.permissions (key, module, action, label, sort_order) values
  ('dashboard.view', 'overview', 'view', 'View dashboard', 10),
  ('analytics.view', 'overview', 'view', 'View business analytics', 20),
  ('leads.view', 'leads', 'view', 'View leads', 30),
  ('leads.create', 'leads', 'create', 'Create leads', 31),
  ('leads.edit', 'leads', 'edit', 'Edit leads', 32),
  ('leads.delete', 'leads', 'delete', 'Archive leads', 33),
  ('leads.convert', 'leads', 'convert', 'Convert leads to clients', 34),
  ('followups.view', 'followups', 'view', 'View follow-ups', 40),
  ('followups.manage', 'followups', 'manage', 'Manage follow-ups', 41),
  ('meetings.view', 'meetings', 'view', 'View meetings', 50),
  ('meetings.manage', 'meetings', 'manage', 'Manage meetings', 51),
  ('pipeline.view', 'pipeline', 'view', 'View sales pipeline', 60),
  ('pipeline.manage', 'pipeline', 'manage', 'Manage sales pipeline', 61),
  ('pipeline.stages.manage', 'pipeline', 'manage', 'Manage pipeline stages', 62),
  ('proposals.view', 'proposals', 'view', 'View proposals', 70),
  ('proposals.manage', 'proposals', 'manage', 'Manage proposals', 71),
  ('clients.view', 'clients', 'view', 'View clients', 80),
  ('clients.create', 'clients', 'create', 'Create clients', 81),
  ('clients.edit', 'clients', 'edit', 'Edit clients', 82),
  ('clients.delete', 'clients', 'delete', 'Archive clients', 83),
  ('feedback.view', 'feedback', 'view', 'View client feedback', 90),
  ('feedback.manage', 'feedback', 'manage', 'Manage client feedback', 91),
  ('agreements.view', 'agreements', 'view', 'View agreements', 100),
  ('agreements.manage', 'agreements', 'manage', 'Manage agreements', 101),
  ('messages.view', 'messages', 'view', 'View client messages', 110),
  ('messages.manage', 'messages', 'manage', 'Manage client messages', 111),
  ('projects.view', 'projects', 'view', 'View projects', 120),
  ('projects.manage', 'projects', 'manage', 'Manage projects', 121),
  ('projects.delete', 'projects', 'delete', 'Archive projects', 122),
  ('tasks.view', 'tasks', 'view', 'View tasks', 130),
  ('tasks.manage', 'tasks', 'manage', 'Manage tasks', 131),
  ('calendar.view', 'calendar', 'view', 'View calendar', 140),
  ('calendar.manage', 'calendar', 'manage', 'Manage calendar', 141),
  ('documents.view', 'documents', 'view', 'View documents', 150),
  ('documents.manage', 'documents', 'manage', 'Manage documents', 151),
  ('documents.delete', 'documents', 'delete', 'Archive documents', 152),
  ('deliverables.manage', 'deliverables', 'manage', 'Manage deliverables', 160),
  ('approvals.manage', 'approvals', 'manage', 'Manage approvals', 161),
  ('services.view', 'services', 'view', 'View services', 170),
  ('services.manage', 'services', 'manage', 'Manage services and packages', 171),
  ('subscriptions.view', 'subscriptions', 'view', 'View subscriptions', 172),
  ('subscriptions.manage', 'subscriptions', 'manage', 'Manage subscriptions', 173),
  ('seo.view', 'marketing', 'view', 'View SEO', 180),
  ('seo.manage', 'marketing', 'manage', 'Manage SEO', 181),
  ('social.view', 'marketing', 'view', 'View social media', 182),
  ('social.manage', 'marketing', 'manage', 'Manage social media', 183),
  ('ads.view', 'marketing', 'view', 'View advertising', 184),
  ('ads.manage', 'marketing', 'manage', 'Manage advertising', 185),
  ('content.view', 'marketing', 'view', 'View content calendar', 186),
  ('content.manage', 'marketing', 'manage', 'Manage content calendar', 187),
  ('performance.view', 'marketing', 'view', 'View campaign performance', 188),
  ('finance.view', 'finance', 'view', 'View finance', 190),
  ('invoices.view', 'finance', 'view', 'View invoices', 191),
  ('invoices.manage', 'finance', 'manage', 'Manage invoices', 192),
  ('payments.view', 'finance', 'view', 'View payments', 193),
  ('payments.manage', 'finance', 'manage', 'Record payments', 194),
  ('expenses.view', 'finance', 'view', 'View expenses', 195),
  ('expenses.create', 'finance', 'create', 'Create expenses', 196),
  ('expenses.approve', 'finance', 'approve', 'Approve expenses', 197),
  ('transactions.view', 'finance', 'view', 'View transactions', 198),
  ('finance.reports.view', 'finance', 'view', 'View finance reports', 199),
  ('finance.settings.manage', 'finance', 'manage', 'Manage finance settings', 200),
  ('team.view', 'team', 'view', 'View team', 210),
  ('team.workload.view', 'team', 'view', 'View team workload', 211),
  ('team.performance.view', 'team', 'view', 'View team performance', 212),
  ('team.manage', 'team', 'manage', 'Manage team', 213),
  ('team.roles.manage', 'team', 'manage', 'Manage roles and permissions', 214),
  ('system.activity.view', 'system', 'view', 'View audit logs', 220),
  ('system.settings.manage', 'system', 'manage', 'Manage organization settings', 221),
  ('system.permissions.manage', 'system', 'manage', 'Manage permission defaults', 222),
  ('system.integrations.manage', 'system', 'manage', 'Manage integrations', 223),
  ('targets.manage', 'system', 'manage', 'Manage revenue targets', 224)
on conflict (key) do update
set module = excluded.module,
    action = excluded.action,
    label = excluded.label,
    sort_order = excluded.sort_order;

-- Admin: every permission.
insert into public.role_permissions (role, permission_key)
select 'admin', key from public.permissions
on conflict do nothing;

-- Manager
insert into public.role_permissions (role, permission_key)
select 'manager', key from public.permissions where key in (
  'dashboard.view','analytics.view',
  'leads.view','leads.create','leads.edit','leads.delete','leads.convert',
  'followups.view','followups.manage','meetings.view','meetings.manage',
  'pipeline.view','pipeline.manage','pipeline.stages.manage',
  'proposals.view','proposals.manage',
  'clients.view','clients.create','clients.edit','clients.delete',
  'feedback.view','feedback.manage','agreements.view','agreements.manage',
  'messages.view','messages.manage',
  'projects.view','projects.manage','projects.delete',
  'tasks.view','tasks.manage','calendar.view','calendar.manage',
  'documents.view','documents.manage','documents.delete',
  'deliverables.manage','approvals.manage',
  'services.view','services.manage','subscriptions.view','subscriptions.manage',
  'seo.view','seo.manage','social.view','social.manage','ads.view','ads.manage',
  'content.view','content.manage','performance.view',
  'finance.view','invoices.view','payments.view','expenses.view','expenses.create',
  'expenses.approve','finance.reports.view',
  'team.view','team.workload.view','team.performance.view','team.manage',
  'system.activity.view','targets.manage'
) on conflict do nothing;

-- Sales
insert into public.role_permissions (role, permission_key)
select 'sales', key from public.permissions where key in (
  'dashboard.view',
  'leads.view','leads.create','leads.edit','leads.convert',
  'followups.view','followups.manage','meetings.view','meetings.manage',
  'pipeline.view','pipeline.manage','proposals.view','proposals.manage',
  'clients.view','clients.create','clients.edit',
  'feedback.view','agreements.view','agreements.manage',
  'messages.view','messages.manage',
  'projects.view','tasks.view','calendar.view','calendar.manage',
  'documents.view','documents.manage',
  'services.view','subscriptions.view','subscriptions.manage',
  'expenses.create'
) on conflict do nothing;

-- Developer
insert into public.role_permissions (role, permission_key)
select 'developer', key from public.permissions where key in (
  'dashboard.view','meetings.view','clients.view','messages.view',
  'projects.view','tasks.view','tasks.manage','calendar.view',
  'documents.view','documents.manage','deliverables.manage','approvals.manage',
  'services.view','expenses.create'
) on conflict do nothing;

-- Designer
insert into public.role_permissions (role, permission_key)
select 'designer', key from public.permissions where key in (
  'dashboard.view','meetings.view','clients.view','messages.view',
  'projects.view','tasks.view','tasks.manage','calendar.view',
  'documents.view','documents.manage','deliverables.manage','approvals.manage',
  'services.view','social.view','social.manage','content.view','content.manage',
  'expenses.create'
) on conflict do nothing;

-- Marketing
insert into public.role_permissions (role, permission_key)
select 'marketing', key from public.permissions where key in (
  'dashboard.view','meetings.view','clients.view','feedback.view','messages.view',
  'projects.view','tasks.view','tasks.manage','calendar.view','calendar.manage',
  'documents.view','documents.manage','deliverables.manage','approvals.manage',
  'services.view','seo.view','seo.manage','social.view','social.manage',
  'ads.view','ads.manage','content.view','content.manage','performance.view',
  'expenses.create'
) on conflict do nothing;

-- Accountant
insert into public.role_permissions (role, permission_key)
select 'accountant', key from public.permissions where key in (
  'dashboard.view','analytics.view','proposals.view','clients.view',
  'agreements.view','calendar.view','documents.view','documents.manage',
  'services.view','subscriptions.view','ads.view','performance.view',
  'finance.view','invoices.view','invoices.manage','payments.view','payments.manage',
  'expenses.view','expenses.create','expenses.approve','transactions.view',
  'finance.reports.view','finance.settings.manage'
) on conflict do nothing;
