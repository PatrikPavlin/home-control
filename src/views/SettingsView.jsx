import { useMemo, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Header } from './HomeView.jsx';
import { BACKGROUNDS } from '../components/backdrop.jsx';
import { useHass } from '../ha/HassProvider.jsx';
import { normalizeItem, stateText } from '../lib/entity.js';

// Every entity ID config.json refers to, so we can check they exist.
function allConfigIds(config) {
  const ids = new Set();
  const add = (x) => x && ids.add(normalizeItem(x).entity);
  (config.favourites || []).forEach(add);
  (config.rooms || []).forEach((r) => (r.entities || []).forEach(add));
  (config.scenes || []).forEach(add);
  add(config.gate?.entity);
  add(config.gate?.impulse);
  Object.entries(config.media || {}).forEach(([id, m]) => {
    add(id);
    add(m.remote);
    (m.extras || []).forEach(add);
  });
  (config.cameras || []).forEach((c) => {
    add(c);
    if (c.live) add(c.live);
  });
  Object.entries(config.appliances || {}).forEach(([id, a]) => {
    add(id);
    ['power', 'state', 'progress', 'finish', 'door', 'program', 'stop'].forEach((k) => add(a[k]));
  });
  const v = config.vacuum || {};
  ['entity', 'battery', 'status', 'room', 'area', 'time', 'error', 'dock_error', 'selected_map', 'empty_dust'].forEach((k) => add(v[k]));
  Object.values(v.maps || {}).forEach(add);
  (v.extras || []).forEach(add);
  const e = config.energy || {};
  ['solar_power', 'solar_today', 'grid_power', 'home_power', 'battery_level', 'battery_power'].forEach((k) => add(e[k]));
  (e.sockets || []).forEach((s) => [s.power, s.today, s.month].forEach(add));
  return [...ids];
}

export default function SettingsView({ go }) {
  const { api, user, config, entities, showToast, prefs, updatePrefs } = useHass();
  const [query, setQuery] = useState('');

  const missing = useMemo(() => allConfigIds(config).filter((id) => !entities[id]), [config, entities]);
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return Object.values(entities)
      .filter((e) => e.entity_id.includes(q) || (e.attributes.friendly_name || '').toLowerCase().includes(q))
      .slice(0, 60);
  }, [query, entities]);

  const copy = async (id) => {
    try {
      await navigator.clipboard.writeText(id);
      showToast(`Copied ${id}`);
    } catch {
      showToast(id);
    }
  };

  return (
    <div className="view">
      <Header title="Settings" />
      <button className="back-link" onClick={() => go('home')}>
        <Icon name="left" size={18} /> Home
      </button>

      <section className="card rows">
        <div className="row">
          <span className="row-name">
            Signed in as
            <small>{user?.name || 'Unknown'}</small>
          </span>
          <button className="small-btn" onClick={() => api.logout()}>
            <Icon name="leave" size={16} /> Log out
          </button>
        </div>
        <div className="row">
          <span className="row-name">
            Connected to
            <small>{api.mode === 'demo' ? 'Demo (fake devices)' : api.hassUrl}</small>
          </span>
        </div>
        <div className="row">
          <span className="row-name">
            Devices Home Assistant knows
            <small>{Object.keys(entities).length} entities</small>
          </span>
        </div>
      </section>

      <section className="section">
        <h2>Background</h2>
        <div className="bg-picks">
          {BACKGROUNDS.map(([id, label]) => (
            <button key={id} className={`bg-pick${(prefs.background || 'aurora') === id ? ' active' : ''}`} onClick={() => updatePrefs({ background: id })}>
              <span data-bg={id} />
              {label}
            </button>
          ))}
        </div>
        <p className="muted small">"Time of day" changes with the sun: dawn, day, dusk and night.</p>
      </section>

      <section className="section">
        <h2>Your changes</h2>
        <button
          className="big-btn wide"
          onClick={() => {
            if (!window.confirm('Go back to the rooms, favourites and scenes you started with?')) return;
            updatePrefs({ favourites: null, rooms: null, scenes: null, sections: null });
            showToast('Layout reset');
          }}
        >
          Reset rooms, favourites and scenes
        </button>
      </section>

      <section className="section">
        <h2>Config check</h2>
        <div className="card">
          {missing.length === 0 ? (
            <p className="ok-line">
              <Icon name="check" size={18} /> Every entity in config.json was found.
            </p>
          ) : (
            <>
              <p className="muted small">
                These IDs are in config.json but not in Home Assistant. Rename the entity in HA to match, or fix config.json.
              </p>
              <ul className="missing-list">
                {missing.map((id) => (
                  <li key={id}>
                    <code>{id}</code>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </section>

      <section className="section">
        <h2>Find an entity ID</h2>
        <label className="search">
          <Icon name="search" size={18} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search, e.g. sauna or blinds" autoCapitalize="off" autoCorrect="off" />
        </label>
        {results.length > 0 && (
          <div className="card rows">
            {results.map((e) => (
              <button className="row entity-row" key={e.entity_id} onClick={() => copy(e.entity_id)}>
                <span className="row-name">
                  {e.attributes.friendly_name || e.entity_id}
                  <small>
                    <code>{e.entity_id}</code> · {stateText(e)}
                  </small>
                </span>
                <Icon name="copy" size={18} />
              </button>
            ))}
          </div>
        )}
      </section>

      <p className="muted small center">Home Control 2.0 · tap the pencil on Home or Rooms to change what you see</p>
    </div>
  );
}
