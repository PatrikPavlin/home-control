import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon.jsx';
import { HoldButton } from './controls.jsx';
import { GatePanel } from './sheets.jsx';
import { useHass } from '../ha/HassProvider.jsx';
import { startWebRtc } from '../ha/webrtc.js';

function usePageVisible() {
  const [visible, setVisible] = useState(document.visibilityState === 'visible');
  useEffect(() => {
    const on = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  return visible;
}

// A still image that refreshes every few seconds while it's on screen.
// Much lighter on the Pi than many live streams at once.
export function CameraSnapshot({ entityId, every = 3000, className }) {
  const { entities, api } = useHass();
  const entity = entities[entityId];
  const ref = useRef();
  const [onScreen, setOnScreen] = useState(false);
  const [src, setSrc] = useState(null);
  const [failed, setFailed] = useState(false);
  const pageVisible = usePageVisible();

  useEffect(() => {
    const io = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { rootMargin: '100px' });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  const picture = entity?.attributes?.entity_picture;
  useEffect(() => {
    if (!onScreen || !pageVisible || !picture) return;
    let alive = true;
    const load = () => {
      const url = api.snapshotUrl(entity, Date.now());
      if (!url) return;
      const img = new Image();
      img.onload = () => {
        if (!alive) return;
        setSrc(url);
        setFailed(false);
      };
      img.onerror = () => alive && setFailed(true);
      img.src = url;
    };
    load();
    const t = setInterval(load, every);
    return () => {
      alive = false;
      clearInterval(t);
    };
    // entity changes every few minutes (new token); picture covers that
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onScreen, pageVisible, picture, every, api]);

  return (
    <div ref={ref} className={`cam-frame ${className || ''}`}>
      {src ? <img src={src} alt="" draggable="false" /> : !failed && <div className="cam-placeholder"><Icon name="camera" size={28} /></div>}
      {failed && !src && <div className="cam-error">No picture</div>}
    </div>
  );
}

// The door station's own opener, if this camera has one. Dahua names the pair
// camera.<device>_main and button.<device>_open_door.
function doorButtonFor(cameraId, entities) {
  const device = cameraId.split('.')[1].replace(/_(main|sub)(_?stream)?$/, '');
  const id = `button.${device}_open_door`;
  return entities[id] ? id : null;
}

// A small live picture for the grid. It only plays while it's on screen, and
// shows refreshing snapshots until (or unless) video connects.
export function LiveTile({ camera, paused, onOpen }) {
  const { api, entities } = useHass();
  const boxRef = useRef();
  const videoRef = useRef();
  const [onScreen, setOnScreen] = useState(false);
  const [live, setLive] = useState(false);
  const [retry, setRetry] = useState(0);
  const pageVisible = usePageVisible();
  const offline = !entities[camera.still] || entities[camera.still].state === 'unavailable';

  useEffect(() => {
    const io = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
    io.observe(boxRef.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!onScreen || !pageVisible || paused || offline) return;
    let again;
    const rtc = startWebRtc(api, camera.still, videoRef.current, {
      timeout: 15000,
      onLost: () => {
        setLive(false);
        again = setTimeout(() => setRetry((n) => n + 1), 5000);
      },
    });
    rtc.ready.then(() => setLive(true)).catch(() => {});
    return () => {
      clearTimeout(again);
      rtc.stop();
      setLive(false);
    };
  }, [api, camera.still, onScreen, pageVisible, paused, offline, retry]);

  return (
    <button ref={boxRef} className="live-tile" onClick={onOpen} disabled={offline}>
      {!live && <CameraSnapshot entityId={camera.still} />}
      <video ref={videoRef} playsInline muted autoPlay style={{ opacity: live ? 1 : 0 }} />
      <span className="live-name">
        {live && <span className="live-dot" />}
        {camera.name}
        {offline && ' · offline'}
      </span>
    </button>
  );
}

// Full-screen live view. Tries WebRTC first (instant), then HLS (works almost
// everywhere but starts slowly), and finally fast snapshots. A still picture is
// shown right away while the video connects.
export function CameraViewer({ camera, onClose }) {
  const { api, entities, config, callService } = useHass();
  const videoRef = useRef();
  const [mode, setMode] = useState('starting');
  const [note, setNote] = useState('');
  const pageVisible = usePageVisible();

  useEffect(() => {
    // Phones cut video connections in the background: stop, and reconnect on return
    if (!pageVisible) return;
    let hls;
    let rtc;
    let cancelled = false;
    const video = videoRef.current;
    const giveUp = (message) => {
      setMode('snapshots');
      setNote(message);
    };
    setMode('starting');
    setNote('');

    (async () => {
      // The main stream first; if the browser can't play it (H.265), the sub stream
      for (const entityId of new Set([camera.live, camera.still])) {
        rtc = startWebRtc(api, entityId, video, {
          onLost: () => giveUp('Live video stopped, showing snapshots instead.'),
        });
        try {
          await rtc.ready;
          if (!cancelled) setMode('live');
          return;
        } catch (err) {
          if (cancelled) return;
          console.warn(`WebRTC (${entityId}):`, err.message);
          if (err.timedOut) break; // a second try would time out the same way
        }
      }

      try {
        const res = await api.send({ type: 'camera/stream', entity_id: camera.live, format: 'hls' });
        if (cancelled) return;
        const url = api.url(res.url);
        if (video.canPlayType('application/vnd.apple.mpegurl')) {
          video.src = url; // Safari and iPhone play HLS natively
        } else {
          const { default: Hls } = await import('hls.js');
          if (cancelled) return;
          if (!Hls.isSupported()) throw new Error('This browser cannot play the stream.');
          hls = new Hls({ lowLatencyMode: true });
          hls.loadSource(url);
          hls.attachMedia(video);
          hls.on(Hls.Events.ERROR, (_e, data) => {
            if (data.fatal) giveUp('Live video stopped, showing snapshots instead.');
          });
        }
        await video.play().catch(() => {});
        if (!cancelled) setMode('delayed');
      } catch (err) {
        if (!cancelled) giveUp(err?.message || 'Live video unavailable, showing snapshots instead.');
      }
    })();

    return () => {
      cancelled = true;
      rtc?.stop();
      hls?.destroy();
      video.removeAttribute('src');
      video.load();
    };
  }, [api, camera.live, camera.still, pageVisible]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const playing = mode === 'live' || mode === 'delayed';
  const stillId = entities[camera.still] ? camera.still : camera.live;
  const doorId = doorButtonFor(camera.live, entities);
  const gateId = doorId && config.gate?.entity;
  return createPortal(
    <div className="viewer" role="dialog" aria-label={`${camera.name} live`}>
      <div className="viewer-top">
        <div>
          <div className="viewer-title">{camera.name}</div>
          <div className="viewer-sub">
            {playing ? (
              <>
                <span className="live-dot" /> {mode === 'live' ? 'Live' : 'Live, a few seconds behind'}
              </>
            ) : mode === 'starting' ? (
              'Connecting…'
            ) : (
              note
            )}
          </div>
        </div>
        <button className="round-btn" onClick={onClose} aria-label="Close">
          <Icon name="close" size={18} />
        </button>
      </div>
      <div className="viewer-stage">
        <video ref={videoRef} playsInline muted autoPlay controls={false} style={{ opacity: playing ? 1 : 0 }} />
        {!playing && entities[stillId] && (
          <CameraSnapshot entityId={stillId} every={mode === 'snapshots' ? 1000 : 3000} className="viewer-snap" />
        )}
      </div>
      {doorId && (
        <div className="viewer-actions">
          <HoldButton
            label="Hold to open small door"
            icon="door"
            disabled={entities[doorId].state === 'unavailable'}
            onConfirm={() => callService('button', 'press', { entity_id: doorId })}
          />
          {gateId && (
            <div>
              <GatePanel entityId={gateId} noun="big gate" />
            </div>
          )}
        </div>
      )}
    </div>,
    document.body,
  );
}
