import { useEffect, useState } from 'react';
import Icon from './components/Icon.jsx';
import { SheetHost } from './components/sheets.jsx';
import { useHass } from './ha/HassProvider.jsx';
import HomeView from './views/HomeView.jsx';
import RoomsView from './views/RoomsView.jsx';
import CamerasView from './views/CamerasView.jsx';
import EnergyView from './views/EnergyView.jsx';
import SettingsView from './views/SettingsView.jsx';

const VIEWS = { home: HomeView, rooms: RoomsView, cameras: CamerasView, energy: EnergyView, settings: SettingsView };

function Backdrop() {
  return (
    <div className="backdrop" aria-hidden="true">
      <span className="blob b1" />
      <span className="blob b2" />
      <span className="blob b3" />
    </div>
  );
}

function Splash({ message }) {
  return (
    <div className="splash">
      <Backdrop />
      <div className="splash-logo">
        <Icon name="home" size={34} />
      </div>
      <p>{message}</p>
    </div>
  );
}

function ErrorScreen({ title, error }) {
  return (
    <div className="splash">
      <Backdrop />
      <div className="splash-logo error">
        <Icon name="wifioff" size={34} />
      </div>
      <h2>{title}</h2>
      <p className="muted">{error}</p>
      <button className="power-btn" onClick={() => location.reload()}>
        Try again
      </button>
    </div>
  );
}

export default function App() {
  const hass = useHass();
  const [view, setView] = useState(() => (location.hash.slice(1) in VIEWS ? location.hash.slice(1) : 'home'));

  useEffect(() => {
    window.scrollTo(0, 0);
    try {
      history.replaceState(null, '', view === 'home' ? location.pathname + location.search : `#${view}`);
    } catch {
      /* some embedded viewers block this; the app works without it */
    }
  }, [view]);

  if (hass.status === 'loading') return <Splash message={hass.message} />;
  if (hass.status === 'error') return <ErrorScreen title={hass.title} error={hass.error} />;

  const tabs = [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'rooms', label: 'Rooms', icon: 'rooms' },
    { id: 'cameras', label: 'Cameras', icon: 'camera' },
    ...(hass.config.energy ? [{ id: 'energy', label: 'Energy', icon: 'bolt' }] : []),
  ];
  const View = VIEWS[view] || HomeView;

  return (
    <div className="app">
      <Backdrop />
      {!hass.connected && (
        <div className="banner" role="status">
          <Icon name="wifioff" size={16} /> Reconnecting to Home Assistant…
        </div>
      )}
      <main>
        <View go={setView} />
      </main>
      <nav className="tabbar">
        {tabs.map((t) => (
          <button key={t.id} className={`tab${view === t.id ? ' active' : ''}`} onClick={() => setView(t.id)} aria-current={view === t.id ? 'page' : undefined}>
            <Icon name={t.icon} size={24} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
      <SheetHost />
      {hass.toast && (
        <div className="toast" role="status">
          {hass.toast}
        </div>
      )}
    </div>
  );
}
