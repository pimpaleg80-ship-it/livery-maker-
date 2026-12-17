import { useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import {
  ddsInfo,
  loadImg,
  mb,
  parseScs,
  readDescriptionText,
  readManifestMeta,
  rebuildScs,
  saveBlob,
  toDds,
  type ScsArchive,
} from '../lib/scs';

type Msg = { text: string; tone: '' | 'ok' | 'bad' };

const msgColor = (t: Msg['tone']) => (t === 'ok' ? 'text-ok' : t === 'bad' ? 'text-bad' : 'text-mut');

export function ToolPage() {
  const [pngFile, setPngFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [size, setSize] = useState(4096);
  const [convDds, setConvDds] = useState<Uint8Array | null>(null);
  const [upDds, setUpDds] = useState<Uint8Array | null>(null);
  const [convProg, setConvProg] = useState<number | null>(null);
  const [mConv, setMConv] = useState<Msg>({ text: '', tone: '' });

  const [scsName, setScsName] = useState('No file chosen');
  const [scs, setScs] = useState<ScsArchive | null>(null);
  const [ddsChoices, setDdsChoices] = useState<{ idx: number; label: string }[]>([]);
  const [skinIndex, setSkinIndex] = useState(-1);
  const [chips, setChips] = useState<[string, boolean][]>([]);
  const [mScs, setMScs] = useState<Msg>({ text: '', tone: '' });

  const [iconFile, setIconFile] = useState<File | null>(null);
  const [name, setName] = useState('');
  const [author, setAuthor] = useState('');
  const [ver, setVer] = useState('');
  const [cred, setCred] = useState('');
  const [outName, setOutName] = useState('Veera_V8_SAI_by_SG.scs');
  const [upErr, setUpErr] = useState<string | null>(null);

  const [buildProg, setBuildProg] = useState<number | null>(null);
  const [mBuild, setMBuild] = useState<Msg>({ text: '', tone: '' });

  const activeDds = upDds || convDds;
  const skinStatus = (() => {
    if (upErr) return { text: upErr, tone: 'bad' as const };
    if (!activeDds) return { text: 'Skin: waiting for a converted or uploaded DDS.', tone: '' as const };
    const i = ddsInfo(activeDds)!;
    const warn =
      i.f !== 'DXT5' || i.w !== i.h || (i.w & (i.w - 1)) !== 0
        ? ' Tip: use a square, power-of-two DXT5 texture.'
        : '';
    return {
      text: `Skin: ${upDds ? 'your uploaded DDS' : 'converted DDS from step 1'} (${i.w}×${i.h} ${i.f}).${warn}`,
      tone: (warn ? 'bad' : 'ok') as 'ok' | 'bad',
    };
  })();

  async function convertPng() {
    if (!pngFile) return;
    setConvProg(0);
    setMConv({ text: 'Converting. This takes a few seconds at 4096.', tone: '' });
    try {
      const img = await loadImg(pngFile);
      const dds = await toDds(img, size, v => setConvProg(v));
      setConvDds(dds);
      const i = ddsInfo(dds)!;
      setMConv({
        text: `Done: ${i.w}×${i.h} ${i.f}, ${i.m} mipmaps, ${mb(dds.length)}. It will be used in step 3.`,
        tone: 'ok',
      });
    } catch (err) {
      const m = err instanceof Error ? err.message : String(err);
      setMConv({ text: `${m} Try the 2048 size if your device ran out of memory.`, tone: 'bad' });
    }
    setConvProg(null);
  }

  async function onPickScs(f: File | undefined) {
    if (!f) return;
    setScsName(f.name);
    setScs(null);
    try {
      const parsed = parseScs(await f.arrayBuffer());
      const dd = parsed.ents.filter(x => x.kind === 'dds').sort((a, b) => b.sz - a.sz);
      if (!dd.length) throw new Error('No DDS skin texture found in this file.');
      const choices = dd.map(x => {
        const i = ddsInfo(x.data!)!;
        return { idx: x.i, label: `DDS ${i.w}×${i.h} ${i.f} (${mb(x.sz)})` };
      });
      setScs(parsed);
      setDdsChoices(choices);
      setSkinIndex(choices[0].idx);
      const has = (k: string) => parsed.ents.some(x => x.kind === k);
      setChips([
        ['Skin DDS', true],
        ['Icon', has('png') || has('jpg')],
        ['Manifest', has('manifest')],
        ['Description', has('txt')],
      ]);
      const meta = readManifestMeta(parsed.ents.find(x => x.kind === 'manifest'));
      setName(meta.name);
      setAuthor(meta.author);
      setVer(meta.ver);
      setCred(readDescriptionText(parsed.ents.find(x => x.kind === 'txt')));
      setOutName(`${f.name.replace(/\.scs$/i, '')}_edited.scs`);
      setMScs({ text: 'Archive loaded.', tone: 'ok' });
    } catch (err) {
      setChips([]);
      setMScs({ text: (err as Error).message, tone: 'bad' });
    }
  }

  async function buildScs() {
    if (!scs || !activeDds) return;
    setBuildProg(0);
    setMBuild({ text: 'Building…', tone: '' });
    try {
      const chk = await fetch('/api/log?check=1', { method: 'POST' });
      if (!chk.ok) throw new Error('Your key is suspended or expired. Contact the admin.');
      const blob = await rebuildScs({
        scs,
        skinIndex,
        skin: activeDds,
        iconFile,
        name,
        author,
        ver,
        cred,
        onProgress: v => setBuildProg(v),
      });
      let file = outName.trim() || 'livery.scs';
      if (!/\.scs$/i.test(file)) file += '.scs';
      saveBlob(blob, file);
      fetch('/api/log', { method: 'POST' }).catch(() => {});
      setMBuild({
        text: `Done. ${file} is downloading. Put it in Documents/Euro Truck Simulator 2/mod and keep the original bus mod enabled below it.`,
        tone: 'ok',
      });
    } catch (err) {
      setMBuild({ text: err instanceof Error ? err.message : String(err), tone: 'bad' });
    }
    setBuildProg(null);
  }

  return (
    <>
      <PageHeader
        narrow
        tag="KBSI"
        title="ETS2 Livery Maker"
        subtitle="Turn a PNG into a game-ready DDS, drop it into a raw .scs bus mod, edit the name and credits, and download the repacked file."
      />
      <main className="relative mx-auto -mt-5.5 mb-10 max-w-[760px] px-4">
        <div className="absolute top-[30px] bottom-[30px] left-[31px] z-0 border-l-[3px] border-dashed border-[#9db0cb] sm:left-[35px]" />

        {[
          {
            n: 1,
            title: 'Convert PNG to DDS',
            sub: 'High quality DXT5 with a full mipmap chain, the format the game expects. Skip this step if you already have a DDS.',
            body: (
              <>
                <div className="my-2.5 flex flex-wrap items-center gap-2.5">
                  <label className="btn btn-pick">
                    Choose PNG skin
                    <input
                      className="hidden"
                      type="file"
                      accept="image/*"
                      onChange={e => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setPngFile(f);
                        setPreviewUrl(URL.createObjectURL(f));
                        setMConv({ text: '', tone: '' });
                      }}
                    />
                  </label>
                  <span className="break-all text-sm text-mut">{pngFile ? pngFile.name : 'No file chosen'}</span>
                </div>
                {previewUrl && (
                  <img src={previewUrl} alt="" className="my-2 block max-w-[150px] rounded-lg border border-line" />
                )}
                <label className="lbl" htmlFor="size">Texture size</label>
                <select id="size" className="field" value={size} onChange={e => setSize(Number(e.target.value))}>
                  <option value={4096}>4096 × 4096 (best quality, 22 MB)</option>
                  <option value={2048}>2048 × 2048 (smaller, 5.6 MB)</option>
                </select>
                <div className="my-2.5 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    className="btn btn-go"
                    disabled={!pngFile || convProg !== null}
                    onClick={convertPng}
                  >
                    Convert to DDS
                  </button>
                  {convDds && pngFile && (
                    <button
                      type="button"
                      className="btn btn-dark"
                      onClick={() => saveBlob(new Blob([convDds.buffer.slice(0) as ArrayBuffer]), `${pngFile.name.replace(/\.[^.]+$/, '') || 'skin'}.dds`)}
                    >
                      Download DDS
                    </button>
                  )}
                </div>
                {convProg !== null && <progress className="mt-2 h-2.5 w-full accent-teal" value={convProg} max={1} />}
                <p className={`mt-1.5 min-h-[20px] text-[14.5px] ${msgColor(mConv.tone)}`}>{mConv.text}</p>
              </>
            ),
          },
          {
            n: 2,
            title: 'Load your raw .scs',
            sub: 'The original skin mod. The site finds the skin texture, icon, manifest and description inside it.',
            body: (
              <>
                <div className="my-2.5 flex flex-wrap items-center gap-2.5">
                  <label className="btn btn-pick">
                    Choose .scs file
                    <input className="hidden" type="file" accept=".scs" onChange={e => onPickScs(e.target.files?.[0])} />
                  </label>
                  <span className="break-all text-sm text-mut">{scsName}</span>
                </div>
                {!!chips.length && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {chips.map(([t, ok]) => (
                      <span key={t} className="rounded-lg border border-line bg-[#eef3fa] px-2.5 py-1 text-[13.5px]">
                        {ok ? '✔' : '✖'} {t}
                      </span>
                    ))}
                  </div>
                )}
                {ddsChoices.length > 1 && (
                  <>
                    <label className="lbl" htmlFor="selSkin">Skin texture to replace (skin_30)</label>
                    <select id="selSkin" className="field" value={skinIndex} onChange={e => setSkinIndex(Number(e.target.value))}>
                      {ddsChoices.map(c => (
                        <option key={c.idx} value={c.idx}>{c.label}</option>
                      ))}
                    </select>
                  </>
                )}
                <p className={`mt-1.5 min-h-[20px] text-[14.5px] ${msgColor(mScs.tone)}`}>{mScs.text}</p>
              </>
            ),
          },
          {
            n: 3,
            title: 'Change skin, icon and credits',
            sub: 'Leave anything empty to keep it as it is.',
            body: (
              <>
                <p className={`mt-1.5 min-h-[20px] text-[14.5px] ${msgColor(skinStatus.tone)}`}>{skinStatus.text}</p>
                <div className="my-2.5 flex flex-wrap items-center gap-2.5">
                  <label className="btn btn-pick">
                    Upload your own DDS
                    <input
                      className="hidden"
                      type="file"
                      accept=".dds"
                      onChange={async e => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const d = new Uint8Array(await f.arrayBuffer());
                        if (!ddsInfo(d)) {
                          setUpDds(null);
                          setUpErr('That is not a valid DDS file.');
                        } else {
                          setUpErr(null);
                          setUpDds(d);
                        }
                      }}
                    />
                  </label>
                  <label className="btn btn-pick">
                    New icon
                    <input className="hidden" type="file" accept="image/*" onChange={e => setIconFile(e.target.files?.[0] || null)} />
                  </label>
                  <span className="break-all text-sm text-mut">{iconFile ? iconFile.name : ''}</span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="lbl" htmlFor="name">Mod name</label>
                    <input id="name" className="field" type="text" placeholder="Veera V8 SAI ORANGE By SG" value={name} onChange={e => setName(e.target.value)} />
                  </div>
                  <div>
                    <label className="lbl" htmlFor="author">Author</label>
                    <input id="author" className="field" type="text" placeholder="SG" value={author} onChange={e => setAuthor(e.target.value)} />
                  </div>
                </div>
                <label className="lbl" htmlFor="ver">Version</label>
                <input id="ver" className="field" type="text" placeholder="1.0" value={ver} onChange={e => setVer(e.target.value)} />
                <label className="lbl" htmlFor="cred">Description and credits</label>
                <textarea
                  id="cred"
                  className="field min-h-[130px] resize-y"
                  placeholder={'Skin design: SG\nConverted by: explore_nh66_buses (KBSI)'}
                  value={cred}
                  onChange={e => setCred(e.target.value)}
                />
              </>
            ),
          },
          {
            n: 4,
            title: 'Build and download',
            sub: 'Repacks the archive in the same format as the original.',
            body: (
              <>
                <label className="lbl" htmlFor="out">File name</label>
                <input id="out" className="field" type="text" value={outName} onChange={e => setOutName(e.target.value)} />
                <div className="my-2.5 flex">
                  <button
                    type="button"
                    className="btn btn-go w-full py-4 text-lg"
                    disabled={!(scs && activeDds) || buildProg !== null}
                    onClick={buildScs}
                  >
                    Build .scs
                  </button>
                </div>
                {buildProg !== null && <progress className="mt-2 h-2.5 w-full accent-teal" value={buildProg} max={1} />}
                <p className={`mt-1.5 min-h-[20px] text-[14.5px] ${msgColor(mBuild.tone)}`}>{mBuild.text}</p>
              </>
            ),
          },
        ].map(step => (
          <section
            key={step.n}
            className="card relative z-10 mb-4.5 pr-4 pb-5 pl-[62px] pt-5 sm:p-[22px] sm:pl-[70px]"
          >
            <div className="absolute top-5 left-2.5 grid h-[42px] w-[42px] place-items-center rounded-full border-4 border-bg bg-teal font-display text-[19px] font-extrabold text-white sm:left-3.5">
              {step.n}
            </div>
            <h2 className="m-0 mb-1 font-display text-[22px] font-bold leading-[1.2]">{step.title}</h2>
            <p className="m-0 mb-4 text-[15px] text-mut">{step.sub}</p>
            {step.body}
          </section>
        ))}
      </main>
      <footer className="px-4 pb-10 text-center text-[13.5px] text-mut">
        Everything runs in your browser. Your files are never uploaded.
      </footer>
    </>
  );
}
