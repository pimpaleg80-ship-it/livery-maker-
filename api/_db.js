const { neon } = require('@neondatabase/serverless');

const KEY = /^KBSI(-[A-Z0-9]{4}){3}$/;
let _sql, _init;

const db = () => {
  if (!_sql) {
    const u = process.env.DATABASE_URL || process.env.POSTGRES_URL || Object.entries(process.env).find(([k, v]) => k.endsWith('_DATABASE_URL') && v)?.[1];
    if (!u) throw new Error('DATABASE_URL is not configured.');
    _sql = neon(u);
  }
  return _sql;
};

const init = () => {
  if (!_init) {
    const s = db();
    _init = Promise.all([
      s`CREATE TABLE IF NOT EXISTS kbsi_keys (key TEXT PRIMARY KEY, data JSONB NOT NULL)`,
      s`CREATE TABLE IF NOT EXISTS kbsi_reqs (id TEXT PRIMARY KEY, data JSONB NOT NULL)`
    ]).catch(e => { _init = null; throw e; });
  }
  return _init;
};

const q = async (s, ...v) => { await init(); return db()(s, ...v); };

const get = async k => {
  const rows = await q`SELECT data FROM kbsi_keys WHERE key = ${k.replace(/^key:/, '')}`;
  return rows[0] ? rows[0].data : null;
};

const set = async (k, o) => {
  await q`INSERT INTO kbsi_keys (key, data) VALUES (${k.replace(/^key:/, '')}, ${JSON.stringify(o)}::jsonb) ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data`;
};

const cookie = req => ((req.headers.cookie || '').match(/kbsi=(KBSI(?:-[A-Z0-9]{4}){3})/) || [])[1];

const check = async req => {
  const k = cookie(req);
  if (!k) return null;
  const u = await get('key:' + k);
  if (!u || u.status !== 'active' || (u.expires && Date.now() > u.expires)) return null;
  return { k, u };
};

module.exports = { q, get, set, check, KEY };
