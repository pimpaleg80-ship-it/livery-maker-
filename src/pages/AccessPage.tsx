import { useEffect, useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { postJson } from '../lib/api';

export function AccessPage() {
  const [key, setKey] = useState('');
  const [msg, setMsg] = useState<{ text: string; tone: '' | 'bad' }>({ text: '', tone: '' });

  useEffect(() => {
    document.title = 'KBSI ETS2 Livery Maker';
    if (window.location.search.includes('e=1')) {
      setMsg({ text: 'Enter a valid, active key to continue.', tone: 'bad' });
    }
  }, []);

  async function submit() {
    setMsg({ text: 'Checking…', tone: '' });
    try {
      const res = await postJson<{ ok: boolean }>('/api/verify', { key });
      if (res.ok) window.location.href = '/tool';
    } catch (err) {
      setMsg({ text: (err as Error).message, tone: 'bad' });
    }
  }

  return (
    <>
      <PageHeader tag="KBSI" title="ETS2 Livery Maker" subtitle="Enter your access key to open the tool." />
      <main className="relative z-10 mx-auto -mt-4 mb-10 max-w-[900px] px-4">
        <div className="card mx-auto max-w-[480px]">
          <h2 className="m-0 mb-2.5 font-display text-[21px] font-bold">Access key</h2>
          <label className="lbl" htmlFor="k">Your key</label>
          <input
            id="k"
            className="field"
            placeholder="KBSI-XXXX-XXXX-XXXX"
            autoComplete="off"
            autoFocus
            value={key}
            onChange={e => setKey(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && submit()}
          />
          <p className={`mt-2 min-h-[20px] text-[14.5px] ${msg.tone === 'bad' ? 'text-bad' : 'text-mut'}`}>
            {msg.text}
          </p>
          <button id="b" type="button" className="btn btn-go mt-2 w-full" onClick={submit}>
            Open tool
          </button>
          <p className="mt-4 mb-0 text-center">
            No key yet? <a className="text-teal2 underline" href="/buy">Buy a key</a>
          </p>
        </div>
      </main>
    </>
  );
}
