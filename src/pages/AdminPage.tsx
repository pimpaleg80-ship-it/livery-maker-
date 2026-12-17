import { useEffect, useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { PLANS, planLabel, postJson } from '../lib/api';

interface UserRow {
  key: string;
  name: string;
  contact: string;
  plan: string;
  status: 'active' | 'suspended';
  created: number;
  expires: number;
  skins: number;
  last: number;
}

interface ReqRow {
  id: string;
  name: string;
  contact: string;
  plan: string;
  ref: string;
  time: number;
  status: string;
  key?: string;
}

const fmtDate = (t: number) => (t ? new Date(t).toLocaleDateString() : '-');

const randomKey = () => {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  let s = '';
  for (const x of bytes) s += A[x % 32];
  return `KBSI-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
};

export function AdminPage() {
  const [pw, setPw] = useState(() => sessionStorage.getItem('pw') || '');
  const [showPw, setShowPw] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [reqs, setReqs] = useState<ReqRow[]>([]);
  const [loginMsg, setLoginMsg] = useState('');
  const [userMsg, setUserMsg] = useState('');
  const [createMsg, setCreateMsg] = useState<{ text: string; tone: '' | 'ok' | 'bad' }>({ text: '', tone: '' });

  const [cn, setCn] = useState('');
  const [cc, setCc] = useState('');
  const [cd, setCd] = useState('30');
  const [cu, setCu] = useState('');

  const callAdmin = <T,>(body: Record<string, unknown>, pass = pw) =>
    postJson<T>('/api/admin', body, { 'x-admin': pass });

  async function load(pass = pw) {
    const d = await callAdmin<{ users: UserRow[]; reqs: ReqRow[] }>({ action: 'list' }, pass);
    d.users.sort((a, b) => b.created - a.created);
    setUsers(d.users);
    setReqs(d.reqs);
    setAuthed(true);
    setLoginMsg('');
  }

  useEffect(() => {
    document.title = 'Admin - KBSI';
    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement('meta');
      robots.setAttribute('name', 'robots');
      document.head.appendChild(robots);
    }
    robots.setAttribute('content', 'noindex');
    if (pw) load(pw).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function signIn() {
    try {
      await load(pw);
      sessionStorage.setItem('pw', pw);
    } catch (err) {
      setLoginMsg((err as Error).message);
    }
  }

  async function createKey() {
    try {
      const r = await callAdmin<{ key: string }>({ action: 'create', name: cn, contact: cc, days: cd, custom: cu });
      setCreateMsg({ text: `Key created: ${r.key}`, tone: 'ok' });
      setCn('');
      setCc('');
      setCu('');
      await load();
    } catch (err) {
      setCreateMsg({ text: (err as Error).message, tone: 'bad' });
    }
  }

  async function runAction(body: Record<string, unknown>) {
    try {
      const r = await callAdmin<{ key?: string }>(body);
      if (r.key) setUserMsg(`New key: ${r.key}`);
      await load();
    } catch (err) {
      setUserMsg((err as Error).message);
    }
  }

  const activeCount = users.filter(u => u.status === 'active').length;
  const totalSkins = users.reduce((a, u) => a + (u.skins || 0), 0);
  const pendingCount = reqs.filter(r => r.status === 'pending').length;

  return (
    <>
      <PageHeader tag="Admin" title="KBSI control panel" subtitle="Users, keys and buy requests." />
      <main className="relative z-10 mx-auto -mt-4 mb-10 max-w-[900px] px-4">
        {!authed ? (
          <div className="card" id="login">
            <h2 className="m-0 mb-2.5 font-display text-[21px] font-bold">Admin password</h2>
            <div className="flex gap-2">
              <input
                id="pw"
                className="field"
                type={showPw ? 'text' : 'password'}
                autoComplete="current-password"
                value={pw}
                onChange={e => setPw(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && signIn()}
              />
              <button
                type="button"
                className="btn bg-[#e3e8f0] text-ink shrink-0"
                onClick={() => setShowPw(v => !v)}
              >
                {showPw ? 'Hide' : 'Show'}
              </button>
            </div>
            <p id="lm" className="mt-2 min-h-[20px] text-[14.5px] text-bad">{loginMsg}</p>
            <button id="lb" type="button" className="btn btn-dark mt-2" onClick={signIn}>
              Sign in
            </button>
          </div>
        ) : (
          <div id="app">
            <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {[
                ['Users', users.length],
                ['Active', activeCount],
                ['Skins made', totalSkins],
                ['Pending requests', pendingCount],
              ].map(([label, val]) => (
                <div key={String(label)} className="rounded-[14px] border border-line bg-white px-4 py-3">
                  <b className="block font-display text-[28px] font-extrabold">{val}</b>
                  {label}
                </div>
              ))}
            </div>

            <div className="card">
              <h2 className="m-0 mb-2.5 font-display text-[21px] font-bold">Buy requests</h2>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[14.5px]">
                  <thead>
                    <tr className="border-b border-line text-left text-mut">
                      <th className="px-2 py-2.5 font-semibold whitespace-nowrap">Name</th>
                      <th className="px-2 py-2.5 font-semibold whitespace-nowrap">Contact</th>
                      <th className="px-2 py-2.5 font-semibold whitespace-nowrap">Plan</th>
                      <th className="px-2 py-2.5 font-semibold whitespace-nowrap">UPI ref</th>
                      <th className="px-2 py-2.5 font-semibold whitespace-nowrap">Date</th>
                      <th className="px-2 py-2.5" />
                    </tr>
                  </thead>
                  <tbody>
                    {reqs.length ? (
                      reqs.map(r => (
                        <tr key={r.id} className="border-b border-line">
                          <td className="px-2 py-2.5 whitespace-nowrap">{r.name}</td>
                          <td className="px-2 py-2.5 whitespace-nowrap">{r.contact}</td>
                          <td className="px-2 py-2.5 whitespace-nowrap">{planLabel(r.plan)}</td>
                          <td className="px-2 py-2.5 whitespace-nowrap">{r.ref}</td>
                          <td className="px-2 py-2.5 whitespace-nowrap">{fmtDate(r.time)}</td>
                          <td className="px-2 py-2.5 whitespace-nowrap">
                            {r.status === 'pending' ? (
                              <button
                                type="button"
                                className="btn btn-dark btn-sm mr-1.5"
                                onClick={() => {
                                  const custom = window.prompt('Custom key for this user (leave empty for a random one):');
                                  if (custom !== null) runAction({ action: 'approve', id: r.id, custom });
                                }}
                              >
                                Approve
                              </button>
                            ) : (
                              <span className="mr-1.5 rounded-full bg-[#d8f3e3] px-2.5 py-0.5 text-[13px] font-semibold text-ok">
                                Key: {r.key}
                              </span>
                            )}
                            <button
                              type="button"
                              className="btn btn-sm bg-[#fde8e6] text-bad"
                              onClick={() => runAction({ action: 'reqdel', id: r.id })}
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr><td colSpan={6} className="px-2 py-2.5 text-mut">No requests yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <h2 className="m-0 font-display text-[21px] font-bold">Users</h2>
                <button
                  id="addUserBtn"
                  type="button"
                  className="btn btn-go btn-sm"
                  onClick={() => {
                    document.getElementById('add-user')?.scrollIntoView({ behavior: 'smooth' });
                    document.getElementById('cn')?.focus();
                  }}
                >
                  + Add user
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[14.5px]">
                  <thead>
                    <tr className="border-b border-line text-left text-mut">
                      <th className="px-2 py-2.5 font-semibold whitespace-nowrap">Name</th>
                      <th className="px-2 py-2.5 font-semibold whitespace-nowrap">Key</th>
                      <th className="px-2 py-2.5 font-semibold whitespace-nowrap">Plan</th>
                      <th className="px-2 py-2.5 font-semibold whitespace-nowrap">Status</th>
                      <th className="px-2 py-2.5 font-semibold whitespace-nowrap">Skins</th>
                      <th className="px-2 py-2.5 font-semibold whitespace-nowrap">Last used</th>
                      <th className="px-2 py-2.5 font-semibold whitespace-nowrap">Expires</th>
                      <th className="px-2 py-2.5" />
                    </tr>
                  </thead>
                  <tbody>
                    {users.length ? (
                      users.map(u => (
                        <tr key={u.key} className="border-b border-line">
                          <td className="px-2 py-2.5 whitespace-nowrap">
                            {u.name}<br /><small className="text-mut">{u.contact}</small>
                          </td>
                          <td className="px-2 py-2.5 whitespace-nowrap"><code>{u.key}</code></td>
                          <td className="px-2 py-2.5 whitespace-nowrap">{planLabel(u.plan)}</td>
                          <td className="px-2 py-2.5 whitespace-nowrap">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${
                                u.status === 'active' ? 'bg-[#d8f3e3] text-ok' : 'bg-[#fde8e6] text-bad'
                              }`}
                            >
                              {u.status}
                            </span>
                          </td>
                          <td className="px-2 py-2.5 whitespace-nowrap">{u.skins || 0}</td>
                          <td className="px-2 py-2.5 whitespace-nowrap">{fmtDate(u.last)}</td>
                          <td className="px-2 py-2.5 whitespace-nowrap">{u.expires ? fmtDate(u.expires) : 'Never'}</td>
                          <td className="px-2 py-2.5 whitespace-nowrap">
                            {u.status === 'active' ? (
                              <button
                                type="button"
                                className="btn btn-sm mr-1.5 bg-[#e3e8f0] text-ink"
                                onClick={() => runAction({ action: 'status', key: u.key, status: 'suspended' })}
                              >
                                Suspend
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-dark btn-sm mr-1.5"
                                onClick={() => runAction({ action: 'status', key: u.key, status: 'active' })}
                              >
                                Activate
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-sm bg-[#fde8e6] text-bad"
                              onClick={() => {
                                if (window.confirm('Delete this user and key for good?')) {
                                  runAction({ action: 'delete', key: u.key });
                                }
                              }}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr><td colSpan={8} className="px-2 py-2.5 text-mut">No users yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              <p id="um" className="mt-2 min-h-[20px] text-[14.5px] text-mut">{userMsg}</p>
            </div>

            <div className="card" id="add-user">
              <h2 className="m-0 mb-2.5 font-display text-[21px] font-bold">Add user / Create a key</h2>
              <label className="lbl" htmlFor="cn">Name</label>
              <input id="cn" className="field" value={cn} onChange={e => setCn(e.target.value)} />

              <label className="lbl" htmlFor="cc">Contact</label>
              <input id="cc" className="field" value={cc} onChange={e => setCc(e.target.value)} />

              <label className="lbl" htmlFor="cd">Plan</label>
              <select id="cd" className="field" value={cd} onChange={e => setCd(e.target.value)}>
                {PLANS.map(p => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>

              <label className="lbl" htmlFor="cu">Access key (leave empty or click Generate for random)</label>
              <div className="flex gap-2">
                <input
                  id="cu"
                  className="field"
                  placeholder="KBSI-AB12-CD34-EF56"
                  maxLength={19}
                  autoComplete="off"
                  value={cu}
                  onChange={e => setCu(e.target.value)}
                />
                <button
                  id="genKey"
                  type="button"
                  className="btn shrink-0 bg-[#e3e8f0] text-ink"
                  onClick={() => setCu(randomKey())}
                >
                  Generate random key
                </button>
              </div>

              <p
                id="cm"
                className={`mt-2 min-h-[20px] text-[14.5px] ${
                  createMsg.tone === 'ok' ? 'text-ok' : createMsg.tone === 'bad' ? 'text-bad' : 'text-mut'
                }`}
              >
                {createMsg.text}
              </p>
              <button id="cb" type="button" className="btn btn-go mt-2" onClick={createKey}>
                Create key
              </button>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
