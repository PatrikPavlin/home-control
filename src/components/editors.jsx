import { useMemo, useState } from 'react';
import Icon from './Icon.jsx';
import { Sheet, Toggle } from './controls.jsx';
import { useHass } from '../ha/HassProvider.jsx';
import { ACTIONS, isProtected, starterScenes } from '../lib/prefs.js';
import { displayName, domainOf, inferIcon, normalizeItem } from '../lib/entity.js';

const newId = () => Math.random().toString(36).slice(2, 9);
const move = (list, i, step) => {
  const next = [...list];
  const j = i + step;
  if (j < 0 || j >= next.length) return list;
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};

function useNames() {
  const { entities, config } = useHass();
  return (item) => {
    const it = normalizeItem(item);
    const e = entities[it.entity];
    const name = config.appliances?.[it.entity]?.name || it.name || displayName(it, e, config);
    return { id: it.entity, name, icon: config.appliances?.[it.entity]?.icon || inferIcon(it, e, name) };
  };
}

function Arrows({ i, count, onMove, label }) {
  return (
    <>
      <button className="mini-btn" onClick={() => onMove(i, -1)} disabled={i === 0} aria-label={`Move ${label} up`}>
        <Icon name="up" size={16} />
      </button>
      <button className="mini-btn" onClick={() => onMove(i, 1)} disabled={i === count - 1} aria-label={`Move ${label} down`}>
        <Icon name="down" size={16} />
      </button>
    </>
  );
}

// Search box plus the devices that can still be added.
function EntityPicker({ exclude, onPick }) {
  const { entities, config } = useHass();
  const names = useNames();
  const [query, setQuery] = useState('');
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const taken = new Set(exclude);
    return Object.keys(entities)
      .filter((id) => (ACTIONS[domainOf(id)] || config.appliances?.[id]) && !taken.has(id) && !isProtected(id, entities[id], config))
      .map(names)
      .filter((x) => !q || x.name.toLowerCase().includes(q) || x.id.includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [query, entities, config, exclude]);
  return (
    <>
      <label className="search">
        <Icon name="search" size={18} />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search devices" autoCapitalize="off" autoCorrect="off" />
      </label>
      <div className="card rows picker">
        {results.slice(0, 40).map((x) => (
          <button key={x.id} className="row" onClick={() => onPick(x.id)}>
            <Icon name={x.icon} size={18} />
            <span className="row-name">
              {x.name}
              <small>{x.id}</small>
            </span>
            <Icon name="plus" size={18} />
          </button>
        ))}
        {results.length === 0 && <p className="muted small">Nothing found.</p>}
        {results.length > 40 && <p className="muted small">Type to find more.</p>}
      </div>
    </>
  );
}

// A reorderable list of devices, with add and remove.
function ItemList({ items, onChange }) {
  const names = useNames();
  const [adding, setAdding] = useState(false);
  const ids = items.map((x) => normalizeItem(x).entity);
  return (
    <>
      <div className="card rows">
        {items.map((item, i) => {
          const x = names(item);
          return (
            <div className="row" key={x.id}>
              <Icon name={x.icon} size={18} />
              <span className="row-name">{x.name}</span>
              <Arrows i={i} count={items.length} label={x.name} onMove={(a, s) => onChange(move(items, a, s))} />
              <button className="mini-btn" onClick={() => onChange(items.filter((_, k) => k !== i))} aria-label={`Remove ${x.name}`}>
                <Icon name="close" size={16} />
              </button>
            </div>
          );
        })}
        {items.length === 0 && <p className="muted small">Nothing here yet.</p>}
      </div>
      {adding ? (
        <EntityPicker exclude={ids} onPick={(id) => onChange([...items, id])} />
      ) : (
        <button className="big-btn wide" onClick={() => setAdding(true)}>
          <Icon name="plus" size={18} /> Add device
        </button>
      )}
    </>
  );
}

export const SECTION_NAMES = {
  status: 'Status bar',
  scenes: 'Scenes',
  gate: 'Gate',
  info: 'Weather and solar',
  favourites: 'Favourites',
  activity: 'Recent activity',
  camera: 'Camera preview',
};

export function homeSections(prefs) {
  const saved = (prefs.sections || []).filter((s) => SECTION_NAMES[s.id]);
  const missing = Object.keys(SECTION_NAMES).filter((id) => !saved.some((s) => s.id === id));
  return [...saved, ...missing.map((id) => ({ id, on: true }))];
}

export function HomeEditor({ onClose }) {
  const { config, prefs, updatePrefs } = useHass();
  const sections = homeSections(prefs);
  const set = (next) => updatePrefs({ sections: next });
  return (
    <Sheet title="Edit Home" icon="edit" accent="var(--blue)" onClose={onClose}>
      <div className="editor">
        <h3>Sections</h3>
        <div className="card rows">
          {sections.map((s, i) => (
            <div className="row" key={s.id}>
              <span className="row-name">{SECTION_NAMES[s.id]}</span>
              <Arrows i={i} count={sections.length} label={SECTION_NAMES[s.id]} onMove={(a, st) => set(move(sections, a, st))} />
              <Toggle checked={s.on} label={`Show ${SECTION_NAMES[s.id]}`} onChange={(on) => set(sections.map((x) => (x.id === s.id ? { ...x, on } : x)))} />
            </div>
          ))}
        </div>
        <h3>Favourites</h3>
        <ItemList items={config.favourites || []} onChange={(favourites) => updatePrefs({ favourites })} />
      </div>
    </Sheet>
  );
}

export function RoomsEditor({ onClose }) {
  const { config, updatePrefs } = useHass();
  const rooms = config.rooms || [];
  const [open, setOpen] = useState(null);
  const set = (next) => updatePrefs({ rooms: next });
  const patch = (i, change) => set(rooms.map((r, k) => (k === i ? { ...r, ...change } : r)));

  if (open != null && rooms[open]) {
    const room = rooms[open];
    return (
      <Sheet title={room.name || 'Room'} icon={room.icon || 'rooms'} accent="var(--blue)" onClose={onClose}>
        <div className="editor">
          <button className="back-link" onClick={() => setOpen(null)}>
            <Icon name="left" size={18} /> All rooms
          </button>
          <input className="text-input" value={room.name} onChange={(e) => patch(open, { name: e.target.value })} aria-label="Room name" />
          <ItemList items={room.entities || []} onChange={(entities) => patch(open, { entities })} />
          <button
            className="big-btn wide danger"
            onClick={() => {
              set(rooms.filter((_, k) => k !== open));
              setOpen(null);
            }}
          >
            Delete this room
          </button>
        </div>
      </Sheet>
    );
  }
  return (
    <Sheet title="Edit rooms" icon="edit" accent="var(--blue)" onClose={onClose}>
      <div className="editor">
        <div className="card rows">
          {rooms.map((r, i) => (
            <div className="row" key={i}>
              <Icon name={r.icon || 'rooms'} size={18} />
              <button className="row-name" onClick={() => setOpen(i)}>
                {r.name}
                <small>{(r.entities || []).length} devices · tap to edit</small>
              </button>
              <Arrows i={i} count={rooms.length} label={r.name} onMove={(a, s) => set(move(rooms, a, s))} />
            </div>
          ))}
        </div>
        <button
          className="big-btn wide"
          onClick={() => {
            set([...rooms, { name: 'New room', icon: 'rooms', entities: [] }]);
            setOpen(rooms.length);
          }}
        >
          <Icon name="plus" size={18} /> New room
        </button>
      </div>
    </Sheet>
  );
}

const SCENE_ICONS = ['film', 'sunrise', 'moon', 'leave', 'sofa', 'bulb', 'tv', 'sparkle'];

export function SceneEditor({ onClose }) {
  const { config, prefs, updatePrefs, entities } = useHass();
  const names = useNames();
  const scenes = prefs.scenes ?? starterScenes(config);
  const [openId, setOpenId] = useState(null);
  const [adding, setAdding] = useState(false);
  const set = (next) => updatePrefs({ scenes: next });
  const scene = scenes.find((s) => s.id === openId);
  const patch = (change) => set(scenes.map((s) => (s.id === openId ? { ...s, ...change } : s)));
  const back = () => {
    setOpenId(null);
    setAdding(false);
  };

  if (scene) {
    return (
      <Sheet title={scene.name || 'Scene'} icon={scene.icon} accent="var(--purple)" onClose={onClose}>
        <div className="editor">
          <button className="back-link" onClick={back}>
            <Icon name="left" size={18} /> All scenes
          </button>
          <input className="text-input" value={scene.name} onChange={(e) => patch({ name: e.target.value })} aria-label="Scene name" />
          <div className="icon-row">
            {SCENE_ICONS.map((icon) => (
              <button key={icon} className={`mini-btn${scene.icon === icon ? ' active' : ''}`} onClick={() => patch({ icon })} aria-label={`Icon ${icon}`}>
                <Icon name={icon} size={18} />
              </button>
            ))}
          </div>
          <div className="card rows">
            {scene.actions.map((a) => {
              const x = names(a.entity);
              return (
                <div className="row" key={a.entity}>
                  <span className="row-name">
                    {x.name}
                    {!entities[a.entity] && <small>Not found</small>}
                  </span>
                  <select
                    className="select"
                    value={a.do}
                    aria-label={`What ${x.name} does`}
                    onChange={(ev) => patch({ actions: scene.actions.map((b) => (b.entity === a.entity ? { ...b, do: ev.target.value } : b)) })}
                  >
                    {(ACTIONS[domainOf(a.entity)] || []).map(([v, label]) => (
                      <option key={v} value={v}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <button className="mini-btn" onClick={() => patch({ actions: scene.actions.filter((b) => b.entity !== a.entity) })} aria-label={`Remove ${x.name}`}>
                    <Icon name="close" size={16} />
                  </button>
                </div>
              );
            })}
            {scene.actions.length === 0 && <p className="muted small">This scene doesn't do anything yet.</p>}
          </div>
          {adding ? (
            <EntityPicker
              exclude={scene.actions.map((a) => a.entity)}
              onPick={(id) => ACTIONS[domainOf(id)] && patch({ actions: [...scene.actions, { entity: id, do: ACTIONS[domainOf(id)][0][0] }] })}
            />
          ) : (
            <button className="big-btn wide" onClick={() => setAdding(true)}>
              <Icon name="plus" size={18} /> Add device
            </button>
          )}
          <p className="muted small">The gate, doors and locks can't be part of a scene.</p>
          <button
            className="big-btn wide danger"
            onClick={() => {
              set(scenes.filter((s) => s.id !== openId));
              back();
            }}
          >
            Delete this scene
          </button>
        </div>
      </Sheet>
    );
  }
  return (
    <Sheet title="Edit scenes" icon="sparkle" accent="var(--purple)" onClose={onClose}>
      <div className="editor">
        <div className="card rows">
          {scenes.map((s, i) => (
            <div className="row" key={s.id}>
              <Icon name={s.icon} size={18} />
              <button className="row-name" onClick={() => setOpenId(s.id)}>
                {s.name}
                <small>{s.actions.length} actions · tap to edit</small>
              </button>
              <Arrows i={i} count={scenes.length} label={s.name} onMove={(a, st) => set(move(scenes, a, st))} />
            </div>
          ))}
        </div>
        <button
          className="big-btn wide"
          onClick={() => {
            const id = newId();
            set([...scenes, { id, name: 'New scene', icon: 'sparkle', actions: [] }]);
            setOpenId(id);
          }}
        >
          <Icon name="plus" size={18} /> New scene
        </button>
      </div>
    </Sheet>
  );
}

export function GroupEditor({ group, cameras, onClose }) {
  const { prefs, updatePrefs } = useHass();
  const groups = prefs.cameraGroups || [];
  const [draft, setDraft] = useState(group || { id: newId(), name: '', cameras: [] });
  const save = () => {
    const named = { ...draft, name: draft.name.trim() || 'My cameras' };
    updatePrefs({ cameraGroups: groups.some((g) => g.id === named.id) ? groups.map((g) => (g.id === named.id ? named : g)) : [...groups, named] });
    onClose(named.id);
  };
  return (
    <Sheet title={group ? 'Edit group' : 'New group'} icon="camera" accent="var(--cyan)" onClose={() => onClose()}>
      <div className="editor">
        <input className="text-input" value={draft.name} placeholder="Name, e.g. Outside" onChange={(e) => setDraft({ ...draft, name: e.target.value })} aria-label="Group name" />
        <div className="card rows">
          {cameras.map((c) => (
            <div className="row" key={c.still}>
              <span className="row-name">{c.name}</span>
              <Toggle
                checked={draft.cameras.includes(c.still)}
                label={`Include ${c.name}`}
                onChange={(on) => setDraft({ ...draft, cameras: on ? [...draft.cameras, c.still] : draft.cameras.filter((x) => x !== c.still) })}
              />
            </div>
          ))}
        </div>
        <button className="big-btn wide primary" onClick={save} disabled={!draft.cameras.length}>
          Save group
        </button>
        {group && (
          <button
            className="big-btn wide danger"
            onClick={() => {
              updatePrefs({ cameraGroups: groups.filter((g) => g.id !== group.id) });
              onClose();
            }}
          >
            Delete group
          </button>
        )}
      </div>
    </Sheet>
  );
}
