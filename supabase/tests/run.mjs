import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const { Client } = pg;

const MIGRATIONS_DIR = path.resolve('supabase/migrations');
const SHIM_FILE = path.resolve('supabase/tests/00_shim.sql');

const PORT = 55432;
const DB_NAME = 'aos_test';
const DATA_DIR = path.join(os.tmpdir(), `aos-pg-${Date.now()}`);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function eq(a, b, msg) { if (a !== b) throw new Error(`${msg || 'not equal'}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`); }

async function runSql(client, sql) { await client.query(sql); }

async function applyFile(client, file) {
  const sql = fs.readFileSync(file, 'utf8');
  await client.query(sql);
}

async function asUser(userId, fn, { commit = false } = {}) {
  // Use a fresh client connection for transactional isolation.
  const c = new Client({ host: '127.0.0.1', port: PORT, user: 'postgres', password: 'postgres', database: DB_NAME });
  await c.connect();
  try {
    await c.query('BEGIN');
    await c.query("SET LOCAL ROLE authenticated");
    await c.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [userId]);
    await c.query("SELECT set_config('request.jwt.claim.role', 'authenticated', true)");
    const r = await fn(c);
    if (commit) await c.query('COMMIT'); else await c.query('ROLLBACK');
    return r;
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    await c.end().catch(() => {});
  }
}

async function asSuperWithUid(userId, fn) {
  // Superuser connection that bypasses RLS but exposes the given identity to auth.uid().
  const c = new Client({ host: '127.0.0.1', port: PORT, user: 'postgres', password: 'postgres', database: DB_NAME });
  await c.connect();
  try {
    await c.query('BEGIN');
    await c.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [userId]);
    await c.query("SELECT set_config('request.jwt.claim.role', 'authenticated', true)");
    const r = await fn(c);
    await c.query('ROLLBACK');
    return r;
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    await c.end().catch(() => {});
  }
}

async function superQuery(text, params) {
  const c = new Client({ host: '127.0.0.1', port: PORT, user: 'postgres', password: 'postgres', database: DB_NAME });
  await c.connect();
  try { return await c.query(text, params); } finally { await c.end().catch(() => {}); }
}

let passed = 0, failed = 0;
const failures = [];

async function main() {
  const pg = new EmbeddedPostgres({
    databaseDir: DATA_DIR,
    user: 'postgres',
    password: 'postgres',
    port: PORT,
    persistent: false,
    autoRehydrateSymlinks: true,
  });
  await pg.initialise();
  await pg.start();
  await pg.createDatabase(DB_NAME);

  const superClient = new Client({ host: '127.0.0.1', port: PORT, user: 'postgres', password: 'postgres', database: DB_NAME });
  await superClient.connect();

  // Apply shim + migrations
  await applyFile(superClient, SHIM_FILE);
  const migrationFiles = fs.readdirSync(MIGRATIONS_DIR).filter(f => f.endsWith('.sql')).sort();
  for (const f of migrationFiles) {
    await applyFile(superClient, path.join(MIGRATIONS_DIR, f));
  }

  // ---------- fixtures ----------
  const orgA = '11111111-1111-1111-1111-111111111111';
  const orgB = '22222222-2222-2222-2222-222222222222';
  const adminA = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const salesA = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const acctA = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  const clientUserA1 = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
  const clientUserA2 = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
  const adminB = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  const mgrA = '12121212-1212-1212-1212-121212121212';
  const inviteeA = '13131313-1313-1313-1313-131313131313';
  const inviteeB = '14141414-1414-1414-1414-141414141414';
  const clientA1 = '99999999-9999-9999-9999-999999999991';
  const clientA2 = '99999999-9999-9999-9999-999999999992';
  const clientB1 = '99999999-9999-9999-9999-999999999993';

  await superClient.query(`insert into auth.users (id, email, raw_user_meta_data) values
    ($1,'admina@test.local','{"full_name":"Admin A"}'::jsonb),
    ($2,'salesa@test.local','{"full_name":"Sales A"}'::jsonb),
    ($3,'acct@test.local','{"full_name":"Acct A"}'::jsonb),
    ($4,'clienta1@test.local','{"full_name":"Client A1","is_portal_user":true}'::jsonb),
    ($5,'clienta2@test.local','{"full_name":"Client A2","is_portal_user":true}'::jsonb),
    ($6,'adminb@test.local','{"full_name":"Admin B"}'::jsonb),
    ($7,'managera@test.local','{"full_name":"Manager A"}'::jsonb),
    ($8,'inviteea@test.local','{"full_name":"Invitee A"}'::jsonb),
    ($9,'inviteeb@test.local','{"full_name":"Invitee B"}'::jsonb)
  `, [adminA, salesA, acctA, clientUserA1, clientUserA2, adminB, mgrA, inviteeA, inviteeB]);

  await superClient.query(`insert into public.organizations (id, name, slug) values ($1,'Org A','org-a'),($2,'Org B','org-b')`, [orgA, orgB]);

  await superClient.query(`insert into public.organization_members (organization_id, user_id, role, status, joined_at) values
    ($1,$2,'admin','active',now()),($1,$3,'sales','active',now()),($1,$4,'accountant','active',now())`,
    [orgA, adminA, salesA, acctA]);
  await superClient.query(`insert into public.organization_members (organization_id, user_id, role, status) values
    ($1,$2,'manager','active'),($1,$3,'sales','invited'),($1,$4,'developer','invited')`,
    [orgA, mgrA, inviteeA, inviteeB]);
  await superClient.query(`insert into public.organization_members (organization_id, user_id, role, status, joined_at) values
    ($1,$2,'admin','active',now())`, [orgB, adminB]);

  // clients
  await superClient.query(`insert into public.clients (id, organization_id, name, status, created_by) values
    ($1,$4,'Client A1','active', (select id from public.organization_members where organization_id=$4 and user_id=$5)),
    ($2,$4,'Client A2','active', (select id from public.organization_members where organization_id=$4 and user_id=$5)),
    ($3,$6,'Client B1','active', (select id from public.organization_members where organization_id=$6 and user_id=$7))`,
    [clientA1, clientA2, clientB1, orgA, adminA, orgB, adminB]);

  // client users
  await superClient.query(`insert into public.client_users (organization_id, client_id, user_id, status) values
    ($1,$2,$3,'active'),($1,$4,$5,'active')`,
    [orgA, clientA1, clientUserA1, clientA2, clientUserA2]);

  // a lead + invoice for org A
  const leadRes = await superClient.query(`insert into public.leads (organization_id, first_name, last_name, company_name, email, created_by)
    values ($1,'Lead','One','Acme','lead@acme.test',(select id from public.organization_members where organization_id=$1 and user_id=$2))
    returning id`, [orgA, adminA]);
  const leadId = leadRes.rows[0].id;

  const invRes = await superClient.query(`insert into public.invoices (organization_id, client_id, issue_date, due_date, currency, created_by)
    values ($1,$2,current_date,current_date+30,'USD',(select id from public.organization_members where organization_id=$1 and user_id=$3))
    returning id`, [orgA, clientA1, adminA]);
  const invoiceId = invRes.rows[0].id;
  await superClient.query(`insert into public.invoice_items (organization_id, invoice_id, description, quantity, unit_price)
    values ($1,$2,'Service',1,100.00)`, [orgA, invoiceId]);
  await superClient.query(`update public.invoices set status='sent', sent_at=now() where id=$1`, [invoiceId]);

  // store fixture ids globally via closure variables
  globalThis.FIX = { orgA, orgB, adminA, salesA, acctA, clientUserA1, clientUserA2, adminB, mgrA, inviteeA, inviteeB, clientA1, clientA2, clientB1, leadId, invoiceId };

  await superClient.end();

  // ============================================================
  // TESTS
  // ============================================================

  test('migrations applied: core tables exist', async () => {
    const r = await superQuery(`select count(*)::int as n from information_schema.tables where table_schema='public' and table_name in ('organizations','leads','clients','invoices','payments','support_requests')`);
    assert(r.rows[0].n === 6, 'core tables missing');
  });

  test('RLS enabled and forced on all app tables', async () => {
    const r = await superQuery(`select count(*)::int as n from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relkind='r' and not c.relrowsecurity`);
    assert(r.rows[0].n === 0, 'table without RLS: ' + r.rows[0].n);
    const r2 = await superQuery(`select count(*)::int as n from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relkind='r' and not c.relforcerowsecurity`);
    assert(r2.rows[0].n === 0, 'table without FORCE RLS');
  });

  test('anon cannot read leads (no privileges)', async () => {
    const c = new Client({ host:'127.0.0.1', port:PORT, user:'postgres', password:'postgres', database:DB_NAME });
    await c.connect();
    let denied = false;
    try { await c.query('SET ROLE anon'); await c.query('select count(*) from public.leads'); } catch (e) { denied = true; }
    await c.end();
    assert(denied, 'anon read leads succeeded');
  });

  test('sales in org A can read org A leads', async () => {
    const F = globalThis.FIX;
    const rows = await asUser(F.salesA, async (c) => {
      const r = await c.query('select count(*)::int as n from public.leads where organization_id=$1', [F.orgA]);
      return r.rows[0].n;
    });
    assert(rows >= 1, 'sales cannot read own org leads');
  });

  test('sales in org A cannot read org B leads', async () => {
    const F = globalThis.FIX;
    const rows = await asUser(F.salesA, async (c) => {
      const r = await c.query('select count(*)::int as n from public.leads where organization_id=$1', [F.orgB]);
      return r.rows[0].n;
    });
    assert(rows === 0, 'cross-org lead leak');
  });

  test('accountant cannot read leads (no leads.view)', async () => {
    const F = globalThis.FIX;
    const rows = await asUser(F.acctA, async (c) => {
      const r = await c.query('select count(*)::int as n from public.leads where organization_id=$1', [F.orgA]);
      return r.rows[0].n;
    });
    assert(rows === 0, 'accountant lead leak');
  });

  test('client A1 cannot read client A2 invoices', async () => {
    const F = globalThis.FIX;
    // create an invoice for client A2 as admin (superuser)
    await superQuery(`insert into public.invoices (organization_id, client_id, issue_date, due_date, currency, created_by)
      values ($1,$2,current_date,current_date+30,'USD',(select id from public.organization_members where organization_id=$1 and user_id=$3))`,
      [F.orgA, F.clientA2, F.adminA]);
    const rows = await asUser(F.clientUserA1, async (c) => {
      const r = await c.query('select count(*)::int as n from public.invoices where client_id=$1', [F.clientA2]);
      return r.rows[0].n;
    });
    assert(rows === 0, 'cross-client invoice leak');
  });

  test('client A1 cannot read org B client', async () => {
    const F = globalThis.FIX;
    const rows = await asUser(F.clientUserA1, async (c) => {
      const r = await c.query('select count(*)::int as n from public.clients where id=$1', [F.clientB1]);
      return r.rows[0].n;
    });
    assert(rows === 0, 'cross-org client leak');
  });

  test('client user cannot insert into clients', async () => {
    const F = globalThis.FIX;
    let denied = false;
    try {
      await asUser(F.clientUserA1, async (c) => {
        await c.query(`insert into public.clients (organization_id, name, created_by) values ($1,'X',null)`, [F.orgA]);
      });
    } catch (e) { denied = true; }
    assert(denied, 'client inserted into clients');
  });

  test('lead conversion succeeds and preserves lead', async () => {
    const F = globalThis.FIX;
    const clientId = await asUser(F.adminA, async (c) => {
      const r = await c.query(`select public.convert_lead_to_client($1, '{"name":"Converted Co","status":"active"}'::jsonb, '{"first_name":"Contact"}'::jsonb) as id`, [F.leadId]);
      return r.rows[0].id;
    }, { commit: true });
    assert(typeof clientId === 'string', 'conversion did not return client id');
    const lead = await superQuery('select status, converted_client_id from public.leads where id=$1', [F.leadId]);
    assert(lead.rows[0].status === 'converted', 'lead status not converted');
    assert(lead.rows[0].converted_client_id === clientId, 'lead not linked to client');
    const client = await superQuery('select source_lead_id, converted_at from public.clients where id=$1', [clientId]);
    assert(client.rows[0].source_lead_id === F.leadId, 'client not linked to lead');
    assert(client.rows[0].converted_at !== null, 'conversion date missing');
    const acts = await superQuery(`select count(*)::int as n from public.lead_activities where lead_id=$1 and type='conversion'`, [F.leadId]);
    assert(acts.rows[0].n >= 1, 'conversion activity missing');
    globalThis.FIX.convertedClientId = clientId;
  });

  test('duplicate lead conversion is blocked', async () => {
    const F = globalThis.FIX;
    let denied = false;
    try {
      await asUser(F.adminA, async (c) => {
        await c.query(`select public.convert_lead_to_client($1, '{"name":"Dup"}'::jsonb)`, [F.leadId]);
      });
    } catch (e) { denied = /ALREADY_CONVERTED/.test(e.message); }
    assert(denied, 'duplicate conversion not blocked');
  });

  test('conversion fields cannot be edited directly', async () => {
    const F = globalThis.FIX;
    let denied = false;
    try {
      await asUser(F.adminA, async (c) => {
        await c.query(`update public.leads set converted_at = now() where id=$1`, [F.leadId]);
      });
    } catch (e) { denied = /RESTRICTED|CONVERSION/.test(e.message); }
    assert(denied, 'conversion fields editable');
  });

  test('invoice totals computed from items', async () => {
    const F = globalThis.FIX;
    const r = await superQuery('select subtotal, tax_amount, total, amount_paid, balance_due from public.invoices where id=$1', [F.invoiceId]);
    assert(Number(r.rows[0].subtotal) === 100, 'subtotal wrong');
    assert(Number(r.rows[0].total) === 100, 'total wrong');
    assert(Number(r.rows[0].balance_due) === 100, 'balance wrong');
  });

  test('record_payment updates invoice and ledger', async () => {
    const F = globalThis.FIX;
    const payId = await asUser(F.adminA, async (c) => {
      const r = await c.query(`select public.record_payment($1, 40.00, 'bank_transfer', 'ref1', now(), 'note') as id`, [F.invoiceId]);
      return r.rows[0].id;
    }, { commit: true });
    assert(typeof payId === 'string', 'payment not created');
    const inv = await superQuery('select amount_paid, status, balance_due from public.invoices where id=$1', [F.invoiceId]);
    assert(Number(inv.rows[0].amount_paid) === 40, 'amount_paid wrong');
    assert(inv.rows[0].status === 'partial', 'status not partial');
    const tx = await superQuery(`select count(*)::int as n from public.transactions where payment_id=$1`, [payId]);
    assert(tx.rows[0].n === 1, 'ledger row missing');
  });

  test('overpayment is rejected', async () => {
    const F = globalThis.FIX;
    let denied = false;
    try {
      await asUser(F.adminA, async (c) => {
        await c.query(`select public.record_payment($1, 1000.00)`, [F.invoiceId]);
      });
    } catch (e) { denied = /EXCEEDS_BALANCE/.test(e.message); }
    assert(denied, 'overpayment allowed');
  });

  test('create_notification and own read', async () => {
    const F = globalThis.FIX;
    const nid = await asUser(F.adminA, async (c) => {
      const r = await c.query(`select public.create_notification($1,$2,'Hello','body','system',null,'system',null,null) as id`,
        [F.orgA, F.adminA]);
      return r.rows[0].id;
    }, { commit: true });
    assert(typeof nid === 'string', 'notification not created');
    const n = await superQuery('select count(*)::int as n from public.notifications where id=$1', [nid]);
    assert(n.rows[0].n === 1, 'notification missing');
    const cnt = await asUser(F.adminA, async (c) => {
      const r = await c.query(`select public.mark_notifications_read($1,false) as n`, [nid]);
      return r.rows[0].n;
    });
    assert(cnt === 1, 'mark read failed');
  });

  test('notification update guard blocks other fields', async () => {
    const F = globalThis.FIX;
    const nidRes = await superQuery(`insert into public.notifications (organization_id, user_id, type, title) values ($1,$2,'system','T') returning id`, [F.orgA, F.adminA]);
    const nid = nidRes.rows[0].id;
    let denied = false;
    try {
      await asUser(F.adminA, async (c) => {
        await c.query(`update public.notifications set title='X' where id=$1`, [nid]);
      });
    } catch (e) { denied = /IMMUTABLE/.test(e.message); }
    assert(denied, 'notification mutable');
  });

  test('update_project_status permission + notify', async () => {
    const F = globalThis.FIX;
    const proj = await superQuery(`insert into public.projects (organization_id, name, client_id, created_by, manager_member_id)
      values ($1,'Proj',$2,(select id from public.organization_members where organization_id=$1 and user_id=$3),(select id from public.organization_members where organization_id=$1 and user_id=$3))
      returning id`, [F.orgA, F.clientA1, F.adminA]);
    const pid = proj.rows[0].id;
    await asUser(F.adminA, async (c) => {
      await c.query(`select public.update_project_status($1,'active',50)`, [pid]);
    }, { commit: true });
    const p = await superQuery('select status, progress from public.projects where id=$1', [pid]);
    assert(p.rows[0].status === 'active' && Number(p.rows[0].progress) === 50, 'project status not updated');
  });

  test('storage buckets exist and only avatars public', async () => {
    const r = await superQuery(`select id, public from storage.buckets order by id`);
    const byId = Object.fromEntries(r.rows.map(x => [x.id, x.public]));
    assert(byId.avatars === true, 'avatars not public');
    for (const b of ['documents','proposals','agreements','invoices','deliverables']) {
      assert(byId[b] === false, b + ' is public');
    }
  });

  test('client cannot write to documents bucket', async () => {
    const F = globalThis.FIX;
    let denied = false;
    try {
      await asUser(F.clientUserA1, async (c) => {
        await c.query(`insert into storage.objects (bucket_id, name) values ('documents', $1)`, [F.orgA + '/internal/x.pdf']);
      });
    } catch (e) { denied = true; }
    assert(denied, 'client wrote to documents bucket');
  });

  test('storage client path isolation', async () => {
    const F = globalThis.FIX;
    // insert a client-visible object for A1 as superuser
    await superQuery(`insert into storage.objects (bucket_id, name) values ('documents', $1)`, [F.orgA + '/client/' + F.clientA1 + '/f.pdf']);
    const n = await asUser(F.clientUserA1, async (c) => {
      const r = await c.query(`select count(*)::int as n from storage.objects where bucket_id='documents' and name like $1`, [F.orgA + '/client/' + F.clientA1 + '/%']);
      return r.rows[0].n;
    });
    assert(n >= 1, 'client cannot read own file');
    const n2 = await asUser(F.clientUserA1, async (c) => {
      const r = await c.query(`select count(*)::int as n from storage.objects where bucket_id='documents' and name like $1`, [F.orgA + '/client/' + F.clientA2 + '/%']);
      return r.rows[0].n;
    });
    assert(n2 === 0, 'client read other client file');
  });

  test('invitee accept_invitation() succeeds and status becomes active', async () => {
    const F = globalThis.FIX;
    await asUser(F.inviteeA, async (c) => {
      await c.query('select public.accept_invitation()');
    }, { commit: true });
    const r = await superQuery('select status, role, joined_at from public.organization_members where organization_id=$1 and user_id=$2', [F.orgA, F.inviteeA]);
    assert(r.rows.length === 1, 'member row missing');
    eq(r.rows[0].status, 'active', 'status not active');
    eq(r.rows[0].role, 'sales', 'role changed');
    assert(r.rows[0].joined_at !== null, 'joined_at not set');
  });

  test('invitee changing own role or setting status suspended fails', async () => {
    const F = globalThis.FIX;
    // Through the authenticated role: RLS blocks the invitee from updating.
    for (const setClause of ["role='admin'", "status='suspended'"]) {
      let denied = false;
      try {
        await asUser(F.inviteeB, async (c) => {
          const r = await c.query(`update public.organization_members set ${setClause} where organization_id=$1 and user_id=$2`, [F.orgA, F.inviteeB]);
          if (r.rowCount === 0) denied = true;
        });
      } catch (e) { denied = true; }
      assert(denied, 'invitee self-change was allowed: ' + setClause);
    }
    // Directly exercise the trigger guard with the invitee's identity (RLS bypassed).
    for (const setClause of ["role='admin'", "status='suspended'"]) {
      let denied = false;
      try {
        await asSuperWithUid(F.inviteeB, async (c) => {
          await c.query(`update public.organization_members set ${setClause} where organization_id=$1 and user_id=$2`, [F.orgA, F.inviteeB]);
        });
      } catch (e) { denied = /SELF_CHANGE_FORBIDDEN/.test(e.message); }
      assert(denied, 'guard did not raise SELF_CHANGE_FORBIDDEN for ' + setClause);
    }
    const r = await superQuery('select role, status from public.organization_members where organization_id=$1 and user_id=$2', [F.orgA, F.inviteeB]);
    eq(r.rows[0].role, 'developer', 'role changed');
    eq(r.rows[0].status, 'invited', 'status changed');
  });

  test('manager activating someone else invited row fails with STATUS_CHANGE_FORBIDDEN', async () => {
    const F = globalThis.FIX;
    let error = null;
    try {
      await asUser(F.mgrA, async (c) => {
        await c.query(`update public.organization_members set status='active' where organization_id=$1 and user_id=$2`, [F.orgA, F.inviteeB]);
      });
    } catch (e) { error = e; }
    assert(error, 'manager activation was allowed');
    assert(/STATUS_CHANGE_FORBIDDEN/.test(error.message), 'expected STATUS_CHANGE_FORBIDDEN, got ' + error.message);
    const r = await superQuery('select status from public.organization_members where organization_id=$1 and user_id=$2', [F.orgA, F.inviteeB]);
    eq(r.rows[0].status, 'invited', 'invitee status changed');
  });

  test('sole admin cannot demote self', async () => {
    const F = globalThis.FIX;
    let error = null;
    try {
      await asUser(F.adminA, async (c) => {
        await c.query(`update public.organization_members set role='sales' where organization_id=$1 and user_id=$2`, [F.orgA, F.adminA]);
      });
    } catch (e) { error = e; }
    assert(error, 'sole admin demoted self');
    assert(/SELF_CHANGE_FORBIDDEN|LAST_ADMIN_PROTECTED|ROLE_CHANGE_FORBIDDEN/.test(error.message), 'unexpected error: ' + error.message);
    const r = await superQuery('select role, status from public.organization_members where organization_id=$1 and user_id=$2', [F.orgA, F.adminA]);
    eq(r.rows[0].role, 'admin', 'admin role changed');
    eq(r.rows[0].status, 'active', 'admin status changed');
  });

  test('manager cannot insert role admin (42501)', async () => {
    const F = globalThis.FIX;
    const newUser = '15151515-1515-1515-1515-151515151515';
    await superQuery(`insert into auth.users (id, email, raw_user_meta_data) values ($1,'newadmin@test.local','{"full_name":"New User"}'::jsonb) on conflict (id) do nothing`, [newUser]);
    let code = null;
    try {
      await asUser(F.mgrA, async (c) => {
        await c.query(`insert into public.organization_members (organization_id, user_id, role, status) values ($1,$2,'admin','invited')`, [F.orgA, newUser]);
      });
    } catch (e) { code = e.code ?? null; }
    assert(code === '42501', 'expected 42501, got ' + code);
  });

  // run
  for (const t of tests) {
    try {
      await t.fn();
      passed++;
      console.log('PASS  ' + t.name);
    } catch (e) {
      failed++;
      failures.push({ name: t.name, error: e.message });
      console.log('FAIL  ' + t.name + ' :: ' + e.message);
    }
  }

  await pg.stop();
  try { fs.rmSync(DATA_DIR, { recursive: true, force: true }); } catch {}

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) {
    for (const f of failures) console.log(' - ' + f.name + ': ' + f.error);
    process.exit(1);
  }
  process.exit(0);
}

main().catch((e) => {
  console.error('HARNESS ERROR:', e);
  process.exit(2);
});
