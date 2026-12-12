import assert from 'node:assert/strict';

const SCENARIO_SIZE = 29;

export async function runDemoResetTests({ db, check, customer }) {
  const reset = async () => (await db.query('select supportflow_private.reset_demo_workspace() as result')).rows[0].result;
  const demoNumbers = async () => (await db.query(`
    select t.ticket_number::int as n from tickets t join profiles p on p.id=t.customer_id
    where lower(p.email)='customer@test.com' or p.email like '%@persona.supportflow.test' order by 1`)).rows.map(r => r.n);
  const sequenceState = async () => {
    const seq = (await db.query(`select pg_get_serial_sequence('public.tickets','ticket_number') as s`)).rows[0].s;
    return (await db.query(`select last_value::int as v, is_called from ${seq}`)).rows[0];
  };
  const demoTicketIds = async () => (await db.query(`
    select t.id from tickets t join profiles p on p.id=t.customer_id
    where lower(p.email)='customer@test.com' or p.email like '%@persona.supportflow.test' order by t.id`)).rows.map(r => r.id);

  await check('demo reset does nothing without the demo accounts', async () => {
    const before = await sequenceState();
    assert.equal(await reset(), 'skipped: demo accounts not found');
    assert.deepEqual(await sequenceState(), before, 'a non-demo database keeps its ticket number sequence');
  });

  const ids = {
    demoCustomer: '20000000-0000-4000-8000-000000000001',
    demoAgent: '20000000-0000-4000-8000-000000000002',
    demoAdmin: '20000000-0000-4000-8000-000000000003',
    personaA: '20000000-0000-4000-8000-000000000011',
    personaB: '20000000-0000-4000-8000-000000000012',
    personaAgent: '20000000-0000-4000-8000-000000000021',
  };
  await db.exec(`insert into auth.users values
    ('${ids.demoCustomer}','customer@test.com','{"name":"Demo Customer"}'),
    ('${ids.demoAgent}','agent@test.com','{"name":"Demo Agent"}'),
    ('${ids.demoAdmin}','admin@test.com','{"name":"Demo Admin"}'),
    ('${ids.personaA}','a@persona.supportflow.test','{"name":"김지윤"}'),
    ('${ids.personaB}','b@persona.supportflow.test','{"name":"박서준"}'),
    ('${ids.personaAgent}','agent-a@persona.supportflow.test','{"name":"서지민"}');
    update profiles set role='agent' where id in ('${ids.demoAgent}','${ids.personaAgent}');
    update profiles set role='admin' where id='${ids.demoAdmin}';`);

  // A real signup's ticket must survive every reset.
  const outsider = 'de000000-0000-4000-8000-00000000d001';
  await db.query(`insert into tickets(id,title,content,category,customer_id) values($1,'Keep this real ticket','This ticket belongs to a real signup and must survive.','other',$2)`, [outsider, customer]);

  let firstRun = [];
  await check('demo reset seeds the full scenario for demo customers', async () => {
    assert.equal(await reset(), `reset: ${SCENARIO_SIZE} tickets`);
    firstRun = await demoTicketIds();
    assert.equal(firstRun.length, SCENARIO_SIZE);
  });

  await check('demo reset keeps tickets of non-demo customers', async () => {
    const { rows } = await db.query('select id from tickets where id=$1', [outsider]);
    assert.equal(rows.length, 1);
  });

  await check('demo reset is repeatable and replaces earlier demo tickets', async () => {
    await db.query(`update profiles set role='customer' where id=$1`, [ids.demoAgent]);
    assert.equal(await reset(), `reset: ${SCENARIO_SIZE} tickets`);
    const secondRun = await demoTicketIds();
    assert.equal(secondRun.length, SCENARIO_SIZE);
    assert.equal(secondRun.filter(id => firstRun.includes(id)).length, 0);
    const { rows } = await db.query('select role from profiles where id=$1', [ids.demoAgent]);
    assert.equal(rows[0].role, 'agent');
  });

  await check('demo reset reuses the same ticket numbers right after the last real ticket', async () => {
    const outsiderNumber = (await db.query('select ticket_number::int as n from tickets where id=$1', [outsider])).rows[0].n;
    const expected = Array.from({ length: SCENARIO_SIZE }, (_, i) => outsiderNumber + 1 + i);
    // Earlier tests also created real tickets; the floor is the highest non-demo number.
    const floor = (await db.query(`select max(t.ticket_number)::int as n from tickets t join profiles p on p.id=t.customer_id
      where lower(p.email)<>'customer@test.com' and p.email not like '%@persona.supportflow.test'`)).rows[0].n;
    assert.equal(floor, outsiderNumber);
    assert.deepEqual(await demoNumbers(), expected);
    await reset();
    assert.deepEqual(await demoNumbers(), expected, 'a second reset keeps the same SF numbers');
  });

  await check('a real ticket created between resets keeps its number and moves demo numbers after it', async () => {
    const lateTicket = 'de000000-0000-4000-8000-00000000d002';
    await db.query(`insert into tickets(id,title,content,category,customer_id) values($1,'Real ticket after reset','A real customer wrote in after the demo reset ran.','other',$2)`, [lateTicket, customer]);
    const lateNumber = (await db.query('select ticket_number::int as n from tickets where id=$1', [lateTicket])).rows[0].n;
    assert.ok(!(await demoNumbers()).includes(lateNumber));
    await reset();
    const numbers = await demoNumbers();
    assert.equal(numbers[0], lateNumber + 1);
    assert.equal((await db.query('select ticket_number::int as n from tickets where id=$1', [lateTicket])).rows[0].n, lateNumber);
  });

  await check('seeded tickets keep denormalized AI fields in sync with the latest analysis', async () => {
    const { rows } = await db.query(`
      select count(*)::int as mismatches from tickets t join ticket_ai_analyses a on a.id=t.latest_ai_analysis_id
      where t.ai_sentiment is distinct from a.sentiment or t.ai_urgency is distinct from a.urgency
        or t.ai_confidence is distinct from a.confidence or t.ai_needs_review is distinct from a.needs_review`);
    assert.equal(rows[0].mismatches, 0);
    const reviewed = await db.query(`select count(*)::int as n from ticket_ai_analyses where review_decision='approved' and needs_review`);
    assert.equal(reviewed.rows[0].n, 0);
  });

  await check('seeded resolved tickets end with a public staff reply', async () => {
    const { rows } = await db.query(`
      select count(*)::int as broken from tickets t
      where t.status='resolved' and t.id = any($1::uuid[]) and coalesce((
        select r.author_role from ticket_replies r where r.ticket_id=t.id and not r.is_internal
        order by r.reply_order desc limit 1), 'customer') = 'customer'`, [await demoTicketIds()]);
    assert.equal(rows[0].broken, 0);
  });

  await check('seeded staff answers fall inside the four hours before the 04:00 reset', async () => {
    // The dashboard counts "오늘 보낸 답변" from 00:00 KST; the reset runs at 04:00.
    const { rows } = await db.query(`
      select count(*)::int as n from ticket_replies
      where ticket_id = any($1::uuid[]) and not is_internal and author_role in ('agent','admin')
        and created_at > now() - interval '4 hours'`, [await demoTicketIds()]);
    assert.ok(rows[0].n >= 2, `expected at least 2 recent staff answers, got ${rows[0].n}`);
  });

  await check('seeded open tickets carry response deadlines, including overdue ones', async () => {
    const { rows } = await db.query(`
      select count(*) filter (where response_due_at is null)::int as missing,
             count(*) filter (where response_due_at < now())::int as overdue
      from tickets where status='open' and id = any($1::uuid[])`, [await demoTicketIds()]);
    assert.equal(rows[0].missing, 0);
    assert.ok(rows[0].overdue >= 1);
  });

  await check('seeded workload gives the demo agent a full inbox with unread items', async () => {
    const assigned = await db.query('select count(*)::int as n from tickets where assignee_id=$1', [ids.demoAgent]);
    assert.equal(assigned.rows[0].n, 12);
    const unread = await db.query('select count(*)::int as n from support_notifications where recipient_id=$1 and read_at is null', [ids.demoAgent]);
    assert.ok(unread.rows[0].n >= 2);
    const updated = await db.query(`select count(*)::int as n from tickets where id = any($1::uuid[]) and updated_at > now() - interval '1 second' and created_at < now() - interval '1 hour'`, [await demoTicketIds()]);
    assert.equal(updated.rows[0].n, 0, 'updated_at should reflect scenario activity, not the reset time');
  });
}
