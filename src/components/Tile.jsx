import Icon from './Icon.jsx';
import { useHass } from '../ha/HassProvider.jsx';
import {
  accentFor,
  applianceInfo,
  applianceSummary,
  displayName,
  domainOf,
  inferIcon,
  isActive,
  isMoving,
  isOffline,
  lightCaps,
  stateText,
} from '../lib/entity.js';

const TOGGLE_DOMAINS = ['light', 'switch', 'fan', 'input_boolean', 'media_player'];

// One square device card. Tap the round icon for the quick action
// (toggle / open-close), tap the rest of the card for more controls.
export default function Tile({ item }) {
  const { entities, config, callService, openSheet } = useHass();
  const e = entities[item.entity];
  const domain = domainOf(item.entity);
  const appliance = config.appliances?.[item.entity];
  const vac = domain === 'vacuum' ? config.vacuum || {} : null;

  const name = appliance?.name || item.name || displayName(item, e, config);
  const icon = inferIcon({ ...item, icon: item.icon || appliance?.icon }, e, name);
  const accent = accentFor(icon, domain);
  const isGate = config.gate?.entity === item.entity || icon === 'gate';
  const needsConfirm = (config.confirm_on || []).includes(item.entity);
  const target = { entity_id: item.entity };

  // Defaults for ordinary devices, replaced below for appliances and the vacuum.
  let offline = isOffline(e);
  let active = isActive(e);
  let moving = isMoving(e);
  let text = stateText(e);
  let bar = domain === 'cover' && !isGate ? e?.attributes?.current_position : null;
  let opensSheet = null;

  if (appliance) {
    const info = applianceInfo(appliance, entities);
    offline = info.offline;
    active = info.highlight;
    moving = info.raw === 'run';
    text = applianceSummary(info);
    bar = info.progress;
    opensSheet = { type: 'appliance', item: { entity: item.entity, name } };
  } else if (vac) {
    const battery = entities[vac.battery];
    const pct = !isOffline(battery) && Number.isFinite(Number(battery?.state)) ? Math.round(Number(battery.state)) : null;
    text = pct != null && !offline ? `${stateText(e)} · ${pct}%` : stateText(e);
    moving = e?.state === 'cleaning';
    opensSheet = { type: 'vacuum', item: { entity: item.entity, name } };
  }

  const quick = (ev) => {
    ev.stopPropagation();
    if (offline) return;
    if (opensSheet) return openSheet(opensSheet);
    if (isGate) return openSheet({ type: 'gate', item });
    if (domain === 'cover') {
      if (moving) return callService('cover', 'stop_cover', target);
      return callService('cover', e.state === 'closed' ? 'open_cover' : 'close_cover', target);
    }
    if (needsConfirm && !active) return openSheet({ type: 'confirm', item });
    if (domain === 'script' || domain === 'scene') return callService(domain, 'turn_on', target);
    if (domain === 'button') return callService('button', 'press', target);
    if (['sensor', 'binary_sensor', 'camera'].includes(domain)) return;
    callService(TOGGLE_DOMAINS.includes(domain) ? domain : 'homeassistant', 'toggle', target);
  };

  const open = (ev) => {
    if (offline) return;
    if (opensSheet) return openSheet(opensSheet);
    if (isGate) return openSheet({ type: 'gate', item });
    if (domain === 'cover') return openSheet({ type: 'cover', item });
    if (domain === 'media_player') return openSheet({ type: 'media', item });
    if (domain === 'light' && lightCaps(e).brightness) return openSheet({ type: 'light', item });
    quick(ev);
  };

  const quickLabel = opensSheet
    ? `Open ${name}`
    : domain === 'cover'
      ? moving
        ? `Stop ${name}`
        : e?.state === 'closed'
          ? `Open ${name}`
          : `Close ${name}`
      : `Toggle ${name}`;

  return (
    <div
      role="button"
      tabIndex={0}
      className={`tile${active ? ' on' : ''}${offline ? ' offline' : ''}${moving ? ' moving' : ''}`}
      style={{ '--accent': accent }}
      onClick={open}
      onKeyDown={(ev) => ev.key === 'Enter' && open(ev)}
    >
      <div className="tile-top">
        <button className="tile-icon" onClick={quick} aria-label={quickLabel} disabled={offline}>
          <Icon name={icon} />
        </button>
        {domain === 'cover' && !isGate && !offline && (
          <span className="tile-hint" aria-hidden="true">
            <Icon name={moving ? 'stop' : e?.state === 'closed' ? 'up' : 'down'} size={16} />
          </span>
        )}
      </div>
      <div className="tile-text">
        <div className="tile-name">{name}</div>
        <div className="tile-state">
          {offline && <Icon name="wifioff" size={13} />}
          {text}
        </div>
      </div>
      {typeof bar === 'number' && (
        <div className={`tile-bar${appliance ? ' progress-bar' : ''}`} aria-hidden="true">
          <span style={{ width: `${bar}%` }} />
        </div>
      )}
    </div>
  );
}
