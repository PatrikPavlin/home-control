import { useEffect, useMemo, useState } from 'react';
import Icon from './Icon.jsx';
import { Sheet } from './controls.jsx';
import { SceneEditor } from './editors.jsx';
import { useHass } from '../ha/HassProvider.jsx';
import { runScene, starterScenes } from '../lib/prefs.js';
import { computeFlow } from '../lib/energy.js';
import { displayName, domainOf, formatKwh, formatPower, kwh, pretty } from '../lib/entity.js';

export function Scenes() {
  const hass = useHass();
  const { config, prefs, entities, callService, showToast } = hass;
  const [fired, setFired] = useState(null);
  const [editing, setEditing] = useState(false);
  const mine = prefs.scenes ?? starterScenes(config);
  // Scenes made in Home Assistant and listed in config.json still work.
  const fromHa = (config.scenes || []).map((s) => ({ id: s.entity, name: s.name, icon: s.icon || 'sparkle', entity: s.entity }));

  const run = async (s) => {
    if (!s.entity && !s.actions.length) return setEditing(true);
    setFired(s.id);
    setTimeout(() => setFired(null), 1500);
    if (s.entity) return callService(domainOf(s.entity), 'turn_on', { entity_id: s.entity });
    const { ok, skipped } = await runScene(s, hass);
    if (ok) showToast(skipped ? `${s.name}: done, ${skipped} offline` : `${s.name}: done`);
  };

  return (
    <section className="section">
      <div className="section-head">
        <h2>Scenes</h2>
        <button className="link-btn" onClick={() => setEditing(true)}>
          Edit
        </button>
      </div>
      <div className="scene-row">
        {[...mine, ...fromHa].map((s) => (
          <button key={s.id} className={`scene${fired === s.id ? ' fired' : ''}`} onClick={() => run(s)} disabled={s.entity && !entities[s.entity]}>
            <span className="scene-icon">
              <Icon name={fired === s.id ? 'check' : s.icon} />
            </span>
            <span className="scene-name">{s.name}</span>
          </button>
        ))}
      </div>
      {editing && <SceneEditor onClose={() => setEditing(false)} />}
    </section>
  );
}

// ---------- weather and solar ----------

const WEATHER = {
  sunny: ['Sunny', 'sun'],
  'clear-night': ['Clear', 'moon'],
  cloudy: ['Cloudy', 'cloud'],
  partlycloudy: ['Partly cloudy', 'cloud'],
  rainy: ['Rain', 'drop'],
  pouring: ['Heavy rain', 'drop'],
  snowy: ['Snow', 'snow'],
  'snowy-rainy': ['Sleet', 'snow'],
  fog: ['Fog', 'cloud'],
  lightning: ['Thunder', 'bolt'],
  'lightning-rainy': ['Thunderstorm', 'bolt'],
  windy: ['Windy', 'cloud'],
};

function useForecast(id) {
  const { api } = useHass();
  const [today, setToday] = useState(null);
  useEffect(() => {
    if (!id || !api.callServiceWithResponse) return;
    let alive = true;
    const load = () =>
      api
        .callServiceWithResponse('weather', 'get_forecasts', { type: 'daily' }, { entity_id: id })
        .then((res) => alive && setToday(res?.[id]?.forecast?.[0] || null))
        .catch(() => {});
    load();
    const t = setInterval(load, 30 * 60000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [api, id]);
  return today;
}

export function InfoCard({ go }) {
  const { config, entities } = useHass();
  const id = entities['weather.forecast_home'] ? 'weather.forecast_home' : Object.keys(entities).find((x) => x.startsWith('weather.'));
  const w = entities[id];
  const today = useForecast(id);
  const flow = config.energy ? computeFlow(config.energy, entities) : null;
  const produced = flow?.hasSolar ? kwh(entities[config.energy.solar_today]) : null;
  const [label, icon] = WEATHER[w?.state] || [pretty(w?.state || ''), 'cloud'];

  return (
    <div className="info-card">
      {w && w.state !== 'unavailable' && (
        <div className="card info-half">
          <Icon name={icon} size={30} style={{ color: 'var(--cyan)' }} />
          <div>
            <div className="info-value">{w.attributes.temperature != null ? `${Math.round(w.attributes.temperature)}°` : '—'}</div>
            <div className="info-label">{label}</div>
            {today && (
              <div className="info-label">
                {today.templow != null ? `${Math.round(today.templow)}° to ` : ''}
                {Math.round(today.temperature)}°
              </div>
            )}
          </div>
        </div>
      )}
      <button className="card info-half" onClick={() => go('energy')}>
        <Icon name="sun" size={30} style={{ color: 'var(--yellow)' }} />
        <div>
          <div className="info-value">{flow?.hasSolar ? formatPower(flow.solar) : '—'}</div>
          <div className="info-label">{flow?.hasSolar ? 'Solar now' : 'Solar not added yet'}</div>
          {produced != null && <div className="info-label">{formatKwh(produced)} today</div>}
        </div>
      </button>
    </div>
  );
}

// ---------- recent activity ----------

// The gate and every door station Home Assistant knows about.
function activitySources(config, entities) {
  const list = [];
  if (config.gate?.entity && entities[config.gate.entity]) list.push({ id: config.gate.entity, kind: 'gate' });
  for (const id of Object.keys(entities)) {
    const m = /^button\.(.+)_open_door$/.exec(id);
    if (!m) continue;
    list.push({ id, kind: 'door' });
    const bell = `binary_sensor.${m[1]}_button_pressed`;
    if (entities[bell]) list.push({ id: bell, kind: 'bell' });
  }
  return list;
}

export function eventsFrom(history, sources, since) {
  const events = [];
  for (const { id, kind } of sources) {
    let prev = null;
    const seen = new Set();
    for (const point of history?.[id] || []) {
      const state = point.s;
      const at = (point.lu || point.lc) * 1000;
      if (state === 'unavailable' || state === 'unknown') continue;
      if (kind === 'door') {
        // a button's state is the moment it was last pressed
        const pressed = Date.parse(state);
        if (pressed >= since && !seen.has(state)) events.push({ at: pressed, text: 'Small door opened', icon: 'door' });
        seen.add(state);
      } else if (kind === 'bell') {
        if (state === 'on' && prev === 'off') events.push({ at, text: 'Doorbell rang', icon: 'bell' });
      } else if (prev && prev !== state) {
        if (prev === 'closed' && (state === 'open' || state === 'opening')) events.push({ at, text: 'Gate opened', icon: 'gate' });
        if (state === 'closed') events.push({ at, text: 'Gate closed', icon: 'gate' });
      }
      prev = state;
    }
  }
  return events.sort((a, b) => b.at - a.at);
}

const when = (at) => {
  const d = new Date(at);
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString('en-GB', { weekday: 'short' })} ${time}`;
};

function Rows({ events }) {
  return (
    <div className="card rows">
      {events.map((ev, i) => (
        <div className="row activity-row" key={`${ev.at}-${i}`}>
          <Icon name={ev.icon} size={18} />
          <span className="row-name">{ev.text}</span>
          <span className="muted small">{when(ev.at)}</span>
        </div>
      ))}
    </div>
  );
}

export function Activity() {
  const { api, config, entities } = useHass();
  const sources = useMemo(() => activitySources(config, entities), [config, Object.keys(entities).length]);
  const fingerprint = sources.map((s) => entities[s.id]?.state).join('|');
  const [events, setEvents] = useState(null);
  const [all, setAll] = useState(false);

  useEffect(() => {
    if (!sources.length) return;
    let alive = true;
    const load = () => {
      const since = Date.now() - 48 * 3600 * 1000;
      api
        .send({
          type: 'history/history_during_period',
          start_time: new Date(since).toISOString(),
          entity_ids: sources.map((s) => s.id),
          minimal_response: true,
          no_attributes: true,
          significant_changes_only: false,
        })
        .then((res) => alive && setEvents(eventsFrom(res, sources, since)))
        .catch(() => alive && setEvents([]));
    };
    const soon = setTimeout(load, 1200); // give the recorder a moment after a change
    const t = setInterval(load, 60000);
    return () => {
      alive = false;
      clearTimeout(soon);
      clearInterval(t);
    };
  }, [api, sources, fingerprint]);

  if (!sources.length || !events) return null;
  return (
    <section className="section">
      <div className="section-head">
        <h2>Recent activity</h2>
        {events.length > 4 && (
          <button className="link-btn" onClick={() => setAll(true)}>
            Show all
          </button>
        )}
      </div>
      {events.length ? <Rows events={events.slice(0, 4)} /> : <p className="muted small">Nothing in the last two days.</p>}
      {all && (
        <Sheet title="Activity" subtitle="Last two days" icon="clock" accent="var(--blue)" onClose={() => setAll(false)}>
          <Rows events={events.slice(0, 100)} />
        </Sheet>
      )}
    </section>
  );
}
