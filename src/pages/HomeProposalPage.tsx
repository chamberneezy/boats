// /preview/home and /preview/home/<id>: the Home design proposals, each with the real hero above and
// the real footer below, so the owner can compare them on a phone and on a computer. Never indexed,
// never linked from the site.
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { HomeFooter } from '../home/HomeFooter';
import { HomeHero } from '../home/HomeHero';
import { PROPOSALS } from '../home/proposals/registry';
import '../home/home.css';
import { useDocumentTitle } from '../useDocumentTitle';

export const PREVIEW_HOME_PATH = '/preview/home';

function useNoIndex() {
  useEffect(() => {
    const tag = document.createElement('meta');
    tag.name = 'robots';
    tag.content = 'noindex, nofollow';
    document.head.appendChild(tag);
    return () => tag.remove();
  }, []);
}

export function HomeProposalIndex() {
  useNoIndex();
  useDocumentTitle('Lacus · Home proposals');
  return (
    <main className="min-h-screen bg-deep-lake px-5 py-12 text-chalk md:px-10">
      <div className="mx-auto max-w-[880px]">
        <p className="font-display text-sm uppercase tracking-[0.14em] text-alpine-sky">Lacus · Home proposals</p>
        <h1 className="mt-2 font-display text-[34px] font-semibold leading-tight md:text-[44px]">Ten new Homes, below the same hero</h1>
        <p className="mt-3 max-w-[60ch] text-chalk/75">
          Each one keeps today’s hero and footer and replaces everything between them. All of them read the live timetables. Open one, scroll, play with it; the bar at the bottom moves to the next.
        </p>
        <ol className="mt-8 grid gap-3 md:grid-cols-2">
          {PROPOSALS.map((p) => (
            <li key={p.id}>
              <Link to={`${PREVIEW_HOME_PATH}/${p.id}`} className="flex h-full gap-4 rounded-[14px] border border-chalk/15 p-4 text-chalk no-underline transition-colors hover:border-chalk/40 hover:bg-chalk/5">
                <span className="font-display text-[28px] font-semibold leading-none text-sunline-gold">{p.letter}</span>
                <span>
                  <span className="block font-display text-lg font-medium">{p.title}</span>
                  <span className="mt-1 block text-[15px] leading-snug text-chalk/70">{p.summary}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
        <p className="mt-8 text-sm text-chalk/60">
          Today’s Home, for comparison: <Link to="/" className="text-alpine-sky">lacusapp.ch</Link>
        </p>
      </div>
    </main>
  );
}

export function HomeProposalPage() {
  useNoIndex();
  const { id } = useParams();
  const at = Math.max(0, PROPOSALS.findIndex((p) => p.id === id));
  const proposal = PROPOSALS[at];
  useDocumentTitle(`Lacus · ${proposal.letter} · ${proposal.title}`);
  const Body = useMemo(() => lazy(proposal.load), [proposal]);
  const prev = PROPOSALS[(at + PROPOSALS.length - 1) % PROPOSALS.length];
  const next = PROPOSALS[(at + 1) % PROPOSALS.length];

  const body = useRef<HTMLDivElement>(null);
  const explore = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    body.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [proposal.id]);
  const [barOpen, setBarOpen] = useState(true);

  return (
    <div className="hm">
      <HomeHero onExplore={explore} />
      <main>
        <div ref={body} id="proposal">
          <Suspense fallback={<div className="min-h-[60vh] bg-surface-page" />}>
            <Body key={proposal.id} />
          </Suspense>
        </div>
        <div className="hm-wrap pb-20">
          <HomeFooter />
        </div>
      </main>

      {/* The switcher between proposals: small, at the bottom, closable. */}
      <nav aria-label="Home proposals" className="fixed inset-x-0 bottom-3 z-40 flex justify-center px-3 pointer-events-none">
        {barOpen ? (
          <div className="pointer-events-auto flex items-center gap-1 rounded-[12px] bg-deep-lake/92 p-1 text-chalk shadow-[0_8px_30px_rgba(10,30,40,0.35)] backdrop-blur-md">
            <Link to={`${PREVIEW_HOME_PATH}/${prev.id}`} aria-label={`Previous: ${prev.title}`} className="grid h-10 w-10 place-items-center rounded-[9px] text-chalk no-underline hover:bg-chalk/10">‹</Link>
            <Link to={PREVIEW_HOME_PATH} className="flex h-10 items-center gap-2 rounded-[9px] px-3 text-chalk no-underline hover:bg-chalk/10">
              <span className="font-display font-semibold text-sunline-gold">{proposal.letter}</span>
              <span className="max-w-[46vw] truncate font-display text-[15px]">{proposal.title}</span>
              <span className="text-chalk/50 text-sm tabular-nums">{at + 1}/{PROPOSALS.length}</span>
            </Link>
            <Link to={`${PREVIEW_HOME_PATH}/${next.id}`} aria-label={`Next: ${next.title}`} className="grid h-10 w-10 place-items-center rounded-[9px] text-chalk no-underline hover:bg-chalk/10">›</Link>
            <button type="button" onClick={() => setBarOpen(false)} aria-label="Hide this bar" className="grid h-10 w-8 cursor-pointer place-items-center rounded-[9px] border-0 bg-transparent text-chalk/60 hover:bg-chalk/10">×</button>
          </div>
        ) : (
          <button type="button" onClick={() => setBarOpen(true)} className="pointer-events-auto h-9 cursor-pointer rounded-[10px] border-0 bg-deep-lake/90 px-3 font-display text-sm text-chalk shadow-lg">
            {proposal.letter} · {at + 1}/{PROPOSALS.length}
          </button>
        )}
      </nav>
    </div>
  );
}
