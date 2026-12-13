// Small helpers for reading Home Assistant entities.

export const domainOf = (id) => id.split('.')[0];

// config entries can be "light.x" or { "entity": "light.x", "name": "...", "icon": "..." }
export const normalizeItem = (item) => (typeof item === 'string' ? { entity: item } : item);

export function displayName(item, entity, config) {
  return item.name || config?.names?.[item.entity] || entity?.attributes?.friendly_name || item.entity;
}

export const isOffline = (e) => !e || e.state === 'unavailable' || e.state === 'unknown';

export function isActive(e) {
  if (isOffline(e)) return false;
  const d = domainOf(e.entity_id);
  if (d === 'media_player') return !['off', 'standby'].includes(e.state);
  if (d === 'cover') return e.state !== 'closed';
  if (d === 'script') return e.state === 'on';
  if (d === 'vacuum') return ['cleaning', 'returning'].includes(e.state);
  return e.state === 'on';
}

export const isMoving = (e) => e?.state === 'opening' || e?.state === 'closing';

export function lightCaps(e) {
  const modes = e?.attributes?.supported_color_modes || [];
  return {
    brightness: modes.some((m) => m !== 'onoff'),
    color: modes.some((m) => ['hs', 'rgb', 'rgbw', 'rgbww', 'xy'].includes(m)),
    temp: modes.includes('color_temp'),
    effects: e?.attributes?.effect_list || [],
  };
}

export const coverHasPosition = (e) => typeof e?.attributes?.current_position === 'number' && (e.attributes.supported_features & 4) !== 0;

export const brightnessPct = (e) => (e?.attributes?.brightness != null ? Math.round((e.attributes.brightness / 255) * 100) : null);

export function stateText(e) {
  if (!e) return 'Not found';
  if (e.state === 'unavailable') return 'Offline';
  if (e.state === 'unknown') return 'Unknown';
  const d = domainOf(e.entity_id);
  const a = e.attributes;

  switch (d) {
    case 'light': {
      if (e.state !== 'on') return 'Off';
      const pct = brightnessPct(e);
      return pct != null ? `${pct}%` : 'On';
    }
    case 'cover': {
      if (e.state === 'opening') return 'Opening…';
      if (e.state === 'closing') return 'Closing…';
      if (e.state === 'closed') return 'Closed';
      const pos = a.current_position;
      if (typeof pos === 'number' && pos < 100) return `${pos}% open`;
      return 'Open';
    }
    case 'media_player': {
      if (e.state === 'off' || e.state === 'standby') return 'Off';
      if (e.state === 'playing' && a.media_title) return a.media_title;
      return a.source || (e.state === 'playing' ? 'Playing' : 'On');
    }
    case 'sensor':
      return `${formatNumber(e.state)}${a.unit_of_measurement ? ' ' + a.unit_of_measurement : ''}`;
    case 'vacuum':
      return VACUUM_STATES[e.state] || pretty(e.state);
    case 'binary_sensor':
      return e.state === 'on' ? 'Detected' : 'Clear';
    case 'script':
      return e.state === 'on' ? 'Running…' : '';
    default:
      return e.state === 'on' ? 'On' : e.state === 'off' ? 'Off' : e.state;
  }
}

export function formatNumber(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return value;
  if (Math.abs(n) >= 100) return String(Math.round(n));
  return String(Math.round(n * 10) / 10);
}

// Power in watts, whatever unit the sensor reports.
export function watts(e) {
  if (isOffline(e)) return null;
  const n = Number(e.state);
  if (!Number.isFinite(n)) return null;
  const unit = (e.attributes?.unit_of_measurement || 'W').toLowerCase();
  if (unit === 'kw') return n * 1000;
  if (unit === 'mw') return n * 1e6;
  return n;
}

export function formatPower(w) {
  if (w == null) return '—';
  const abs = Math.abs(w);
  if (abs >= 1000) return `${(w / 1000).toFixed(abs >= 10000 ? 0 : 1)} kW`;
  return `${Math.round(w)} W`;
}

export function kwh(e) {
  if (isOffline(e)) return null;
  const n = Number(e.state);
  if (!Number.isFinite(n)) return null;
  const unit = (e.attributes?.unit_of_measurement || 'kWh').toLowerCase();
  if (unit === 'wh') return n / 1000;
  if (unit === 'mwh') return n * 1000;
  return n;
}

export const formatKwh = (v) => (v == null ? '—' : `${v < 10 ? v.toFixed(2) : v.toFixed(1)} kWh`);

// Picks an icon from the domain, device class and name (Slovenian names too).
const LIGHT_WORDS = /luč|luc|light|lamp|razsvet/;

export function inferIcon(item, e, name) {
  if (item.icon) return item.icon;
  const d = domainOf(item.entity);
  const n = (name || '').toLowerCase();
  const dc = e?.attributes?.device_class;

  if (d === 'vacuum') return 'vacuum';
  if (d === 'light' || (d === 'switch' && LIGHT_WORDS.test(n))) {
    if (/strip|govee|led/.test(n)) return 'strip';
    if (/vrt|garden/.test(n)) return 'tree';
    return 'bulb';
  }
  if (/sauna/.test(n)) return 'flame';
  if (/carport|garaž|garaz/.test(n)) return 'car';
  if (d === 'cover') {
    if (dc === 'awning' || /awning|tenda|markiz/.test(n)) return 'awning';
    if (dc === 'gate' || dc === 'garage' || /gate|vrata|dvoriš|dvoris/.test(n)) return 'gate';
    return 'blinds';
  }
  if (d === 'media_player') {
    if (dc === 'tv' || /\btv\b|bravia|televiz/.test(n)) return 'tv';
    if (dc === 'receiver' || /yamaha|receiver|rx-v/.test(n)) return 'receiver';
    return 'speaker';
  }
  if (d === 'camera') return 'camera';
  if (d === 'switch') {
    if (/vtičnic|vticnic|socket|plug/.test(n)) return 'plug';
    return 'power';
  }
  if (d === 'sensor') return 'gauge';
  if (d === 'binary_sensor') return 'dot';
  if (d === 'script' || d === 'scene') return 'sparkle';
  return 'power';
}

// Lights that are really Sonoff relays show up as switch.*, so count them too.
export function isLightLike(id, e, name) {
  const d = domainOf(id);
  if (d === 'light') return true;
  return d === 'switch' && ['bulb', 'tree', 'strip'].includes(inferIcon({ entity: id }, e, name));
}

// Accent colour for an "on" tile.
export function accentFor(icon, domain) {
  if (icon === 'flame') return 'var(--red)';
  if (icon === 'gate' || icon === 'car') return 'var(--orange)';
  if (icon === 'vacuum' || icon === 'dishwasher' || icon === 'dryer') return 'var(--cyan)';
  if (domain === 'cover') return 'var(--blue)';
  if (domain === 'media_player') return 'var(--purple)';
  if (domain === 'light' || icon === 'bulb' || icon === 'strip' || icon === 'tree') return 'var(--amber)';
  if (icon === 'plug') return 'var(--green)';
  return 'var(--green)';
}

// Groups Dahua-style "camera.x_main" + "camera.x_sub" into one camera.
export function cameraList(config, entities) {
  if (config.cameras?.length) {
    return config.cameras.map((c) => {
      const item = normalizeItem(c);
      return { name: item.name, still: item.entity, live: item.live || item.entity };
    });
  }
  const groups = {};
  for (const id of Object.keys(entities).filter((x) => x.startsWith('camera.')).sort()) {
    const m = /^camera\.(.+?)(?:_(main|sub)(?:_?stream)?)?$/.exec(id);
    const base = m[1];
    const kind = m[2];
    groups[base] = groups[base] || {};
    if (kind === 'sub') groups[base].sub = id;
    else if (kind === 'main') groups[base].main = id;
    else groups[base].only = id;
  }
  return Object.entries(groups).map(([base, g]) => {
    const still = g.sub || g.only || g.main;
    const live = g.main || g.only || g.sub;
    const fname = entities[live]?.attributes?.friendly_name || base;
    return { name: fname.replace(/\s+(main|sub)(\s*stream)?$/i, ''), still, live };
  });
}

// "returning_home" -> "Returning home"
export function pretty(value) {
  if (value == null) return '';
  const t = String(value).replace(/_/g, ' ').trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const VACUUM_STATES = {
  cleaning: 'Cleaning',
  docked: 'Docked',
  returning: 'Going home',
  idle: 'Idle',
  paused: 'Paused',
  error: 'Needs help',
};

// ---------- Home Connect appliances (dishwasher, dryer) ----------

const APPLIANCE_STATES = {
  inactive: 'Off',
  ready: 'Ready',
  delayedstart: 'Starts later',
  run: 'Running',
  pause: 'Paused',
  actionrequired: 'Needs attention',
  finished: 'Finished',
  error: 'Error',
  aborting: 'Stopping…',
};
export const APPLIANCE_BUSY = ['run', 'pause', 'delayedstart', 'actionrequired'];

// Minutes until an ISO timestamp, or null.
export function minutesUntil(iso) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  return Math.max(0, Math.round((t - Date.now()) / 60000));
}

export const clockTime = (iso) => {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : null;
};

// "dishcare_dishwasher_program_eco_50" -> "Eco 50"
export function programName(e) {
  if (isOffline(e)) return null;
  const m = /_program_(.+)$/.exec(e.state);
  return pretty(m ? m[1] : e.state);
}

// Everything an appliance tile or sheet needs, from the ids in config.json.
export function applianceInfo(app, entities) {
  const state = entities[app.state];
  const raw = isOffline(state) ? null : state.state;
  const busy = APPLIANCE_BUSY.includes(raw);
  const progressE = entities[app.progress];
  const progress = busy && !isOffline(progressE) && Number.isFinite(Number(progressE.state)) ? Math.round(Number(progressE.state)) : null;
  const finishIso = busy ? entities[app.finish]?.state : null;
  const left = finishIso ? minutesUntil(finishIso) : null;
  const door = entities[app.door];
  return {
    raw,
    offline: isOffline(state),
    busy,
    highlight: busy || raw === 'finished',
    label: raw ? APPLIANCE_STATES[raw] || pretty(raw) : isOffline(state) ? 'Offline' : 'Unknown',
    progress,
    left,
    doneAt: finishIso ? clockTime(finishIso) : null,
    program: app.program ? programName(entities[app.program]) : null,
    door: isOffline(door) ? null : pretty(door.state),
    powerOn: entities[app.power]?.state === 'on',
  };
}

export function applianceSummary(info) {
  if (info.raw === 'run') {
    const parts = [];
    if (info.progress != null) parts.push(`${info.progress}%`);
    if (info.left != null) parts.push(info.left >= 60 ? `${Math.floor(info.left / 60)} h ${info.left % 60} min left` : `${info.left} min left`);
    return parts.length ? parts.join(' · ') : 'Running';
  }
  if (info.raw === 'delayedstart' && info.doneAt) return `Done at ${info.doneAt}`;
  return info.label;
}
