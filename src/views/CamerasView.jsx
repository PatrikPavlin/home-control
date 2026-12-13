import { useState } from 'react';
import Icon from '../components/Icon.jsx';
import { CameraSnapshot, CameraViewer } from '../components/camera.jsx';
import { Header } from './HomeView.jsx';
import { useHass } from '../ha/HassProvider.jsx';
import { cameraList, isOffline } from '../lib/entity.js';

export default function CamerasView({ go }) {
  const { config, entities } = useHass();
  const cams = cameraList(config, entities);
  const [open, setOpen] = useState(null);

  return (
    <div className="view">
      <Header title="Cameras" onSettings={() => go('settings')} />
      {cams.length === 0 && (
        <div className="card empty">
          <Icon name="camera" size={30} />
          <p>No cameras yet. Add the Dahua integration in Home Assistant and they'll appear here by themselves.</p>
        </div>
      )}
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
      {open && <CameraViewer camera={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
