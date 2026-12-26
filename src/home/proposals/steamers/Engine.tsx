// The engine room: a schematic paddle steamer engine (cylinder, piston, connecting rod, crank,
// paddle wheel) turning at the speed set on the engine telegraph beside it.
import { useRef, useState } from 'react';
import { useActive, useLoop, usePhone, useReducedMotion } from './hooks';

const V_MAX = 30;
// Telegraph positions: examples, said so under the dial.
const TELEGRAPH: [label: string, kmh: number][] = [
  ['Stop', 0],
  ['Slow', 9],
  ['Half', 18],
  ['Full', 27],
];
const WHEEL_M = 3.6; // an example wheel, said so under the dial
const rpmOf = (kmh: number) => (kmh * 1000) / 60 / (Math.PI * WHEEL_M);

const CX = 520;
const CY = 250;
const CRANK = 56;
const ROD = 210;
const SPOKES = Array.from({ length: 12 }, (_, i) => i * 30);

export function EngineSchematic({ v }: { v: number }) {
  const reduce = useReducedMotion();
  const phone = usePhone();
  const [ref, active] = useActive<HTMLDivElement>();
  const [ang, setAng] = useState(35);
  const [wave, setWave] = useState(0);
  useLoop(active && !reduce && v > 0, (dt) => {
    setAng((a) => (a + rpmOf(v) * 6 * dt) % 360);
    setWave((w) => (w + v * 4 * dt) % 100);
  });

  const a = (ang * Math.PI) / 180;
  const pinX = CX + CRANK * Math.cos(a);
  const pinY = CY + CRANK * Math.sin(a);
  const cross = pinX - Math.sqrt(ROD * ROD - (CRANK * Math.sin(a)) ** 2);
  const wavePath = (() => {
    let d = 'M0,366';
    for (let x = 0; x < 900; x += 100) d += ` Q${x + 25},358 ${x + 50},366 T${x + 100},366`;
    return `${d} L900,570 L0,570 Z`;
  })();
  const fs = phone ? 26 : 15;

  return (
    <div ref={ref} className="pp-steamers-panel">
      <svg viewBox="0 -90 760 660" role="img" aria-label={`Schematic side view of a paddle steamer's engine: cylinder, piston, connecting rod, crank and paddle wheel, ${v > 0 ? `turning at ${Math.round(rpmOf(v))} turns a minute` : 'standing still'}`} className="block h-auto w-full">
        <path d="M330,250 A190,190 0 0 1 710,250" fill="none" stroke="rgba(242,240,233,.22)" strokeWidth="3" strokeDasharray="6 8" />
        <rect x="40" y="212" width="200" height="76" rx="10" fill="rgba(242,240,233,.08)" stroke="rgba(242,240,233,.55)" strokeWidth="3" />
        <line x1="250" y1="238" x2="390" y2="238" stroke="rgba(242,240,233,.35)" strokeWidth="3" />
        <line x1="250" y1="262" x2="390" y2="262" stroke="rgba(242,240,233,.35)" strokeWidth="3" />
        <line x1={cross - 150} y1="250" x2={cross} y2="250" stroke="#F2F0E9" strokeWidth="6" />
        <rect x={cross - 159} y="218" width="18" height="64" rx="3" fill="#F2F0E9" />
        <rect x={cross - 13} y="240" width="26" height="20" rx="3" fill="#F2F0E9" />
        <g transform={`translate(${CX} ${CY}) rotate(${ang.toFixed(2)})`}>
          <circle r="150" fill="none" stroke="#A9CFDA" strokeWidth="6" />
          <circle r="118" fill="none" stroke="#A9CFDA" strokeWidth="3" opacity=".7" />
          {SPOKES.map((deg) => (
            <g key={deg} transform={`rotate(${deg})`}>
              <line x1="0" y1="-22" x2="0" y2="-150" stroke="#A9CFDA" strokeWidth="4" />
              <rect x="-9" y="-176" width="18" height="50" rx="2" fill="#4A90A4" stroke="#A9CFDA" strokeWidth="2" />
            </g>
          ))}
          <circle r="26" fill="#1D4459" stroke="#F2F0E9" strokeWidth="4" />
          <line x1="0" y1="0" x2={CRANK} y2="0" stroke="#F2F0E9" strokeWidth="14" strokeLinecap="round" />
          <circle cx={CRANK} cy="0" r="9" fill="#F2F0E9" />
        </g>
        <line x1={cross} y1="250" x2={pinX} y2={pinY} stroke="#F2F0E9" strokeWidth="9" strokeLinecap="round" />
        <path d={wavePath} transform={`translate(${-wave} 0)`} fill="rgba(22,56,74,.72)" />
        <line x1="0" y1="366" x2="760" y2="366" stroke="rgba(169,207,218,.5)" strokeWidth="1.5" strokeDasharray="4 6" />
        <g fontFamily="Kanit, sans-serif" fontSize={fs} fill="rgba(242,240,233,.88)">
          <text x="40" y={212 - fs * 0.8}>Cylinder</text>
          <text x="40" y={288 + fs * 1.6}>{phone ? 'Piston' : 'Piston, moving with the crank'}</text>
          <text x={phone ? 248 : 262} y={phone ? 160 : 200}>{phone ? 'Rod' : 'Connecting rod'}</text>
          <text x="748" y={phone ? -50 : 34} fill="#A9CFDA" textAnchor="end">Paddle wheel</text>
          <text x="20" y={366 + fs * 1.7} fill="#A9CFDA">Water line</text>
          <text x="20" y="548" fill="rgba(242,240,233,.62)">Schematic, not to scale</text>
        </g>
      </svg>
    </div>
  );
}

/** The engine telegraph: a dial you can drag, four positions and a fine slider. */
export function Telegraph({ v, setV }: { v: number; setV: (v: number) => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const needle = -90 + (180 * v) / V_MAX;

  const fromPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * 368 - 34 - 150;
    const y = ((e.clientY - box.top) / box.height) * 178 - 6 - 150;
    let deg = (Math.atan2(x, -y) * 180) / Math.PI; // 0 = up, -90 = left, 90 = right
    if (y > 0) deg = x < 0 ? -90 : 90;
    deg = Math.max(-90, Math.min(90, deg));
    setV(Math.round((((deg + 90) / 180) * V_MAX) * 2) / 2);
  };

  return (
    <div className="pp-steamers-panel flex flex-col p-6 md:p-7">
      <div className="pp-steamers-ey text-[#A9CFDA]">Engine telegraph</div>
      <svg
        ref={svg}
        viewBox="-34 -6 368 178"
        aria-hidden="true"
        className="pp-steamers-dial mx-auto mt-3 block w-full max-w-[340px]"
        onPointerDown={(e) => {
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          fromPointer(e);
        }}
        onPointerMove={(e) => dragging.current && fromPointer(e)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        <path d="M30,150 A120,120 0 0 1 270,150" fill="none" stroke="rgba(242,240,233,.3)" strokeWidth="14" strokeLinecap="round" />
        {TELEGRAPH.map(([label, kmh]) => {
          const phi = ((-90 + (180 * kmh) / V_MAX) * Math.PI) / 180;
          const tick = { x1: 150 + 112 * Math.sin(phi), y1: 150 - 112 * Math.cos(phi), x2: 150 + 128 * Math.sin(phi), y2: 150 - 128 * Math.cos(phi) };
          const tx = 150 + 140 * Math.sin(phi);
          const ty = 150 - 140 * Math.cos(phi) + 5;
          const anchor = Math.abs(Math.sin(phi)) < 0.2 ? 'middle' : phi < 0 ? 'end' : 'start';
          return (
            <g key={label}>
              <line {...tick} stroke="rgba(242,240,233,.7)" strokeWidth="3" />
              <text x={tx} y={ty} textAnchor={anchor} fontFamily="Kanit, sans-serif" fontSize="15" fill={v === kmh ? '#F2F0E9' : 'rgba(242,240,233,.7)'}>
                {label}
              </text>
            </g>
          );
        })}
        <g className="pp-steamers-needle" style={{ transform: `rotate(${needle}deg)` }}>
          <line x1="150" y1="150" x2="150" y2="44" stroke="#F2F0E9" strokeWidth="5" strokeLinecap="round" />
        </g>
        <circle cx="150" cy="150" r="11" fill="#F2F0E9" />
      </svg>
      <div className="mt-4 grid grid-cols-4 gap-2">
        {TELEGRAPH.map(([label, kmh]) => (
          <button key={label} type="button" className="pp-steamers-tel" aria-pressed={v === kmh} onClick={() => setV(kmh)}>
            {label}
          </button>
        ))}
      </div>
      <label htmlFor="pp-steamers-speed" className="mt-5 mb-1 block text-[15px] text-chalk/80">
        Engine speed
      </label>
      <input
        id="pp-steamers-speed"
        className="pp-steamers-range"
        type="range"
        min={0}
        max={V_MAX}
        step={0.5}
        value={v}
        onChange={(e) => setV(+e.target.value)}
        aria-valuetext={`${v.toFixed(1)} kilometres per hour`}
      />
      <div className="mt-3 flex items-baseline gap-2.5">
        <span className="pp-steamers-k text-[72px] font-semibold leading-none tracking-[-0.02em] md:text-[88px]">{v.toFixed(1)}</span>
        <span className="pp-steamers-k text-[22px] font-medium">km/h</span>
      </div>
      <p className="mt-3 text-[17px] leading-normal">
        Wheel: <b className="pp-steamers-k font-semibold">{Math.round(rpmOf(v))}</b> turns a minute
      </p>
      <p className="mt-1.5 text-[14px] leading-normal text-chalk/72">
        For an example wheel {WHEEL_M.toLocaleString('en-GB')} m across, if it did not slip. The telegraph’s speeds are examples too. Drag the dial, tap a position or use the slider.
      </p>
    </div>
  );
}
