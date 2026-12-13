// Hand-drawn line icons (24x24). Add your own by adding a key below.
const P = {
  home: <><path d="M3.5 10.5 12 3.5l8.5 7" /><path d="M5.5 9v11h13V9" /><path d="M10 20v-5.5h4V20" /></>,
  rooms: <><rect x="3.5" y="3.5" width="7" height="7" rx="2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2" /><rect x="13.5" y="13.5" width="7" height="7" rx="2" /></>,
  camera: <><rect x="2.5" y="6" width="13" height="12" rx="2.5" /><path d="m15.5 10.5 6-3.5v10l-6-3.5" /></>,
  bolt: <path d="M13 2.5 4.5 13.5h7l-1 8 8.5-11h-7z" />,
  settings: <><path d="M4 6.5h9M17 6.5h3M4 12h3M11 12h9M4 17.5h11M19 17.5h1" /><circle cx="15" cy="6.5" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="17" cy="17.5" r="2" /></>,
  bulb: <><path d="M9.5 18h5M10.5 21h3" /><path d="M12 3a6 6 0 0 0-3.7 10.7c.8.6 1.2 1.4 1.2 2.3v.5h5V16c0-.9.4-1.7 1.2-2.3A6 6 0 0 0 12 3z" /></>,
  strip: <><path d="M3 16.5c3.5-7 7.5 1.5 11-3.5 2-3 4-4 7-3.5" /><circle cx="6.5" cy="13" r="1" /><circle cx="10.5" cy="14.5" r="1" /><circle cx="14.5" cy="12" r="1" /><circle cx="18.5" cy="9.8" r="1" /></>,
  plug: <><circle cx="12" cy="12" r="8.5" /><circle cx="9" cy="12" r="1.2" /><circle cx="15" cy="12" r="1.2" /></>,
  power: <><path d="M12 3v8.5" /><path d="M6.3 6.8a8 8 0 1 0 11.4 0" /></>,
  blinds: <><path d="M3.5 3.5h17" /><path d="M5 3.5v10.5h14V3.5M5 7h14M5 10.5h14" /><path d="M12 14v3.5" /><circle cx="12" cy="19.3" r="1.6" /></>,
  awning: <><path d="M3 4.5h18" /><path d="M4.5 4.5 3 10.5h18l-1.5-6" /><path d="M3 10.5a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" /><path d="M4 13.5v6M20 13.5v6" /></>,
  gate: <><path d="M3 20V5.5M21 20V5.5" /><path d="M3 9h18M3 16h18" /><path d="M7.5 9v7M12 9v7M16.5 9v7" /></>,
  tv: <><rect x="2.5" y="4.5" width="19" height="12.5" rx="2" /><path d="M8.5 20.5h7M12 17v3.5" /></>,
  speaker: <><rect x="2" y="9" width="20" height="6" rx="3" /><circle cx="7" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="17" cy="12" r="1" /></>,
  receiver: <><rect x="2.5" y="6.5" width="19" height="11" rx="2" /><circle cx="16.5" cy="12" r="2.6" /><path d="M6 10.2h5M6 13.5h3" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  flame: <path d="M12 2.8c.4 3.4 5 5.4 5 10.4a5 5 0 0 1-10 0c0-2.6 1.4-4.1 2.7-5.2.1 1.8.9 3 2.1 3.3-.6-3 0-5.9.2-8.5z" />,
  car: <><path d="M3.5 13.5 5.5 8h13l2 5.5V18h-17z" /><path d="M3.5 13.5h17" /><circle cx="7.5" cy="16" r="1" /><circle cx="16.5" cy="16" r="1" /><path d="M5 18v1.5M19 18v1.5" /></>,
  tree: <><path d="M12 2.5 6.5 10h3l-4 6h13l-4-6h3z" /><path d="M12 16v5.5" /></>,
  film: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7.5 4v16M16.5 4v16M3 9h4.5M3 15h4.5M16.5 9H21M16.5 15H21" /></>,
  moon: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />,
  sunrise: <><path d="M3 18.5h18" /><path d="M7 18.5a5 5 0 0 1 10 0" /><path d="M12 3v6M9.5 5.5 12 3l2.5 2.5" /><path d="M4.5 13l1.5 1M19.5 13 18 14" /></>,
  leave: <><path d="M13.5 3.5H6v17h7.5" /><path d="M10 12h11M17 8l4 4-4 4" /></>,
  sparkle: <path d="M12 3c.6 4.3 2.7 6.4 7 7-4.3.6-6.4 2.7-7 7-.6-4.3-2.7-6.4-7-7 4.3-.6 6.4-2.7 7-7z" />,
  volume: <><path d="M4 9.5h3.5L12.5 5.5v13l-5-4H4z" /><path d="M16 9a4.5 4.5 0 0 1 0 6M18.8 6.5a8 8 0 0 1 0 11" /></>,
  mute: <><path d="M4 9.5h3.5L12.5 5.5v13l-5-4H4z" /><path d="m16.5 9.5 5 5M21.5 9.5l-5 5" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  up: <path d="m6 15 6-6 6 6" />,
  down: <path d="m6 9 6 6 6-6" />,
  left: <path d="m15 6-6 6 6 6" />,
  right: <path d="m9 6 6 6-6 6" />,
  stop: <rect x="6.5" y="6.5" width="11" height="11" rx="2.5" />,
  playpause: <><path d="M4.5 5.5v13l8-6.5z" /><path d="M16 6v12M20 6v12" /></>,
  back: <><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></>,
  edit: <><path d="M4 20h4L19.5 8.5a2.8 2.8 0 0 0-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></>,
  cloud: <path d="M7 18.5a4.5 4.5 0 0 1-.4-9 6 6 0 0 1 11.6 1.6A3.8 3.8 0 0 1 17.5 18.500z" />,
  snow: <path d="M12 3v18M4.2 7.500l15.600 9M19.800 7.500l-15.600 9" />,
  bell: <><path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15z" /><path d="M10 21h4" /></>,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="m5 12.5 4.5 4.5L19 7" />,
  copy: <><rect x="8.5" y="8.5" width="12" height="12" rx="2.5" /><path d="M15.5 8.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.5h3.5" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.4-4.4" /></>,
  battery: <><rect x="2.5" y="7" width="17" height="10" rx="2.5" /><path d="M22 10.5v3" /></>,
  tower: <><path d="m8 21.5 4-19 4 19" /><path d="M5.5 7.5h13M6.5 12.5h11M9.6 7.5l5 5M14.4 7.5l-5 5" /></>,
  gauge: <><path d="M3.8 17.5a9 9 0 1 1 16.4 0" /><path d="m12 14 4-4.5" /></>,
  dot: <circle cx="12" cy="12" r="4" />,
  vacuum: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="3" /><path d="M8 5.5h8" /></>,
  dishwasher: <><rect x="4" y="2.5" width="16" height="19" rx="2.5" /><path d="M4 7h16" /><circle cx="8" cy="4.8" r=".6" /><circle cx="10.5" cy="4.8" r=".6" /><path d="M8 13c1.3-1.4 2.7 1.4 4 0s2.7 1.4 4 0" /><path d="M8 16.5c1.3-1.4 2.7 1.4 4 0s2.7 1.4 4 0" /></>,
  dryer: <><rect x="4" y="2.5" width="16" height="19" rx="2.5" /><path d="M4 7h16" /><circle cx="8" cy="4.8" r=".6" /><circle cx="12" cy="14" r="4.5" /><path d="M10.2 13.2c.9-.8 1.8.8 2.7 0M10.2 15.4c.9-.8 1.8.8 2.7 0" /></>,
  door: <><path d="M5 21V3.5h11V21" /><path d="M3 21h16" /><circle cx="13.3" cy="12.5" r=".8" /></>,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3.5 2" /></>,
  pin: <><path d="M12 21.5s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z" /><circle cx="12" cy="10.5" r="2.3" /></>,
  play: <path d="M7 4.5v15l12-7.5z" />,
  pause: <path d="M8 5v14M16 5v14" />,
  dock: <><path d="M4 20.5h16" /><path d="M6 20.5V9l6-4.5L18 9v11.5" /><path d="M10 20.5v-5h4v5" /></>,
  fan: <><circle cx="12" cy="12" r="1.6" /><path d="M12 10.4c0-3 .5-6.4 3-6.4 2.3 0 2.2 3.6-1.6 6.6M13.6 12c3 0 6.4.5 6.4 3 0 2.3-3.6 2.2-6.6-1.6M12 13.6c0 3-.5 6.4-3 6.4-2.3 0-2.2-3.6 1.6-6.6M10.4 12c-3 0-6.4-.5-6.4-3 0-2.3 3.6-2.2 6.6 1.6" /></>,
  drop: <path d="M12 3.2s-6 6.6-6 11a6 6 0 0 0 12 0c0-4.4-6-11-6-11z" />,
  alert: <><path d="M12 3.5 2.5 20h19z" /><path d="M12 10v4.5M12 17.3v.2" /></>,
  desk: <><path d="M2.5 10.5h19" /><path d="M4.5 10.5V20M19.5 10.5V20M14 10.5V16h5.5" /><rect x="8" y="3.5" width="8" height="5" rx="1" /></>,
  gamepad: <><path d="M7 8h10a4.5 4.5 0 0 1 4.4 5.4l-.8 3.8a2.3 2.3 0 0 1-4 1L14.8 16H9.2l-1.8 2.2a2.3 2.3 0 0 1-4-1l-.8-3.8A4.5 4.5 0 0 1 7 8z" /><path d="M8 11v3M6.5 12.5h3" /><circle cx="15.5" cy="11.5" r=".7" /><circle cx="17" cy="13.5" r=".7" /></>,
  sofa: <><path d="M4.5 11V8.5a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3V11" /><path d="M2.5 13.5a2 2 0 0 1 4 0v2h11v-2a2 2 0 0 1 4 0V18h-19z" /><path d="M5 18v2M19 18v2" /></>,
  bed: <><path d="M3 19V6" /><path d="M3 13.5h18V19" /><path d="M21 13.5a4 4 0 0 0-4-4h-6.5v4" /><circle cx="6.8" cy="10.8" r="1.8" /></>,
  dining: <><path d="M7 3v7.5M5 3v5a2 2 0 0 0 4 0V3M7 10.5V21" /><path d="M17 21V3c-2 1-3.2 3.5-3.2 7.5H17" /></>,
  stairs: <path d="M3 20.5h5v-5h5v-5h5v-5h3" />,
  expand: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  input: <><path d="M3 12h11.5M11 8l4 4-4 4" /><path d="M15 4h3.5A2.5 2.5 0 0 1 21 6.5v11a2.5 2.5 0 0 1-2.5 2.5H15" /></>,
  wifioff: <><path d="m3 3 18 18" /><path d="M9 16.5a4.5 4.5 0 0 1 6 0" /><path d="M5.5 12.5A9.5 9.5 0 0 1 10 10M14.5 10.2a9.5 9.5 0 0 1 4 2.3" /></>,
  palette: <><path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.8 0-1.3-1.1-1.7-1.1-2.9 0-1.1.9-1.8 2-1.8H17a4 4 0 0 0 4-4C21 6.4 17 3 12 3z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10" cy="7" r="1" /><circle cx="15" cy="7.5" r="1" /></>,
};

export default function Icon({ name, size = 22, className, style }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
    >
      {P[name] || P.power}
    </svg>
  );
}
