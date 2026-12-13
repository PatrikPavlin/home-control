// Talks to the real Home Assistant over its WebSocket API.
// Login uses Home Assistant's own login page (OAuth), so no password or
// token is ever stored in this app's code. The tokens HA gives back are
// kept in this browser's localStorage only.
import {
  getAuth,
  createConnection,
  subscribeEntities,
  callService,
  getUser,
  ERR_INVALID_AUTH,
} from 'home-assistant-js-websocket';

const TOKEN_KEY = 'homeControl.tokens';

function saveTokens(data) {
  try {
    if (data) localStorage.setItem(TOKEN_KEY, JSON.stringify(data));
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* private mode: tokens just won't be remembered */
  }
}

async function loadTokens() {
  try {
    const raw = localStorage.getItem(TOKEN_KEY);
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}

export function clearTokens() {
  saveTokens(null);
}

export async function createLiveApi(hassUrl) {
  // If there are no saved tokens, this redirects to HA's login page and
  // comes back here with ?auth_callback=1&code=...
  const auth = await getAuth({ hassUrl, saveTokens, loadTokens });

  if (location.search.includes('auth_callback=1')) {
    history.replaceState(null, '', location.pathname);
  }

  let conn;
  try {
    conn = await createConnection({ auth });
  } catch (err) {
    if (err === ERR_INVALID_AUTH) {
      // Refresh token was revoked (e.g. user deleted in HA). Start over.
      clearTokens();
      location.reload();
      return new Promise(() => {});
    }
    throw err;
  }

  return {
    mode: 'live',
    hassUrl,
    subscribeEntities: (cb) => subscribeEntities(conn, cb),
    callService: (domain, service, data) => callService(conn, domain, service, data),
    // For actions that answer with data, such as the list of rooms.
    callServiceWithResponse: async (domain, service, data, target) =>
      (await callService(conn, domain, service, data, target, true))?.response,
    send: (message) => conn.sendMessagePromise(message),
    // For commands that keep sending updates back (used by live video).
    subscribe: (cb, message) => conn.subscribeMessage(cb, message, { resubscribe: false }),
    getUser: () => getUser(conn),
    url: (path) => (path?.startsWith('http') ? path : hassUrl + path),
    // entity_picture already carries a short-lived access token from HA.
    // The extra _= value makes the browser fetch a fresh frame each time.
    snapshotUrl(entity, tick = Date.now()) {
      const pic = entity?.attributes?.entity_picture;
      if (!pic) return null;
      return hassUrl + pic + (pic.includes('?') ? '&' : '?') + '_=' + tick;
    },
    onStatus(cb) {
      const up = () => cb(true);
      const down = () => cb(false);
      conn.addEventListener('ready', up);
      conn.addEventListener('disconnected', down);
      conn.addEventListener('reconnect-error', down);
      return () => {
        conn.removeEventListener('ready', up);
        conn.removeEventListener('disconnected', down);
        conn.removeEventListener('reconnect-error', down);
      };
    },
    async logout() {
      try {
        await auth.revoke();
      } catch {
        /* already gone */
      }
      clearTokens();
      location.href = location.pathname;
    },
  };
}
