import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { describeError, detectMode, loadConfig } from './mode.js';
import { applyPrefs, detectSolar, loadPrefs, savePrefs } from '../lib/prefs.js';

const HassContext = createContext(null);
export const useHass = () => useContext(HassContext);

export function HassProvider({ children }) {
  const [boot, setBoot] = useState({ status: 'loading', message: 'Connecting…' });
  const [entities, setEntities] = useState({});
  const [connected, setConnected] = useState(true);
  const [sheet, setSheet] = useState(null);
  const [toast, setToast] = useState(null);
  const [prefs, setPrefs] = useState({});
  const prefsRef = useRef(prefs);
  const toastTimer = useRef();

  useEffect(() => {
    let cleanup = () => {};
    let cancelled = false;

    (async () => {
      const mode = detectMode();
      let config;
      try {
        config = await loadConfig(mode.mode);
      } catch (err) {
        setBoot({ status: 'error', title: 'The config file has a problem', error: err.message });
        return;
      }

      let api;
      if (mode.mode === 'demo') {
        const { createDemoApi } = await import('./demo.js');
        api = createDemoApi(config);
      } else {
        setBoot({ status: 'loading', message: 'Signing in to Home Assistant…' });
        const { createLiveApi } = await import('./live.js');
        api = await createLiveApi(mode.hassUrl);
      }
      if (cancelled) return;

      const unsubEntities = api.subscribeEntities(setEntities);
      const unsubStatus = api.onStatus(setConnected);
      const user = await api.getUser().catch(() => null);
      prefsRef.current = await loadPrefs(api);
      setPrefs(prefsRef.current);
      // Pick up changes made on another device when you come back to the app
      const refresh = async () => {
        if (document.visibilityState !== 'visible') return;
        prefsRef.current = await loadPrefs(api);
        setPrefs(prefsRef.current);
      };
      document.addEventListener('visibilitychange', refresh);
      cleanup = () => {
        document.removeEventListener('visibilitychange', refresh);
        unsubEntities();
        unsubStatus();
      };
      setBoot({ status: 'ready', config, api, user });
    })().catch((err) => {
      setBoot({ status: 'error', title: "Couldn't connect to Home Assistant", error: describeError(err) });
    });

    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);

  const showToast = useCallback((text) => {
    clearTimeout(toastTimer.current);
    setToast(text);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const callService = useCallback(
    async (domain, service, data) => {
      try {
        await boot.api.callService(domain, service, data);
        return true;
      } catch (err) {
        showToast(describeError(err));
        return false;
      }
    },
    [boot.api, showToast],
  );

  // Change what the app shows; saved to your Home Assistant login.
  const updatePrefs = useCallback(
    (patch) => {
      prefsRef.current = { ...prefsRef.current, ...patch };
      setPrefs(prefsRef.current);
      savePrefs(boot.api, prefsRef.current).catch(() => showToast('Saved on this device only, Home Assistant did not answer.'));
    },
    [boot.api, showToast],
  );

  const entityCount = Object.keys(entities).length;
  const solar = useMemo(() => detectSolar(Object.keys(entities)), [entityCount]);
  const config = useMemo(() => applyPrefs(boot.config, prefs, solar), [boot.config, prefs, solar]);

  const value = useMemo(
    () => ({
      ...boot,
      config,
      baseConfig: boot.config,
      prefs,
      updatePrefs,
      entities,
      connected,
      callService,
      showToast,
      sheet,
      openSheet: setSheet,
      closeSheet: () => setSheet(null),
      toast,
    }),
    [boot, config, prefs, updatePrefs, entities, connected, callService, showToast, sheet, toast],
  );

  return <HassContext.Provider value={value}>{children}</HassContext.Provider>;
}
