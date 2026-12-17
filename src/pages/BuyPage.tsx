import { useEffect, useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { PLANS, postJson } from '../lib/api';

export function BuyPage() {
  const [plan, setPlan] = useState('30');
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [ref, setRef] = useState('');
  const [msg, setMsg] = useState<{ text: string; tone: '' | 'ok' | 'bad' }>({ text: '', tone: '' });

  useEffect(() => {
    document.title = 'Buy a key - KBSI';
  }, []);

  async function submit() {
    setMsg({ text: 'Sending…', tone: '' });
    try {
      const res = await postJson<{ ok: boolean }>('/api/request', { name, contact, ref, plan });
      if (res.ok) {
        setMsg({
          text: 'Request sent. Your key will be sent to your contact after the payment is checked.',
          tone: 'ok',
        });
      }
    } catch (err) {
      setMsg({ text: (err as Error).message, tone: 'bad' });
    }
  }

  return (
    <>
      <PageHeader
        tag="KBSI"
        title="Buy an access key"
        subtitle="Pay by UPI, send the details, and get your key after the payment is checked."
      />
      <main className="relative z-10 mx-auto -mt-4 mb-10 max-w-[900px] px-4">
        <div className="card">
          <h2 className="m-0 mb-2.5 font-display text-[21px] font-bold">1. Pick a plan</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-2.5">
            {PLANS.map(p => (
              <label
                key={p.value}
                className={`cursor-pointer rounded-[14px] border-2 p-3.5 text-center font-semibold ${
                  plan === p.value ? 'border-teal bg-[#e3f1f2]' : 'border-line bg-white'
                }`}
              >
                <input
                  className="hidden"
                  type="radio"
                  name="p"
                  value={p.value}
                  checked={plan === p.value}
                  onChange={() => setPlan(p.value)}
                />
                {p.label}
                <b className="block font-display text-[26px] font-extrabold">{p.price}</b>
              </label>
            ))}
          </div>
        </div>

        <div className="card">
          <h2 className="m-0 mb-2.5 font-display text-[21px] font-bold">2. Pay by UPI</h2>
          <p className="m-0">
            Send the amount to <b id="upi">yourname@upi</b> and keep the transaction ID.
          </p>
        </div>

        <div className="card">
          <h2 className="m-0 mb-2.5 font-display text-[21px] font-bold">3. Send your details</h2>
          <label className="lbl" htmlFor="n">Your name</label>
          <input id="n" className="field" maxLength={60} value={name} onChange={e => setName(e.target.value)} />

          <label className="lbl" htmlFor="c">WhatsApp or Instagram (where to send the key)</label>
          <input id="c" className="field" maxLength={80} value={contact} onChange={e => setContact(e.target.value)} />

          <label className="lbl" htmlFor="r">UPI transaction ID</label>
          <input id="r" className="field" maxLength={80} value={ref} onChange={e => setRef(e.target.value)} />

          <p className={`mt-2 min-h-[20px] text-[14.5px] ${msg.tone === 'ok' ? 'text-ok' : msg.tone === 'bad' ? 'text-bad' : 'text-mut'}`}>
            {msg.text}
          </p>
          <button id="b" type="button" className="btn btn-go mt-2 w-full" onClick={submit}>
            Send request
          </button>
          <p className="mt-4 mb-0 text-center">
            Already have a key? <a className="text-teal2 underline" href="/">Open the tool</a>
          </p>
        </div>
      </main>
    </>
  );
}
