const c = require('crypto'), { q, get, set, KEY } = require('./_db');

const gen = () => {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (const x of c.randomBytes(12)) s += A[x % 32];
  return 'KBSI-' + s.match(/.{4}/g).join('-');
};

const mk = async (name, contact, plan, days, custom) => {
  let key = String(custom || '').trim().toUpperCase();
  if (key) {
    if (!KEY.test(key)) throw new Error('Custom key must look like KBSI-AB12-CD34-EF56 (letters A-Z and digits 0-9).');
    if (await get('key:' + key)) throw new Error('That key already exists. Use a different one.');
  } else do { key = gen(); } while (await get('key:' + key));
  await set('key:' + key, { name, contact, plan, status: 'active', created: Date.now(), expires: days > 0 ? Date.now() + days * 864e5 : 0, skins: 0, last: 0 });
  return key;
};

const h0 = async (req, res) => {
  const p = process.env.ADMIN_PASSWORD || '', h = String(req.headers['x-admin'] || '');
  if (!p || h.length !== p.length || !c.timingSafeEqual(Buffer.from(h), Buffer.from(p))) return res.status(401).json({ error: 'Wrong admin password.' });
  const b = req.body || {}, a = b.action, key = String(b.key || '');
  if (a === 'list') {
    const [krows, rrows] = await Promise.all([q`SELECT key, data FROM kbsi_keys`, q`SELECT id, data FROM kbsi_reqs`]);
    return res.json({ users: krows.map(x => ({ key: x.key, ...x.data })), reqs: rrows.map(x => ({ id: x.id, ...x.data })) });
  }
  if (a === 'create') {
    const k = await mk(String(b.name || 'User').slice(0, 60), String(b.contact || '').slice(0, 80), String(b.days), +b.days || 0, b.custom);
    return res.json({ key: k });
  }
  if (a === 'approve') {
    const rrows = await q`SELECT data FROM kbsi_reqs WHERE id = ${String(b.id)}`;
    if (!rrows[0]) return res.status(404).json({ error: 'Request not found.' });
    const rq = rrows[0].data, k = await mk(rq.name, rq.contact, rq.plan, +rq.plan || 0, b.custom);
    rq.status = 'approved'; rq.key = k;
    await q`UPDATE kbsi_reqs SET data = ${JSON.stringify(rq)}::jsonb WHERE id = ${String(b.id)}`;
    return res.json({ key: k });
  }
  if (a === 'reqdel') {
    await q`DELETE FROM kbsi_reqs WHERE id = ${String(b.id)}`;
    return res.json({ ok: true });
  }
  if (!KEY.test(key)) return res.status(400).json({ error: 'Bad key.' });
  if (a === 'status' && ['active', 'suspended'].includes(b.status)) {
    const u = await get('key:' + key);
    if (!u) return res.status(404).json({ error: 'Not found.' });
    u.status = b.status;
    await set('key:' + key, u);
    return res.json({ ok: true });
  }
  if (a === 'delete') {
    await q`DELETE FROM kbsi_keys WHERE key = ${key}`;
    return res.json({ ok: true });
  }
  res.status(400).json({ error: 'Unknown action.' });
};

module.exports = async (req, res) => { try { return await h0(req, res); } catch (e) { res.status(400).json({ error: e.message }); } };
