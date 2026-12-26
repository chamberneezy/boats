// A lake's true shape (OpenStreetMap water mask) with one pier marked and the day's boats on it,
// framed on the lake's piers (the relief files keep a wide margin of land around the water).
import { lakeMaskStyle, project, type LakeShape } from '../kit';
import type { Boat, Focus } from './data';


interface Props {
  shape: LakeShape;
  focus: Focus;
  lat: number;
  lon: number;
  pierName: string;
  boats: Boat[];
  size: 'panel' | 'inset';
  label: string;
}

const pct = (v: number) => `${(v * 100).toFixed(3)}%`;

export function LakeMap({ shape, focus, lat, lon, pierName, boats, size, label }: Props) {
  const fw = focus.x1 - focus.x0;
  const fh = focus.y1 - focus.y0;
  const ratio = (fw * shape.W) / (fh * shape.H);
  const pier = project(shape, lat, lon);
  const side = (pier.x - focus.x0) / fw > 0.6 ? 'start' : 'end';
  return (
    <div className={`obb-map obb-map--${size}`} role="img" aria-label={label}>
      <div className="obb-map-view" style={{ aspectRatio: String(ratio), ['--r' as string]: ratio }}>
        <div className="obb-map-frame" style={{ width: pct(1 / fw), height: pct(1 / fh), left: pct(-focus.x0 / fw), top: pct(-focus.y0 / fh) }}>
          <div className="obb-map-water" style={{ ...lakeMaskStyle(shape), aspectRatio: undefined }} />
          {boats.map((boat) => (
            <span key={boat.id} className={`obb-boat${boat.heading ? ' is-heading' : ''}`} style={{ left: pct(boat.x), top: pct(boat.y) }} />
          ))}
          <span className="obb-pier" style={{ left: pct(pier.x), top: pct(pier.y) }}>
            <span className="obb-pier-ring" />
          </span>
          {size === 'panel' && (
            <span className={`obb-pier-name obb-pier-name--${side}`} style={{ left: pct(pier.x), top: pct(pier.y) }}>
              {pierName}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
