import { useState } from 'react';
import Icon from '../components/Icon.jsx';
import { CameraSnapshot, CameraViewer, LiveTile } from '../components/camera.jsx';
import { GroupEditor } from '../components/editors.jsx';
import { Header } from './HomeView.jsx';
import { useHass } from '../ha/HassProvider.jsx';
import { cameraList, isOffline } from '../lib/entity.js';

const MODES = [
  ['list', 'List'],
  ['grid', 'Live grid'],
  ['groups', 'Groups'],
];

export default function CamerasView({ go }) {
  const { config, entities, prefs, updatePrefs } = useHass();
  const cams = cameraList(config, entities);
  const [open, setOpen] = useState(null);
  const [editing, setEditing] = useState(null); // 'new' or a group
  const mode = prefs.cameraView || 'list';
  const groups = prefs.cameraGroups || [];
  const group = groups.find((g) => g.id === prefs.cameraGroup) || groups[0];
  const shown = mode === 'groups' ? (group?.cameras || []).map((id) => cams.find((c) => c.still === id)).filter(Boolean) : cams;

  return (
    <div className="view">
      <Header title="Cameras" onSettings={() => go('settings')} />
      {cams.length === 0 ? (
        <div className="card empty">
          <Icon name="camera" size={30} />
          <p>No cameras yet. Add the Dahua integration in Home Assistant and they'll appear here by themselves.</p>
        </div>
      ) : (
        <div className="segmented" role="tablist">
          {MODES.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={mode === id} className={mode === id ? 'active' : ''} onClick={() => updatePrefs({ cameraView: id })}>
              {label}
            </button>
          ))}
        </div>
      )}

      {mode === 'groups' && cams.length > 0 && (
        <div className="room-chips">
          {groups.map((g) => (
            <button key={g.id} className={`room-chip${group?.id === g.id ? ' active' : ''}`} onClick={() => updatePrefs({ cameraGroup: g.id })}>
              {g.name}
            </button>
          ))}
          <button className="room-chip" onClick={() => setEditing('new')}>
            <Icon name="plus" size={16} /> New group
          </button>
          {group && (
            <button className="room-chip" onClick={() => setEditing(group)}>
              <Icon name="edit" size={16} /> Edit
            </button>
          )}
        </div>
      )}
      {mode === 'groups' && cams.length > 0 && !group && <p className="muted">Make a group, for example Outside, and it will play all its cameras together.</p>}

      {mode === 'list' ? (
        <div className="cam-grid">
          {cams.map((c) => (
            <button key={c.still} className="cam-card" onClick={() => setOpen(c)} disabled={isOffline(entities[c.still])}>
              <CameraSnapshot entityId={c.still} />
              <div className="cam-label">
                <span>{c.name}</span>
                <span className="cam-live">
                  <Icon name="expand" size={15} /> Live
                </span>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="live-grid">
          {shown.map((c) => (
            <LiveTile key={c.still} camera={c} paused={!!open} onOpen={() => setOpen(c)} />
          ))}
        </div>
      )}

      {editing && (
        <GroupEditor
          group={editing === 'new' ? null : editing}
          cameras={cams}
          onClose={(id) => {
            setEditing(null);
            if (id) updatePrefs({ cameraGroup: id });
          }}
        />
      )}
      {open && <CameraViewer camera={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
