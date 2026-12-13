// Decides whether the app talks to the real Home Assistant or runs a demo.
//
//   ...?demo                      -> demo with fake devices
//   VITE_HASS_URL set (npm run dev) -> real HA at that address
//   served from /local/...         -> real HA on the same address (normal use)
//   anywhere else                  -> demo
export function detectMode() {
  const params = new URLSearchParams(location.search);
  if (params.has('demo')) return { mode: 'demo' };

  const devUrl = import.meta.env.VITE_HASS_URL;
  if (devUrl) return { mode: 'live', hassUrl: devUrl.replace(/\/$/, '') };

  if (location.pathname.includes('/local/')) {
    return { mode: 'live', hassUrl: location.origin };
  }
  return { mode: 'demo' };
}

// Demo mode always uses the made-up house in config.example.json, so the demo
// never needs (or shows) anyone's real config.json.
export async function loadConfig(mode = 'live') {
  const file = mode === 'demo' ? 'config.example.json' : 'config.json';
  const res = await fetch(`./${file}`, { cache: 'no-store' });
  if (res.status === 404 && file === 'config.json') {
    throw new Error('config.json is missing. Copy config.example.json to config.json, put in your own entity IDs, and copy it next to index.html.');
  }
  if (!res.ok) throw new Error(`${file} could not be loaded (HTTP ${res.status}).`);
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch (err) {
    // Point at the line with the mistake, which is the useful part.
    const match = /position (\d+)/.exec(err.message);
    if (match) {
      const line = text.slice(0, Number(match[1])).split('\n').length;
      throw new Error(`There's a typo in config.json around line ${line}. Check for a missing comma or quote.`);
    }
    throw new Error(`There's a typo in config.json: ${err.message}`);
  }
}

// Error codes from home-assistant-js-websocket, in plain words.
const MESSAGES = {
  1: "Can't reach Home Assistant. Is the Pi on, and are you on the home Wi-Fi (or Tailscale)?",
  2: 'Your login expired. Reload the page to sign in again.',
  3: 'The connection to Home Assistant was lost.',
  4: 'No Home Assistant address was given.',
  5: 'This page is on https but Home Assistant is on http. Open the app with the same address type.',
  6: 'The login link was invalid. Reload the page to try again.',
};

export function describeError(err) {
  if (typeof err === 'number') return MESSAGES[err] || `Home Assistant error ${err}`;
  return err?.message || String(err);
}
