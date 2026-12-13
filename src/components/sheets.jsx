import { useEffect, useState } from 'react';
import Icon from './Icon.jsx';
import { Chips, HoldButton, Sheet, Slider, Toggle } from './controls.jsx';
import { useHass } from '../ha/HassProvider.jsx';
import {
  accentFor,
  applianceInfo,
  brightnessPct,
  coverHasPosition,
  displayName,
  domainOf,
  inferIcon,
  isActive,
  isMoving,
  isOffline,
  lightCaps,
  pretty,
  stateText,
} from '../lib/entity.js';

const COLORS = [
  [255, 59, 48],
  [255, 149, 0],
  [255, 214, 10],
  [52, 199, 89],
  [90, 200, 250],
  [10, 132, 255],
  [191, 90, 242],
  [255, 55, 95],
];
const TEMPS = [
  { k: 2700, label: 'Warm', css: '#ffc98a' },
  { k: 4000, label: 'Neutral', css: '#fff1dc' },
  { k: 6500, label: 'Cool', css: '#dceaff' },
];

function useItem(item) {
  const { entities, config } = useHass();
  const e = entities[item.entity];
  const name = displayName(item, e, config);
  const icon = inferIcon(item, e, name);
  return { e, name, icon, accent: accentFor(icon, domainOf(item.entity)) };
}

function LightSheet({ item, onClose }) {
  const { callService } = useHass();
  const { e, name, icon, accent } = useItem(item);
  const caps = lightCaps(e);
  const on = e?.state === 'on';
  const target = { entity_id: item.entity };
  const pct = on ? (brightnessPct(e) ?? 100) : 0;

  return (
    <Sheet title={name} subtitle={stateText(e)} icon={icon} accent={accent} onClose={onClose}>
      <div className="sheet-center">
        <Slider
          value={pct}
          ariaLabel={`${name} brightness`}
          color="linear-gradient(to top, #ffb340, #ffe08a)"
          onCommit={(v) => (v === 0 ? callService('light', 'turn_off', target) : callService('light', 'turn_on', { ...target, brightness_pct: v }))}
        />
        <button className={`power-btn${on ? ' on' : ''}`} onClick={() => callService('light', 'toggle', target)}>
          <Icon name="power" /> {on ? 'Turn off' : 'Turn on'}
        </button>
      </div>

      {caps.temp && (
        <section className="sheet-section">
          <h3>White</h3>
          <div className="swatches">
            {TEMPS.map((t) => (
              <button
                key={t.k}
                className="swatch"
                style={{ background: t.css }}
                aria-label={t.label}
                onClick={() => callService('light', 'turn_on', { ...target, color_temp_kelvin: t.k })}
              />
            ))}
          </div>
        </section>
      )}

      {caps.color && (
        <section className="sheet-section">
          <h3>Colour</h3>
          <div className="swatches">
            {COLORS.map((c) => (
              <button
                key={c.join()}
                className={`swatch${e?.attributes?.rgb_color?.join() === c.join() ? ' active' : ''}`}
                style={{ background: `rgb(${c.join(',')})` }}
                aria-label={`Colour rgb ${c.join(' ')}`}
                onClick={() => callService('light', 'turn_on', { ...target, rgb_color: c })}
              />
            ))}
          </div>
        </section>
      )}

      {caps.effects.length > 0 && (
        <section className="sheet-section">
          <h3>Scenes</h3>
          <Chips
            options={caps.effects}
            value={e?.attributes?.effect}
            ariaLabel="Light scenes"
            onSelect={(fx) => callService('light', 'turn_on', { ...target, effect: fx })}
          />
        </section>
      )}
    </Sheet>
  );
}

function CoverSheet({ item, onClose }) {
  const { callService } = useHass();
  const { e, name, icon, accent } = useItem(item);
  const target = { entity_id: item.entity };
  const hasPos = coverHasPosition(e);

  return (
    <Sheet title={name} subtitle={stateText(e)} icon={icon} accent={accent} onClose={onClose}>
      <div className="sheet-center">
        {hasPos && (
          <Slider
            value={e.attributes.current_position}
            ariaLabel={`${name} position`}
            color="linear-gradient(to top, #2f7cf6, #7cc8ff)"
            label={(v) => (v === 0 ? 'Closed' : v === 100 ? 'Open' : `${v}%`)}
            onCommit={(v) => callService('cover', 'set_cover_position', { ...target, position: v })}
          />
        )}
        <div className="btn-row">
          <button className="big-btn" onClick={() => callService('cover', 'open_cover', target)}>
            <Icon name="up" /> Open
          </button>
          <button className="big-btn" onClick={() => callService('cover', 'stop_cover', target)}>
            <Icon name="stop" /> Stop
          </button>
          <button className="big-btn" onClick={() => callService('cover', 'close_cover', target)}>
            <Icon name="down" /> Close
          </button>
        </div>
      </div>
    </Sheet>
  );
}

function ExtraControl({ id, prefix = /^(JBL Bar 1000|Roborock S7)\s*/i }) {
  const { entities, callService } = useHass();
  const e = entities[id];
  if (!e) return null;
  const d = domainOf(id);
  const name = pretty((e.attributes.friendly_name || id).replace(prefix, ''));
  if (d === 'switch' || d === 'input_boolean') {
    return (
      <div className="row">
        <span>{name}</span>
        <Toggle checked={e.state === 'on'} label={name} onChange={() => callService(d, 'toggle', { entity_id: id })} />
      </div>
    );
  }
  if (d === 'select' || d === 'input_select') {
    return (
      <div className="row column">
        <span>{name}</span>
        <Chips
          options={e.attributes.options || []}
          value={e.state}
          ariaLabel={name}
          labelOf={pretty}
          onSelect={(o) => callService(d, 'select_option', { entity_id: id, option: o })}
        />
      </div>
    );
  }
  if (d === 'button') {
    return (
      <div className="row">
        <span>{name}</span>
        <button className="small-btn" onClick={() => callService('button', 'press', { entity_id: id })}>
          Press
        </button>
      </div>
    );
  }
  return null;
}

function Remote({ remoteId }) {
  const { callService, config } = useHass();
  // Android TV Remote names. Change them in config.json "remote_commands" for other TVs.
  const cmd = { up: 'DPAD_UP', down: 'DPAD_DOWN', left: 'DPAD_LEFT', right: 'DPAD_RIGHT', ok: 'DPAD_CENTER', back: 'BACK', home: 'HOME', ...config.remote_commands };
  const send = (key) => callService('remote', 'send_command', { entity_id: remoteId, command: cmd[key] });
  return (
    <div className="remote">
      <div className="dpad">
        <button className="dpad-up" onClick={() => send('up')} aria-label="Up"><Icon name="up" /></button>
        <button className="dpad-left" onClick={() => send('left')} aria-label="Left"><Icon name="left" /></button>
        <button className="dpad-ok" onClick={() => send('ok')}>OK</button>
        <button className="dpad-right" onClick={() => send('right')} aria-label="Right"><Icon name="right" /></button>
        <button className="dpad-down" onClick={() => send('down')} aria-label="Down"><Icon name="down" /></button>
      </div>
      <div className="remote-row">
        <button className="small-btn" onClick={() => send('back')}><Icon name="back" size={18} /> Back</button>
        <button className="small-btn" onClick={() => send('home')}><Icon name="home" size={18} /> Home</button>
      </div>
    </div>
  );
}

function MediaSheet({ item, onClose }) {
  const { callService, config, entities } = useHass();
  const { e, name, icon, accent } = useItem(item);
  const a = e?.attributes || {};
  const on = isActive(e);
  const target = { entity_id: item.entity };
  const extra = config.media?.[item.entity] || {};
  const volume = Math.round((a.volume_level ?? 0) * 100);
  // The Android TV entity has no input list, so inputs can come from the Sony Bravia entity.
  const inputsId = extra.inputs_from && entities[extra.inputs_from]?.attributes?.source_list?.length ? extra.inputs_from : item.entity;
  const inputs = entities[inputsId]?.attributes || {};

  return (
    <Sheet title={name} subtitle={stateText(e)} icon={icon} accent={accent} onClose={onClose}>
      <button className={`power-btn wide${on ? ' on' : ''}`} style={{ '--accent': accent }} onClick={() => callService('media_player', 'toggle', target)}>
        <Icon name="power" /> {on ? 'Turn off' : 'Turn on'}
      </button>

      {on && (
        <>
          {a.media_title && (
            <div className="now-playing">
              <div className="np-title">{a.media_title}</div>
              {a.media_artist && <div className="np-artist">{a.media_artist}</div>}
            </div>
          )}

          <section className="sheet-section">
            <h3>Volume</h3>
            <div className="volume-row">
              <button
                className="round-btn"
                aria-label={a.is_volume_muted ? 'Unmute' : 'Mute'}
                onClick={() => callService('media_player', 'volume_mute', { ...target, is_volume_muted: !a.is_volume_muted })}
              >
                <Icon name={a.is_volume_muted ? 'mute' : 'volume'} size={18} />
              </button>
              <Slider
                vertical={false}
                value={a.is_volume_muted ? 0 : volume}
                ariaLabel={`${name} volume`}
                color="linear-gradient(to right, #8e5cf7, #c99bff)"
                onCommit={(v) => callService('media_player', 'volume_set', { ...target, volume_level: v / 100 })}
              />
            </div>
            <div className="btn-row">
              <button className="big-btn" onClick={() => callService('media_player', 'volume_down', target)} aria-label="Volume down"><Icon name="minus" /></button>
              <button className="big-btn" onClick={() => callService('media_player', 'media_play_pause', target)} aria-label="Play or pause"><Icon name="playpause" /></button>
              <button className="big-btn" onClick={() => callService('media_player', 'volume_up', target)} aria-label="Volume up"><Icon name="plus" /></button>
            </div>
          </section>

          {extra.remote && (
            <section className="sheet-section">
              <h3>Remote</h3>
              <Remote remoteId={extra.remote} />
            </section>
          )}

          {inputs.source_list?.length > 0 && (
            <section className="sheet-section">
              <h3>Input</h3>
              <Chips
                options={inputs.source_list}
                value={inputs.source}
                ariaLabel="Input"
                onSelect={(src) => callService('media_player', 'select_source', { entity_id: inputsId, source: src })}
              />
            </section>
          )}

          {a.sound_mode_list?.length > 0 && (
            <section className="sheet-section">
              <h3>Sound mode</h3>
              <Chips
                options={a.sound_mode_list}
                value={a.sound_mode}
                ariaLabel="Sound mode"
                onSelect={(s) => callService('media_player', 'select_sound_mode', { ...target, sound_mode: s })}
              />
            </section>
          )}

          {extra.extras?.length > 0 && (
            <section className="sheet-section">
              <h3>Sound</h3>
              <div className="rows">
                {extra.extras.map((id) => (
                  <ExtraControl key={id} id={id} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </Sheet>
  );
}

// Gate controls, used both on the Home screen card and in its sheet.
// Hörmann gates on homee work by impulse: one press opens, the next stops,
// the next closes. If config.json has gate.impulse, the cover only shows the
// state and every move is sent as an impulse.
const supports = (e, bit) => ((e?.attributes?.supported_features || 0) & bit) !== 0;

export function GatePanel({ entityId, noun }) {
  const { entities, callService, config } = useHass();
  const e = entities[entityId];
  const d = domainOf(entityId);
  const target = { entity_id: entityId };
  const impulseId = config.gate?.entity === entityId ? config.gate.impulse : null;

  if (isOffline(e)) return <p className="muted">The gate is offline. Check the homee Brain is powered and on Wi-Fi.</p>;

  const pressImpulse = (id) => {
    const dom = domainOf(id);
    if (dom === 'button') return callService('button', 'press', { entity_id: id });
    if (dom === 'script' || dom === 'scene') return callService(dom, 'turn_on', { entity_id: id });
    return callService(dom, 'turn_on', { entity_id: id });
  };

  if (d !== 'cover') {
    // The gate itself is a button or switch: one action does open / stop / close.
    return <HoldButton label="Hold to move gate" icon="gate" onConfirm={() => pressImpulse(entityId)} />;
  }

  const moving = isMoving(e);
  const closed = e.state === 'closed';

  if (impulseId) {
    const missing = !entities[impulseId];
    return (
      <>
        <HoldButton
          label={`Hold to ${moving ? 'stop' : closed ? 'open' : 'close'}${noun ? ` ${noun}` : ''}`}
          icon={moving ? 'stop' : closed ? 'up' : 'down'}
          disabled={missing}
          onConfirm={() => pressImpulse(impulseId)}
        />
        {missing && <p className="muted small">The impulse entity {impulseId} wasn't found. Check it in Settings → Config check.</p>}
      </>
    );
  }

  // Plain cover: use whatever it supports (open/close, or position).
  const canOpenClose = supports(e, 1) && supports(e, 2);
  const canPosition = supports(e, 4);
  if (!canOpenClose && !canPosition) {
    return (
      <p className="muted small">
        This gate can't be opened through {entityId}. Add its impulse entity to config.json as "impulse" under "gate".
      </p>
    );
  }
  if (moving && supports(e, 8)) {
    return (
      <button className="big-btn stop-btn" onClick={() => callService('cover', 'stop_cover', target)}>
        <Icon name="stop" /> Stop gate
      </button>
    );
  }
  const move = (open) =>
    canOpenClose
      ? callService('cover', open ? 'open_cover' : 'close_cover', target)
      : callService('cover', 'set_cover_position', { ...target, position: open ? 100 : 0 });
  return <HoldButton label={closed ? 'Hold to open' : 'Hold to close'} icon={closed ? 'up' : 'down'} onConfirm={() => move(closed)} />;
}

function GateSheet({ item, onClose }) {
  const { e, name } = useItem(item);
  return (
    <Sheet title={name} icon="gate" accent="var(--orange)" onClose={onClose}>
      <div className="gate-sheet">
        <div className={`gate-state ${e?.state || ''}`}>{stateText(e)}</div>
        <GatePanel entityId={item.entity} />
        <p className="muted small">Only move the gate when you can see it, or be sure nobody is in the way.</p>
      </div>
    </Sheet>
  );
}

function ConfirmSheet({ item, onClose }) {
  const { callService } = useHass();
  const { name, icon, accent } = useItem(item);
  const d = domainOf(item.entity);
  return (
    <Sheet title={`Turn on ${name}?`} icon={icon} accent={accent} onClose={onClose}>
      <div className="gate-sheet">
        {icon === 'flame' && <p className="muted">Check that nothing is on or near the heater before turning it on from far away.</p>}
        <HoldButton
          label={`Hold to turn on`}
          icon="power"
          color={accent}
          onConfirm={async () => {
            await callService(d, 'turn_on', { entity_id: item.entity });
            setTimeout(onClose, 600);
          }}
        />
      </div>
    </Sheet>
  );
}

// "3 lights on" style list with an all-off button.
function ListSheet({ title, ids, bulk, onClose }) {
  const { entities, config, callService } = useHass();
  return (
    <Sheet title={title} onClose={onClose}>
      {ids.length === 0 && <p className="muted">Nothing here right now.</p>}
      <div className="rows">
        {ids.map((id) => {
          const e = entities[id];
          const item = { entity: id };
          const name = displayName(item, e, config);
          return (
            <div className="row" key={id}>
              <span className="row-icon" style={{ color: accentFor(inferIcon(item, e, name), domainOf(id)) }}>
                <Icon name={inferIcon(item, e, name)} size={20} />
              </span>
              <span className="row-name">
                {name}
                <small>{stateText(e)}</small>
              </span>
              {domainOf(id) === 'cover' ? (
                <button className="small-btn" onClick={() => callService('cover', 'close_cover', { entity_id: id })}>
                  Close
                </button>
              ) : (
                <Toggle checked={isActive(e)} label={name} onChange={() => callService(domainOf(id), 'toggle', { entity_id: id })} />
              )}
            </div>
          );
        })}
      </div>
      {bulk && ids.length > 1 && (
        <button className="power-btn wide" onClick={() => callService(bulk.domain, bulk.service, { entity_id: ids })}>
          {bulk.label}
        </button>
      )}
    </Sheet>
  );
}

// Tap the rooms to clean. Names come from the Roborock app (through Home
// Assistant), for the floor that is selected on the robot.
function VacuumRooms({ entityId, floor }) {
  const { api, callService } = useHass();
  const [rooms, setRooms] = useState(null); // null = not known (yet)
  const [picked, setPicked] = useState([]);

  useEffect(() => {
    let alive = true;
    setRooms(null);
    setPicked([]);
    api
      .callServiceWithResponse('roborock', 'get_maps', {}, { entity_id: entityId })
      .then((res) => {
        const maps = res?.[entityId]?.maps || [];
        const map = maps.find((m) => m.name === floor) || (maps.length === 1 ? maps[0] : null);
        if (alive && map) setRooms(Object.entries(map.rooms || {}).map(([id, name]) => ({ id: Number(id), name })));
      })
      .catch(() => {}); // not a Roborock, or it can't list rooms: show nothing
    return () => {
      alive = false;
    };
  }, [api, entityId, floor]);

  if (!rooms) return null;

  const toggle = (id) => setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id]));
  const clean = async () => {
    const ok = await callService('vacuum', 'send_command', { entity_id: entityId, command: 'app_segment_clean', params: picked });
    if (ok) setPicked([]);
  };

  return (
    <section className="sheet-section">
      <h3>Clean rooms{floor ? ` · ${floor}` : ''}</h3>
      {rooms.length === 0 ? (
        <p className="muted small">No rooms found. Name your rooms in the Roborock app to pick them here.</p>
      ) : (
        <>
          <div className="chips" role="group" aria-label="Rooms to clean">
            {rooms.map((r) => (
              <button key={r.id} role="checkbox" aria-checked={picked.includes(r.id)} className={`chip${picked.includes(r.id) ? ' active' : ''}`} onClick={() => toggle(r.id)}>
                {r.name}
              </button>
            ))}
          </div>
          <button className="power-btn wide" disabled={picked.length === 0} onClick={clean}>
            {picked.length === 0 ? 'Tap the rooms to clean' : `Clean ${picked.length} ${picked.length === 1 ? 'room' : 'rooms'}`}
          </button>
        </>
      )}
    </section>
  );
}

// Robot vacuum: status, battery, map and the main buttons.
function VacuumSheet({ item, onClose }) {
  const { entities, config, callService, api } = useHass();
  const vac = config.vacuum || {};
  const e = entities[item.entity];
  const name = item.name || displayName(item, e, config);
  const target = { entity_id: item.entity };
  const val = (id) => (id && entities[id] && !isOffline(entities[id]) ? entities[id] : null);

  const battery = val(vac.battery);
  const status = val(vac.status);
  const room = val(vac.room);
  const errors = [val(vac.error), val(vac.dock_error)].filter((x) => x && !['none', 'ok', 'no_error'].includes(String(x.state).toLowerCase()));
  const cleaning = e?.state === 'cleaning';
  const paused = e?.state === 'paused';
  const docked = e?.state === 'docked';

  // The self-emptying dock has its own on/off switch in Home Assistant
  const emptyId = vac.empty_dust || Object.keys(entities).find((id) => /^switch\..*dust_(emptying|collection)$/.test(id));
  const emptySwitch = val(emptyId);
  const emptying = emptySwitch?.state === 'on';

  const selected = val(vac.selected_map)?.state;
  const maps = vac.maps || {};
  const mapId = maps[selected] || Object.values(maps).find((id) => entities[id]);
  const mapE = mapId ? entities[mapId] : null;
  const mapUrl = mapE ? api.snapshotUrl(mapE, Date.parse(mapE.last_updated) || 0) : null;

  const fanSpeeds = e?.attributes?.fan_speed_list || [];
  const subtitle = status ? pretty(status.state) : stateText(e);

  return (
    <Sheet title={name} subtitle={subtitle} icon="vacuum" accent="var(--cyan)" onClose={onClose}>
      <div className="stat-grid">
        <div className="stat-cell">
          <b>{battery ? `${Math.round(Number(battery.state))}%` : '—'}</b>
          <small>Battery</small>
        </div>
        <div className="stat-cell">
          <b>{stateText(e)}</b>
          <small>{room && cleaning ? `In ${pretty(room.state)}` : 'Now'}</small>
        </div>
        {val(vac.area) && (
          <div className="stat-cell">
            <b>{stateText(val(vac.area))}</b>
            <small>Area cleaned</small>
          </div>
        )}
        {val(vac.time) && (
          <div className="stat-cell">
            <b>{stateText(val(vac.time))}</b>
            <small>Cleaning time</small>
          </div>
        )}
      </div>

      {errors.map((x) => (
        <p className="alert-line" key={x.entity_id}>
          <Icon name="alert" size={18} /> {pretty(x.state)}
        </p>
      ))}

      <div className="btn-row vac-buttons">
        {cleaning ? (
          <button className="big-btn" onClick={() => callService('vacuum', 'pause', target)}>
            <Icon name="pause" /> Pause
          </button>
        ) : (
          <button className="big-btn accent" style={{ '--accent': 'var(--cyan)' }} onClick={() => callService('vacuum', 'start', target)}>
            <Icon name="play" /> {paused ? 'Resume' : 'Clean'}
          </button>
        )}
        <button className="big-btn" disabled={docked} onClick={() => callService('vacuum', 'return_to_base', target)}>
          <Icon name="dock" /> Dock
        </button>
        <button className="big-btn" onClick={() => callService('vacuum', 'locate', target)}>
          <Icon name="pin" /> Find
        </button>
      </div>

      {emptySwitch && (
        <button
          className={`power-btn wide${emptying ? ' on' : ''}`}
          disabled={!docked && !emptying}
          onClick={() => callService('switch', emptying ? 'turn_off' : 'turn_on', { entity_id: emptyId })}
        >
          {emptying ? 'Emptying… tap to stop' : docked ? 'Empty dust' : 'Empty dust (dock the robot first)'}
        </button>
      )}

      {e && !isOffline(e) && <VacuumRooms entityId={item.entity} floor={selected} />}

      {mapUrl && (
        <section className="sheet-section">
          <h3>Map{selected ? ` · ${selected}` : ''}</h3>
          <img className="vac-map" src={mapUrl} alt={`Map of ${selected || 'the floor'}`} />
        </section>
      )}

      {fanSpeeds.length > 0 && (
        <section className="sheet-section">
          <h3>Suction</h3>
          <Chips
            options={fanSpeeds}
            value={e.attributes.fan_speed}
            ariaLabel="Suction power"
            labelOf={pretty}
            onSelect={(f) => callService('vacuum', 'set_fan_speed', { ...target, fan_speed: f })}
          />
        </section>
      )}

      {vac.extras?.length > 0 && (
        <section className="sheet-section">
          <h3>Mop and more</h3>
          <div className="rows">
            {vac.extras.map((id) => (
              <ExtraControl key={id} id={id} />
            ))}
          </div>
        </section>
      )}
    </Sheet>
  );
}

// Dishwasher or dryer on Home Connect. Watching, power and stop only:
// programmes are started on the machine itself.
function ApplianceSheet({ item, onClose }) {
  const { entities, config, callService } = useHass();
  const app = config.appliances?.[item.entity] || {};
  const info = applianceInfo(app, entities);
  const icon = app.icon || 'power';
  const powerE = entities[app.power];

  return (
    <Sheet title={item.name || app.name} subtitle={info.label} icon={icon} accent="var(--cyan)" onClose={onClose}>
      <div className="appliance-hero">
        {info.busy && info.progress != null ? (
          <>
            <div className="big">{info.progress}%</div>
            <div className="progress" role="progressbar" aria-valuenow={info.progress} aria-valuemin={0} aria-valuemax={100}>
              <span style={{ width: `${info.progress}%` }} />
            </div>
            <div className="muted">
              {info.left != null && `${info.left >= 60 ? `${Math.floor(info.left / 60)} h ${info.left % 60} min` : `${info.left} min`} left`}
              {info.doneAt && ` · done at ${info.doneAt}`}
            </div>
          </>
        ) : (
          <div className="big small-big">{info.label}</div>
        )}
      </div>

      <div className="card rows">
        {info.program && (
          <div className="row">
            <span className="row-icon"><Icon name="sparkle" size={20} /></span>
            <span className="row-name">Programme</span>
            <span className="row-value">{info.program}</span>
          </div>
        )}
        {info.door && (
          <div className="row">
            <span className="row-icon"><Icon name="door" size={20} /></span>
            <span className="row-name">Door</span>
            <span className="row-value">{info.door}</span>
          </div>
        )}
        {powerE && !isOffline(powerE) && (
          <div className="row">
            <span className="row-icon"><Icon name="power" size={20} /></span>
            <span className="row-name">
              Power
              <small>{info.busy ? 'Stop the programme first to turn off' : 'Wakes it up or puts it to sleep'}</small>
            </span>
            <Toggle
              checked={info.powerOn}
              label={`${item.name || app.name} power`}
              onChange={() => !info.busy && callService('switch', 'toggle', { entity_id: app.power })}
            />
          </div>
        )}
      </div>

      {info.busy && app.stop && entities[app.stop] && (
        <div className="gate-sheet">
          <HoldButton
            label="Hold to stop programme"
            icon="stop"
            color="var(--red)"
            onConfirm={() => callService('button', 'press', { entity_id: app.stop })}
          />
        </div>
      )}
      {!info.busy && <p className="muted small center">Programmes are started on the machine itself.</p>}
    </Sheet>
  );
}

export function SheetHost() {
  const { sheet, closeSheet } = useHass();
  if (!sheet) return null;
  const props = { ...sheet, onClose: closeSheet };
  switch (sheet.type) {
    case 'light':
      return <LightSheet {...props} />;
    case 'cover':
      return <CoverSheet {...props} />;
    case 'media':
      return <MediaSheet {...props} />;
    case 'gate':
      return <GateSheet {...props} />;
    case 'confirm':
      return <ConfirmSheet {...props} />;
    case 'list':
      return <ListSheet {...props} />;
    case 'vacuum':
      return <VacuumSheet {...props} />;
    case 'appliance':
      return <ApplianceSheet {...props} />;
    default:
      return null;
  }
}
