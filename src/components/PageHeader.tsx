interface Props {
  tag: string;
  title: string;
  subtitle: string;
  narrow?: boolean;
}

export function PageHeader({ tag, title, subtitle, narrow }: Props) {
  return (
    <header className={`bg-ink text-white ${narrow ? 'px-5 pt-10 pb-11' : 'px-5 py-7.5'}`}>
      <div className={`mx-auto ${narrow ? 'max-w-[760px]' : 'max-w-[900px]'}`}>
        <span className="mb-2.5 inline-block rounded-full bg-amb px-3 py-0.5 text-sm font-semibold text-ink">
          {tag}
        </span>
        <h1 className="m-0 mb-1.5 font-display text-[clamp(26px,5vw,38px)] font-extrabold leading-[1.1]">
          {title}
        </h1>
        <p className="m-0 max-w-[52ch] text-[#b9c6da]">{subtitle}</p>
      </div>
    </header>
  );
}
