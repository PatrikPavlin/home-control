import { Fragment, useMemo, useState } from 'react';
import Icon from '../components/Icon.jsx';
import Tile from '../components/Tile.jsx';
import { GatePanel } from '../components/sheets.jsx';
import { CameraSnapshot } from '../components/camera.jsx';
import { useHass } from '../ha/HassProvider.jsx';
import { Activity, InfoCard, Scenes } from '../components/home.jsx';
import { HomeEditor, homeSections } from '../components/editors.jsx';
import {
  applianceInfo,
  cameraList,
  displayName,
  domainOf,
  isActive,
  isLightLike,
  normalizeItem,
  stateText,
} from '../lib/entity.js';
import { computeFlow } from '../lib/energy.js';
import { formatPower } from '../lib/entity.js';

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Good night';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function Header({ title, subtitle, onSettings, onEdit }) {
  const { connected, api } = useHass();
  return (
    <header className="view-header">
      <div>
        {subtitle && <div className="view-sub">{subtitle}</div>}
        <h1>{title}</h1>
      </div>
      <div className="header-actions">
        {api?.mode === 'demo' && <span className="badge">Demo</span>}
        {!connected && <span className="badge warn">Offline</span>}
        {onEdit && (
          <button className="round-btn" onClick={onEdit} aria-label="Edit">
            <Icon name="edit" size={19} />
          </button>
        )}
        {onSettings && (
          <button className="round-btn" onClick={onSettings} aria-label="Settings">
            <Icon name="settings" size={20} />
          </button>
        )}
      </div>
    </header>
  );
}

// Every entity mentioned in config.json's favourites and rooms.
export function useConfiguredIds() {
  const { config } = useHass();
  return useMemo(() => {
    const ids = new Set();
    (config.favourites || []).forEach((f) => ids.add(normalizeItem(f).entity));
    (config.rooms || []).forEach((r) => (r.entities || []).forEach((x) => ids.add(normalizeItem(x).entity)));
    return [...ids];
  }, [config]);
}

function StatusChips({ go }) {
  const { entities, config, openSheet } = useHass();
  const ids = useConfiguredIds();
  const gateId = config.gate?.entity;
  const flow = computeFlow(config.energy, entities);

  const lightsOn = ids.filter((id) => {
    const e = entities[id];
    return isLightLike(id, e, displayName({ entity: id }, e, config)) && isActive(e);
  });
  const coversOpen = ids.filter((id) => domainOf(id) === 'cover' && id !== gateId && isActive(entities[id]));
  const mediaOn = ids.filter((id) => domainOf(id) === 'media_player' && isActive(entities[id]));

  const chips = [
    {
      key: 'lights',
      icon: 'bulb',
      color: 'var(--amber)',
      text: lightsOn.length ? `${lightsOn.length} light${lightsOn.length > 1 ? 's' : ''} on` : 'Lights off',
      onClick: () =>
        openSheet({ type: 'list', title: 'Lights on', ids: lightsOn, bulk: { domain: 'homeassistant', service: 'turn_off', label: 'Turn all off' } }),
    },
    {
      key: 'covers',
      icon: 'blinds',
      color: 'var(--blue)',
      text: coversOpen.length ? `${coversOpen.length} open` : 'All closed',
      onClick: () =>
        openSheet({ type: 'list', title: 'Open blinds', ids: coversOpen, bulk: { domain: 'cover', service: 'close_cover', label: 'Close all' } }),
    },
  ];
  if (mediaOn.length) {
    chips.push({
      key: 'media',
      icon: 'tv',
      color: 'var(--purple)',
      text: `${mediaOn.length} playing`,
      onClick: () => openSheet({ type: 'list', title: 'Media on', ids: mediaOn, bulk: { domain: 'media_player', service: 'turn_off', label: 'Turn all off' } }),
    });
  }
  // Running dishwasher / dryer, and the vacuum while it cleans.
  Object.entries(config.appliances || {}).forEach(([id, app]) => {
    const info = applianceInfo(app, entities);
    if (!info.highlight) return;
    chips.push({
      key: id,
      icon: app.icon,
      color: 'var(--cyan)',
      text: `${app.name} · ${info.raw === 'run' && info.left != null ? `${info.left} min` : info.label}`,
      onClick: () => openSheet({ type: 'appliance', item: { entity: id, name: app.name } }),
    });
  });
  const vacId = config.vacuum?.entity;
  if (vacId && isActive(entities[vacId])) {
    const name = config.vacuum.name || displayName({ entity: vacId }, entities[vacId], config);
    chips.push({
      key: 'vacuum',
      icon: 'vacuum',
      color: 'var(--cyan)',
      text: `${name} · ${stateText(entities[vacId]).toLowerCase()}`,
      onClick: () => openSheet({ type: 'vacuum', item: { entity: vacId, name } }),
    });
  }
  if (flow?.hasSolar) {
    chips.push({ key: 'solar', icon: 'sun', color: 'var(--yellow)', text: formatPower(flow.solar), onClick: () => go('energy') });
  }

  return (
    <div className="status-chips">
      {chips.map((c) => (
        <button key={c.key} className="status-chip" onClick={c.onClick}>
          <Icon name={c.icon} size={17} style={{ color: c.color }} />
          {c.text}
        </button>
      ))}
    </div>
  );
}

function GateCard() {
  const { config, entities } = useHass();
  const id = config.gate.entity;
  const e = entities[id];
  const name = displayName({ entity: id, name: config.gate.name }, e, config);
  return (
    <section className={`card gate-card ${e?.state || 'missing'}`}>
      <div className="gate-head">
        <span className="gate-icon">
          <Icon name="gate" />
        </span>
        <div>
          <div className="card-title">{name}</div>
          <div className="card-sub">{stateText(e)}</div>
        </div>
      </div>
      {e ? <GatePanel entityId={id} /> : <p className="muted small">Gate not found. Check {id} in Settings → Config check.</p>}
    </section>
  );
}

function CameraMini({ onClick }) {
  const { config, entities } = useHass();
  const cams = cameraList(config, entities);
  if (!cams.length) return null;
  const cam = cams[0];
  return (
    <button className="card cam-mini" onClick={onClick}>
      <CameraSnapshot entityId={cam.still} every={10000} />
      <div className="cam-mini-label">
        <Icon name="camera" size={16} /> {cam.name}
        {cams.length > 1 && <span className="muted"> +{cams.length - 1} more</span>}
      </div>
    </button>
  );
}

export default function HomeView({ go }) {
  const { config, prefs, user } = useHass();
  const [editing, setEditing] = useState(false);
  const favs = (config.favourites || []).map(normalizeItem);
  const first = user?.name?.split(' ')[0];
  const date = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  const parts = {
    status: () => <StatusChips go={go} />,
    scenes: () => <Scenes />,
    gate: () => config.gate?.entity && <GateCard />,
    info: () => <InfoCard go={go} />,
    favourites: () =>
      favs.length > 0 && (
        <section className="section">
          <h2>Favourites</h2>
          <div className="grid">
            {favs.map((f) => (
              <Tile key={f.entity} item={f} />
            ))}
          </div>
        </section>
      ),
    activity: () => <Activity />,
    camera: () => (
      <div className="mini-row">
        <CameraMini onClick={() => go('cameras')} />
      </div>
    ),
  };

  return (
    <div className="view">
      <Header title={first ? `${greeting()}, ${first}` : greeting()} subtitle={date} onSettings={() => go('settings')} onEdit={() => setEditing(true)} />
      {homeSections(prefs)
        .filter((s) => s.on)
        .map((s) => (
          <Fragment key={s.id}>{parts[s.id]()}</Fragment>
        ))}
      {editing && <HomeEditor onClose={() => setEditing(false)} />}
    </div>
  );
}
