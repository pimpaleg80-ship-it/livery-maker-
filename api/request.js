const { q } = require('./_db');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const b = req.body || {}, s = (v, n) => String(v || '').trim().slice(0, n);
  const o = { name: s(b.name, 60), contact: s(b.contact, 80), plan: s(b.plan, 6), ref: s(b.ref, 80), time: Date.now(), status: 'pending' };
  if (!o.name || !o.contact || !o.ref || !/^(1|3|7|30|0)$/.test(o.plan)) return res.status(400).json({ error: 'Fill in every field.' });
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  await q`INSERT INTO kbsi_reqs (id, data) VALUES (${id}, ${JSON.stringify(o)}::jsonb)`;
  res.json({ ok: true });
};
