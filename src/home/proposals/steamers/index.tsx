// Proposal C, "The steamers" (design canvas round 2, R03): the paddle steamers named in Lacus, an
// engine you drive with a telegraph dial, a race against a real Luzern -> Flüelen trip of the summer
// timetable, the steamers by year, then every lake. Facts about the boats come only from the vessel
// catalog (src/data/vessels.ts, from the operators' own fleet pages); trips from the live packages.
import { useState } from 'react';
import { StoreBadges } from '../../../components/StoreBadges';
import { guidePathIn } from '../../../i18n/i18n';
import { getDirectory } from '../../../directory';
import { allPierPlaces } from '../../../places';
import { getPiers } from '../../../piers';
import { searchHref } from '../../data';
import { LAKE_LIST, lakePhoto } from '../kit';
import { CountUp } from './CountUp';
import { EngineSchematic, Telegraph } from './Engine';
import { Fleet } from './Fleet';
import { Race } from './Race';
import { FIRST_YEAR, LAST_YEAR, NAMED_BOATS, STEAMERS, STEAMER_LAKES, andList, capitalised, inWords, recordOf } from './data';
import { useActive, useReveal } from './hooks';
import './style.css';

export default function Steamers() {
  const [v, setV] = useState(18);
  return (
    <div className="pp-steamers">
      <Intro />
      <EngineRoom v={v} setV={setV} />
      <Fleet />
      <Lakes />
      <Apps />
    </div>
  );
}

function Intro() {
  const [marqRef, marqOn] = useActive<HTMLDivElement>();
  const names = STEAMERS.map((s) => s.name).join(' · ') + ' ·';
  const perLake = andList(STEAMER_LAKES.map((l) => `${inWords(l.count)} on ${l.lakeName}`));
  return (
    <section className="pp-steamers-sec overflow-hidden bg-chalk !pb-0" aria-labelledby="pp-steamers-intro">
      <div className="pp-steamers-wrap">
        <div className="pp-steamers-ey text-[#3D6F80]">01 · The steamers</div>
        <div className="mt-6 grid grid-cols-1 items-center gap-8 md:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)] md:gap-14">
          <div className="pp-steamers-k pp-steamers-huge font-semibold">
            <CountUp value={STEAMERS.length} duration={1.1} />
          </div>
          <div>
            <h2 id="pp-steamers-intro" className="pp-steamers-k pp-steamers-h2 m-0 font-medium">
              paddle steamers have a name in Lacus, built from {FIRST_YEAR} to {LAST_YEAR}.
            </h2>
            <p className="mt-7 max-w-[560px] text-[19px] leading-[1.6] md:text-[21px]">
              {capitalised(perLake)}. Lacus searches every timetabled trip, whichever boat runs it, and shows the boat’s name where the operator publishes which boat that is.
            </p>
            <p className="mt-5 text-[14px] text-[#3D6F80]">Source: the operators’ own fleet pages ({andList(STEAMER_LAKES.map((l) => STEAMERS.find((s) => s.lakeId === l.lakeId)!.operator))}).</p>
          </div>
        </div>
      </div>
      <div className="mt-20 overflow-hidden border-y border-alpine-sky/28 py-6 md:mt-[110px]" aria-label={`The paddle steamers: ${STEAMERS.map((s) => s.name).join(', ')}`} role="img">
        <div ref={marqRef} className={`pp-steamers-marq ${marqOn ? '' : 'is-paused'}`} aria-hidden="true">
          <span>{names}</span>
          <span>{names}</span>
        </div>
      </div>
      <div className="pp-steamers-wrap pb-20 pt-5 md:pb-[100px]">
        <p className="m-0 text-[17px] text-[#3D6F80]">
          {capitalised(inWords(STEAMERS.length))} paddle steamers among {NAMED_BOATS} named boats in Lacus.
        </p>
      </div>
    </section>
  );
}

function EngineRoom({ v, setV }: { v: number; setV: (v: number) => void }) {
  const [headRef, headIn] = useReveal<HTMLHeadingElement>();
  const length = recordOf('length');
  const people = recordOf('passengers');
  const oldest = STEAMERS[0];
  const lucerne = STEAMER_LAKES.find((l) => l.lakeId === 'lake-lucerne');
  const lucerneYears = STEAMERS.filter((s) => s.lakeId === 'lake-lucerne').map((s) => s.year);
  return (
    <section className="pp-steamers-sec bg-deep-lake text-chalk" aria-labelledby="pp-steamers-engine">
      <div className="pp-steamers-wrap">
        <div className="pp-steamers-ey text-[#A9CFDA]">02 · Inside a steamer’s engine room</div>
        <h2 id="pp-steamers-engine" ref={headRef} className={`pp-steamers-k pp-steamers-giant pp-steamers-rise m-0 mt-4 font-semibold ${headIn ? 'is-in' : ''}`}>
          Full ahead.
        </h2>
        <p className="mt-8 max-w-[760px] text-[19px] leading-[1.6] md:text-[22px]">
          Steam pushes the <span className="pp-steamers-u">piston</span> along the <span className="pp-steamers-u pp-steamers-u-soft">cylinder</span>. The <span className="pp-steamers-u">connecting rod</span> turns the crank, and the crank turns the{' '}
          <span className="pp-steamers-u pp-steamers-u-sky">paddle wheel</span>. Move the engine telegraph and the wheel turns as fast as it must for that speed.
        </p>

        <div className="mt-12 grid grid-cols-1 items-stretch gap-6 md:mt-14 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-10">
          <EngineSchematic v={v} />
          <Telegraph v={v} setV={setV} />
        </div>

        <div className="mt-16 grid grid-cols-2 border-t border-chalk/18 md:mt-[72px] lg:grid-cols-4">
          {length && (
            <Fact value={<><CountUp value={length.value} decimals={1} /><span className="text-[24px]"> m</span></>}>
              {andList(length.names)}, {andList([...new Set(STEAMERS.filter((s) => length.names.includes(s.name)).map((s) => s.lakeName))])}: the longest of them.
            </Fact>
          )}
          {people && (
            <Fact value={<CountUp value={people.value} />}>
              passengers on {andList(people.names)}, the most of any.
            </Fact>
          )}
          {oldest && (
            <Fact value={<CountUp value={oldest.year} from={oldest.year - 60} grouping={false} duration={1.8} />}>
              {oldest.name}, {oldest.lakeName}: the oldest, {oldest.yearText.toLowerCase()}.
            </Fact>
          )}
          {lucerne && (
            <Fact value={<CountUp value={lucerne.count} />}>
              on Lake Lucerne, built from {Math.min(...lucerneYears)} to {Math.max(...lucerneYears)}.
            </Fact>
          )}
        </div>
        <p className="mt-5 text-[14px] text-chalk/65">From the operators’ own fleet pages.</p>

        <Race v={v} />
      </div>
    </section>
  );
}

function Fact({ value, children }: { value: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="pt-7 pr-5 md:pr-6">
      <div className="pp-steamers-k text-[44px] font-semibold leading-none md:text-[64px]">{value}</div>
      <p className="mt-2.5 text-[15px] leading-normal text-chalk/80 md:text-[16px]">{children}</p>
    </div>
  );
}

function Lakes() {
  const [headRef, headIn] = useReveal<HTMLHeadingElement>();
  const [gridRef, gridIn] = useReveal<HTMLDivElement>();
  const directory = getDirectory();
  const listOf = (lakeId: string) => directory.lakes.find((l) => l.id === lakeId)?.piers;
  const totalPiers = allPierPlaces().length;
  return (
    <section className="pp-steamers-sec bg-deep-lake text-chalk" aria-labelledby="pp-steamers-lakes">
      <div className="pp-steamers-wrap">
        <div className="pp-steamers-ey text-[#A9CFDA]">04 · Twelve lakes</div>
        <h2 id="pp-steamers-lakes" ref={headRef} className={`pp-steamers-k pp-steamers-giant pp-steamers-rise m-0 mt-4 font-semibold ${headIn ? 'is-in' : ''}`}>
          Every boat.
        </h2>
        <div className="mt-8 grid grid-cols-1 items-end gap-8 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:gap-14">
          <p className="pp-steamers-k pp-steamers-lead m-0 font-medium">The same search for every boat on {inWords(LAKE_LIST.length)} lakes, steamer or motor vessel.</p>
          <div>
            <p className="m-0 text-[18px] leading-[1.6] md:text-[19px]">
              {totalPiers} piers in one search. Timetables are refreshed three times a day, and the operators’ disruption messages are checked every hour.
            </p>
            <a className="pp-steamers-gold mt-6" href={searchHref('lake-lucerne')}>
              Search trips
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </a>
          </div>
        </div>
        <div ref={gridRef} className={`pp-steamers-tiles mt-14 md:mt-16 ${gridIn ? 'is-in' : ''}`}>
          {LAKE_LIST.map((lake, i) => {
            const list = listOf(lake.id);
            const partner = directory.lakes.find((l) => l.id !== lake.id && l.piers === list);
            const piers = `${getPiers(lake.id).length} piers${partner ? `, shared with ${partner.name.replace(/^Lake /, '')}` : ''}`;
            const steam = STEAMER_LAKES.find((l) => l.lakeId === lake.id);
            const chip = steam ? `${capitalised(inWords(steam.count))} paddle steamer${steam.count > 1 ? 's' : ''}` : '';
            return (
              <a key={lake.id} className="pp-steamers-tile" href={guidePathIn(lake.id, 'en')} style={{ transitionDelay: `${(i % 4) * 60}ms` }}>
                <img src={lakePhoto(lake.id)} alt="" loading="lazy" />
                <span className="pp-steamers-tile-text">
                  <span className="pp-steamers-k block text-[20px] font-semibold leading-[1.1] md:text-[24px]">{lake.name}</span>
                  <span className="mt-1 block text-[14px] text-chalk/82">
                    {lake.localName} · {piers}
                  </span>
                  {chip && <span className="pp-steamers-k mt-2.5 inline-block rounded-[8px] border border-chalk/40 px-2 py-0.5 text-[13px] font-medium">{chip}</span>}
                </span>
              </a>
            );
          })}
        </div>
        <p className="mt-5 text-[14px] text-chalk/70">Lake Neuchâtel and Lake Murten are one connected network and share their piers. Lake Constance includes the German and Austrian shores. Each lake opens its guide.</p>
      </div>
    </section>
  );
}

function Apps() {
  return (
    <section className="pp-steamers-sec bg-chalk !py-20 md:!py-[110px]" aria-labelledby="pp-steamers-apps">
      <div className="pp-steamers-wrap grid grid-cols-1 items-center gap-10 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:gap-14">
        <div>
          <div className="pp-steamers-ey text-[#3D6F80]">The Lacus apps</div>
          <h2 id="pp-steamers-apps" className="pp-steamers-k pp-steamers-h2 m-0 mt-4 font-semibold">
            Which boat is your trip on? Coming soon to your phone.
          </h2>
          <p className="mt-5 max-w-[620px] text-[18px] leading-[1.6] md:text-[19px]">
            Free for iPhone and Android, with no account. Every trip on twelve lakes, the boat’s name where the operator publishes it, a map of every pier and the special cruises, in the app.
          </p>
        </div>
        <div>
          <StoreBadges tone="light" />
        </div>
      </div>
    </section>
  );
}
