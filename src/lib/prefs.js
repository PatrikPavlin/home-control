// What you change inside the app (favourites, rooms, scenes, background,
// camera groups). It is saved on your Home Assistant login, so the phone and
// the Mac show the same thing, with a copy in this browser as a fallback.
// config.json stays as the starting point; anything you haven't changed comes
// from there.
import { domainOf, inferIcon, normalizeItem } from './entity.js';

const KEY = 'home_control';
const localKey = (mode) => `homeControl.prefs.${mode}`;

function readLocal(mode) {
  try {
    return JSON.parse(localStorage.getItem(localKey(mode))) || null;
  } catch {
    return null;
  }
}

export async function loadPrefs(api) {
  try {
    const res = await api.send({ type: 'frontend/get_user_data', key: KEY });
    if (res?.value) return res.value;
  } catch {
    /* older Home Assistant or a bad connection: use the local copy */
  }
  return readLocal(api.mode) || {};
}

export async function savePrefs(api, prefs) {
  try {
    localStorage.setItem(localKey(api.mode), JSON.stringify(prefs));
  } catch {
    /* private mode */
  }
  await api.send({ type: 'frontend/set_user_data', key: KEY, value: prefs });
}

// Picks up SolarEdge sensors by itself while config.json has none.
export function detectSolar(entityIds) {
  const find = (re) => entityIds.find((id) => id.startsWith('sensor.') && re.test(id)) || '';
  return {
    solar_power: find(/solar.*(current_power|ac_power)$/),
    solar_today: find(/solar.*(energy_today|production_today)$/),
  };
}

export function applyPrefs(base, prefs, solar) {
  if (!base) return base;
  const energy = base.energy ? { ...base.energy } : undefined;
  if (energy) {
    for (const k of ['solar_power', 'solar_today']) if (!energy[k] && solar[k]) energy[k] = solar[k];
  }
  return {
    ...base,
    energy,
    favourites: prefs.favourites ?? base.favourites,
    rooms: prefs.rooms ?? base.rooms,
  };
}

// Things a scene or an "add device" list must never switch: the gate, doors,
// locks, alarms, and anything that only "presses" something.
export function isProtected(id, e, config) {
  if (id === config.gate?.entity || id === config.gate?.impulse) return true;
  const d = domainOf(id);
  if (['button', 'input_button', 'lock', 'alarm_control_panel', 'script', 'scene'].includes(d)) return true;
  if (d === 'cover') {
    if (['gate', 'garage', 'door'].includes(e?.attributes?.device_class)) return true;
    return inferIcon({ entity: id }, e, e?.attributes?.friendly_name || id) === 'gate';
  }
  return /open_door|gate_|_gate|impulse|zapornica/.test(id);
}

export const ACTIONS = {
  light: [
    ['off', 'Turn off'],
    ['on', 'Turn on'],
    ['dim', 'Dim to 30%'],
  ],
  switch: [
    ['off', 'Turn off'],
    ['on', 'Turn on'],
  ],
  fan: [
    ['off', 'Turn off'],
    ['on', 'Turn on'],
  ],
  input_boolean: [
    ['off', 'Turn off'],
    ['on', 'Turn on'],
  ],
  media_player: [
    ['off', 'Turn off'],
    ['on', 'Turn on'],
  ],
  cover: [
    ['close', 'Close'],
    ['open', 'Open'],
  ],
  vacuum: [
    ['start', 'Start cleaning'],
    ['dock', 'Send home'],
  ],
};

// The four starting scenes, built from your rooms. All can be changed.
export function starterScenes(config) {
  const rooms = config.rooms || [];
  const ids = (filter) => [...new Set(rooms.filter(filter).flatMap((r) => (r.entities || []).map((x) => normalizeItem(x).entity)))];
  const name = (id) => config.names?.[id] || id;
  const isLight = (id) => domainOf(id) === 'light' || (domainOf(id) === 'switch' && /light|lamp|luc|luč|strip/i.test(`${id} ${name(id)}`));
  const isBlind = (id) => domainOf(id) === 'cover' && !isProtected(id, undefined, config) && !/awning|tenda|markiz/i.test(`${id} ${name(id)}`);
  const inside = ids((r) => !/outside|zunaj|vrt/i.test(r.name));
  const living = ids((r) => /living|dnevn|dining/i.test(r.name));
  const media = ids(() => true).filter((id) => domainOf(id) === 'media_player');
  const act = (list, what) => list.map((entity) => ({ entity, do: what }));
  const tv = ids((r) => /living|dnevn/i.test(r.name)).find((id) => domainOf(id) === 'media_player' && /tv|bravia/i.test(`${id} ${name(id)}`));
  return [
    {
      id: 'movie',
      name: 'Movie night',
      icon: 'film',
      actions: [...act(living.filter(isLight), 'off'), ...act(living.filter(isBlind), 'close'), ...(tv ? [{ entity: tv, do: 'on' }] : [])],
    },
    { id: 'morning', name: 'Good morning', icon: 'sunrise', actions: act(inside.filter(isBlind), 'open') },
    {
      id: 'night',
      name: 'Good night',
      icon: 'moon',
      actions: [...act(inside.filter(isLight), 'off'), ...act(inside.filter(isBlind), 'close'), ...act(media, 'off')],
    },
    { id: 'leave', name: 'Leaving home', icon: 'leave', actions: [...act(inside.filter(isLight), 'off'), ...act(media, 'off')] },
  ];
}

// Runs a scene and reports how many devices couldn't be reached.
export async function runScene(scene, { entities, config, callService }) {
  const calls = new Map();
  let skipped = 0;
  for (const a of scene.actions) {
    const e = entities[a.entity];
    if (isProtected(a.entity, e, config)) continue;
    if (!e || e.state === 'unavailable') {
      skipped += 1;
      continue;
    }
    const d = domainOf(a.entity);
    let call;
    if (d === 'cover') call = ['cover', a.do === 'open' ? 'open_cover' : 'close_cover'];
    else if (d === 'vacuum') call = ['vacuum', a.do === 'start' ? 'start' : 'return_to_base'];
    else if (a.do === 'dim') call = ['light', 'turn_on', { brightness_pct: 30 }];
    else call = [d, a.do === 'on' ? 'turn_on' : 'turn_off'];
    const key = JSON.stringify(call);
    if (!calls.has(key)) calls.set(key, { call, ids: [] });
    calls.get(key).ids.push(a.entity);
  }
  let ok = true;
  for (const { call, ids } of calls.values()) {
    const [domain, service, data] = call;
    ok = (await callService(domain, service, { entity_id: ids, ...data })) && ok;
  }
  return { ok, skipped };
}
