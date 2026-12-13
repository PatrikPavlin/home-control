import { watts } from './entity.js';

// Works out where power is flowing, from whichever sensors exist.
// All results are in watts. grid > 0 means buying from the grid.
export function computeFlow(cfg, entities) {
  if (!cfg) return null;
  const get = (id) => (id ? watts(entities[id]) : null);

  const solarRaw = get(cfg.solar_power);
  const solar = Math.max(0, solarRaw ?? 0);

  const gridRaw = get(cfg.grid_power);
  const grid = gridRaw == null ? null : cfg.grid_positive_means === 'export' ? -gridRaw : gridRaw;

  let battery = get(cfg.battery_power); // > 0 means the battery is powering the house
  if (battery != null && cfg.battery_positive_means === 'charge') battery = -battery;

  let home = get(cfg.home_power);
  if (home == null) home = solar + (grid ?? 0) + (battery ?? 0);
  home = Math.max(0, home);

  const importW = grid != null ? Math.max(0, grid) : 0;
  const exportW = grid != null ? Math.max(0, -grid) : 0;
  const charging = battery != null ? Math.max(0, -battery) : 0;
  const solarToHome = Math.max(0, Math.min(solar - exportW - charging, home));
  const selfPct = home > 0 ? Math.round(Math.max(0, Math.min(1, (home - importW) / home)) * 100) : null;

  const levelEntity = cfg.battery_level ? entities[cfg.battery_level] : null;
  const batteryLevel = levelEntity && Number.isFinite(Number(levelEntity.state)) ? Number(levelEntity.state) : null;

  return {
    hasSolar: solarRaw != null,
    solar,
    grid,
    home,
    battery,
    batteryLevel,
    importW,
    exportW,
    solarToHome,
    selfPct,
  };
}
