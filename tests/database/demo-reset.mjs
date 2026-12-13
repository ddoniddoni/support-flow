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

  await check('demo reset seeds reply templates and keeps templates written by others', async () => {
    const others = async () => (await db.query('select count(*)::int as n from reply_templates where created_by is distinct from $1', [ids.demoAdmin])).rows[0].n;
    const before = await others();
    await reset();
    const { rows } = await db.query(`select count(*) filter (where is_active)::int as active, count(*) filter (where not is_active)::int as inactive
      from reply_templates where created_by=$1`, [ids.demoAdmin]);
    assert.equal(rows[0].active, 7);
    assert.equal(rows[0].inactive, 1);
    assert.equal(await others(), before);
  });

  await check('demo reset restores a seeded template a visitor edited', async () => {
    const { rows } = await db.query(`select id, content from reply_templates where created_by=$1 and title='오류 재현 정보 요청'`, [ids.demoAdmin]);
    await db.query(`insert into supportflow_private.reply_template_events(template_id,actor_id,action) values($1,$2,'updated')`, [rows[0].id, ids.demoAdmin]);
    await db.query(`update reply_templates set content='방문자가 바꾼 내용입니다.' where id=$1`, [rows[0].id]);
    await reset();
    const after = await db.query(`select content from reply_templates where created_by=$1 and title='오류 재현 정보 요청'`, [ids.demoAdmin]);
    assert.equal(after.rows.length, 1);
    assert.equal(after.rows[0].content, rows[0].content);
  });

  await check('seeded activity reaches the last half hour so "오늘" fills soon after midnight', async () => {
    const demo = await demoTicketIds();
    const created = await db.query(`select count(*)::int as n from tickets where id = any($1::uuid[]) and created_at > now() - interval '30 minutes'`, [demo]);
    assert.ok(created.rows[0].n >= 1);
    const answered = await db.query(`select count(*)::int as n from ticket_replies where ticket_id = any($1::uuid[])
      and not is_internal and author_role in ('agent','admin') and created_at > now() - interval '30 minutes'`, [demo]);
    assert.ok(answered.rows[0].n >= 1);
  });

  await check('seeded notifications carry the time of their event, not the reset time', async () => {
    const { rows } = await db.query(`select count(*)::int as n from support_notifications n
      where n.ticket_id = any($1::uuid[]) and n.created_at >= (select anchored_at from supportflow_private.demo_clock)`, [await demoTicketIds()]);
    assert.equal(rows[0].n, 0);
  });

  const advance = async () => (await db.query('select supportflow_private.advance_demo_clock() as result')).rows[0].result;
  const frozenIds = async () => (await db.query('select ticket_id from supportflow_private.demo_frozen_tickets order by 1')).rows.map(r => r.ticket_id);

  await check('every seeded ticket starts frozen and the clock does nothing right after a reset', async () => {
    assert.deepEqual(await frozenIds(), await demoTicketIds());
    assert.equal(await advance(), 'skipped: clock is current');
  });

  await check('the demo clock keeps seeded tickets at their age and releases tickets a visitor worked on', async () => {
    const snapshot = async () => Object.fromEntries((await db.query(`
      select t.id, extract(epoch from t.created_at) as created, extract(epoch from t.response_due_at) as due,
        (select extract(epoch from max(r.created_at)) from ticket_replies r where r.ticket_id=t.id) as reply,
        (select extract(epoch from max(l.created_at)) from ticket_logs l where l.ticket_id=t.id) as log
      from tickets t where t.id = any($1::uuid[])`, [await demoTicketIds()])).rows.map(r => [r.id, r]));
    const before = await snapshot();
    const outsiderCreated = (await db.query('select created_at from tickets where id=$1', [outsider])).rows[0].created_at.getTime();

    // Three hours pass: everything seeded is three hours older than the scenario wants.
    const frozen = `(select ticket_id from supportflow_private.demo_frozen_tickets)`;
    await db.exec(`
      alter table tickets disable trigger user;
      update tickets set created_at=created_at-interval '3 hours', updated_at=updated_at-interval '3 hours',
        response_started_at=response_started_at-interval '3 hours', response_due_at=response_due_at-interval '3 hours',
        response_warning_at=response_warning_at-interval '3 hours' where id in ${frozen};
      alter table tickets enable trigger user;
      update ticket_replies set created_at=created_at-interval '3 hours' where ticket_id in ${frozen};
      update ticket_logs set created_at=created_at-interval '3 hours' where ticket_id in ${frozen};
      update ticket_ai_analyses set created_at=created_at-interval '3 hours' where ticket_id in ${frozen};
      update ticket_ai_review_events set created_at=created_at-interval '3 hours' where ticket_id in ${frozen};
      update ticket_feedback set created_at=created_at-interval '3 hours' where ticket_id in ${frozen};
      update supportflow_private.demo_clock set anchored_at=anchored_at-interval '3 hours';`);

    // Meanwhile a visitor leaves a note on one ticket.
    const touched = (await db.query('select id from tickets where assignee_id=$1 and status=$2 order by created_at limit 1', [ids.demoAgent, 'open'])).rows[0].id;
    await db.query(`insert into ticket_replies(ticket_id,author_id,content,is_internal,author_role) values($1,$2,'방문자가 남긴 메모입니다.',true,'agent')`, [touched, ids.demoAgent]);
    const visitorNote = (await db.query(`select created_at from ticket_replies where ticket_id=$1 and content='방문자가 남긴 메모입니다.'`, [touched])).rows[0].created_at.getTime();

    assert.match(await advance(), /^advanced 28 tickets by 03:00:\d\d, released 1$/);
    const after = await snapshot();
    const close = (a, b, label) => assert.ok(Math.abs(Number(a) - Number(b)) < 60, `${label}: ${a} vs ${b}`);
    for (const [id, row] of Object.entries(before)) {
      const offset = id === touched ? 3 * 3600 : 0;
      close(after[id].created, Number(row.created) - offset, 'created_at');
      if (row.due !== null) close(after[id].due, Number(row.due) - offset, 'response_due_at');
      if (row.log !== null) close(after[id].log, Number(row.log) - offset, 'ticket log');
      if (row.reply !== null && id !== touched) close(after[id].reply, row.reply, 'reply');
    }
    assert.ok(!(await frozenIds()).includes(touched), 'the visited ticket keeps real time from now on');
    const note = (await db.query(`select created_at from ticket_replies where ticket_id=$1 and content='방문자가 남긴 메모입니다.'`, [touched])).rows[0].created_at.getTime();
    assert.equal(note, visitorNote, 'the visitor note is never moved');
    assert.equal((await db.query('select created_at from tickets where id=$1', [outsider])).rows[0].created_at.getTime(), outsiderCreated);
    assert.equal(await advance(), 'skipped: clock is current');
  });
}
