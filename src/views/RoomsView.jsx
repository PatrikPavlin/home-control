import { useEffect, useState } from 'react';
import Icon from '../components/Icon.jsx';
import Tile from '../components/Tile.jsx';
import { RoomsEditor } from '../components/editors.jsx';
import { Header } from './HomeView.jsx';
import { useHass } from '../ha/HassProvider.jsx';
import { domainOf, isActive, normalizeItem } from '../lib/entity.js';

const KEY = 'homeControl.room';

export default function RoomsView({ go }) {
  const { config, entities } = useHass();
  const rooms = config.rooms || [];
  const [editing, setEditing] = useState(false);
  const [index, setIndex] = useState(() => {
    let saved = 0;
    try {
      saved = Number(localStorage.getItem(KEY));
    } catch {
      /* storage blocked: start on the first room */
    }
    return Number.isInteger(saved) && saved < rooms.length ? saved : 0;
  });
  useEffect(() => {
    try {
      localStorage.setItem(KEY, String(index));
    } catch {
      /* ignore */
    }
  }, [index]);

  const room = rooms[index] || rooms[0];
  const items = (room?.entities || []).map(normalizeItem);
  const activeCount = (r) =>
    (r.entities || []).map(normalizeItem).filter((i) => ['light', 'switch', 'media_player'].includes(domainOf(i.entity)) && isActive(entities[i.entity])).length;

  return (
    <div className="view">
      <Header title="Rooms" onSettings={() => go('settings')} onEdit={() => setEditing(true)} />
      {editing && <RoomsEditor onClose={() => setEditing(false)} />}
      <div className="room-chips" role="tablist">
        {rooms.map((r, i) => (
          <button key={r.name} role="tab" aria-selected={i === index} className={`room-chip${i === index ? ' active' : ''}`} onClick={() => setIndex(i)}>
            <Icon name={r.icon || 'rooms'} size={18} />
            {r.name}
            {activeCount(r) > 0 && <span className="room-count">{activeCount(r)}</span>}
          </button>
        ))}
      </div>
      {room ? (
        <div className="grid">
          {items.map((it) => (
            <Tile key={it.entity} item={it} />
          ))}
        </div>
      ) : (
        <p className="muted">No rooms yet. Tap the pencil to add one.</p>
      )}
    </div>
  );
}
