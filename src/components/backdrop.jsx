import { useEffect, useState } from 'react';
import { useHass } from '../ha/HassProvider.jsx';

export const BACKGROUNDS = [
  ['aurora', 'Aurora'],
  ['ocean', 'Ocean'],
  ['forest', 'Forest'],
  ['sunset', 'Sunset'],
  ['rose', 'Rose'],
  ['graphite', 'Graphite'],
  ['black', 'Black'],
  ['time', 'Time of day'],
];

// Follows the real sun when Home Assistant knows where it is, else the clock.
export function timeOfDay(sun, now = new Date()) {
  const up = sun?.attributes?.elevation;
  if (typeof up === 'number') {
    if (up > 10) return 'day';
    if (up > -6) return sun.attributes.rising ? 'dawn' : 'dusk';
    return 'night';
  }
  const h = now.getHours();
  if (h >= 6 && h < 9) return 'dawn';
  if (h >= 9 && h < 16) return 'day';
  if (h >= 16 && h < 19) return 'dusk';
  return 'night';
}

export default function Backdrop() {
  const hass = useHass();
  const choice = hass?.prefs?.background || 'aurora';
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 60000);
    return () => clearInterval(t);
  }, []);
  const look = choice === 'time' ? timeOfDay(hass.entities?.['sun.sun']) : choice;
  return (
    <div className="backdrop" data-bg={look} aria-hidden="true">
      <span className="blob b1" />
      <span className="blob b2" />
      <span className="blob b3" />
    </div>
  );
}
