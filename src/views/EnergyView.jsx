import { useEffect, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Header } from './HomeView.jsx';
import { useHass } from '../ha/HassProvider.jsx';
import { computeFlow } from '../lib/energy.js';
import { formatKwh, formatPower, kwh, watts } from '../lib/entity.js';

const POS = { solar: [160, 48], grid: [44, 172], home: [276, 172], battery: [160, 276] };

function FlowLine({ from, to, value, color }) {
  const [x1, y1] = POS[from];
  const [x2, y2] = POS[to];
  const active = value > 10;
  const speed = Math.max(0.6, 3 - Math.log10(Math.max(value, 10)) * 0.7);
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} className="flow-base" />
      {active && (
        <line x1={x1} y1={y1} x2={x2} y2={y2} className="flow-dash" style={{ stroke: color, animationDuration: `${speed}s` }} />
      )}
    </g>
  );
}

function Node({ at, icon, color, value, label, h }) {
  const [x, y] = POS[at];
  return (
    <div className="flow-node" style={{ left: `${(x / 320) * 100}%`, top: `${(y / h) * 100}%`, '--c': color }}>
      <div className="flow-circle">
        <Icon name={icon} size={20} />
        <span>{value}</span>
      </div>
      <div className="flow-label">{label}</div>
    </div>
  );
}

function FlowCard({ f }) {
  const showBattery = f.battery != null || f.batteryLevel != null;
  const h = showBattery ? 330 : 236; // shorter card when there's no battery
  return (
    <section className="card flow-card">
      <div className="flow-stage" style={{ aspectRatio: `320 / ${h}` }}>
        <svg viewBox={`0 0 320 ${h}`} className="flow-svg" aria-hidden="true">
          <FlowLine from="solar" to="home" value={f.solarToHome} color="var(--yellow)" />
          {f.grid != null && <FlowLine from="solar" to="grid" value={f.exportW} color="var(--yellow)" />}
          {f.grid != null && <FlowLine from="grid" to="home" value={f.importW} color="var(--cyan)" />}
          {showBattery && f.battery != null && (
            <FlowLine from={f.battery >= 0 ? 'battery' : 'home'} to={f.battery >= 0 ? 'home' : 'battery'} value={Math.abs(f.battery)} color="var(--green)" />
          )}
        </svg>
        <Node h={h} at="solar" icon="sun" color="var(--yellow)" value={formatPower(f.solar)} label="Solar" />
        {f.grid != null && (
          <Node
            h={h}
            at="grid"
            icon="tower"
            color="var(--cyan)"
            value={formatPower(f.exportW || f.importW)}
            label={f.exportW > 10 ? 'Selling' : f.importW > 10 ? 'Buying' : 'Grid'}
          />
        )}
        <Node h={h} at="home" icon="home" color="var(--green)" value={formatPower(f.home)} label="Home" />
        {showBattery && (
          <Node
            h={h}
            at="battery"
            icon="battery"
            color="var(--green)"
            value={f.batteryLevel != null ? `${Math.round(f.batteryLevel)}%` : formatPower(Math.abs(f.battery))}
            label={f.battery > 10 ? 'Discharging' : f.battery < -10 ? 'Charging' : 'Battery'}
          />
        )}
      </div>
    </section>
  );
}

function useSolarHistory(entityId, unit) {
  const { api } = useHass();
  const [points, setPoints] = useState([]);
  useEffect(() => {
    if (!entityId) return;
    let alive = true;
    const load = async () => {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      try {
        const res = await api.send({
          type: 'history/history_during_period',
          start_time: start.toISOString(),
          entity_ids: [entityId],
          minimal_response: true,
          no_attributes: true,
        });
        const raw = res?.[entityId] || [];
        const mult = unit && unit.toLowerCase() === 'kw' ? 1000 : 1;
        const pts = raw
          .map((p) => ({ t: (p.lu ?? p.lc ?? Date.parse(p.last_updated) / 1000) * 1000, v: Number(p.s ?? p.state) * mult }))
          .filter((p) => Number.isFinite(p.v) && Number.isFinite(p.t));
        if (alive) setPoints(pts);
      } catch {
        /* history is optional */
      }
    };
    load();
    const t = setInterval(load, 5 * 60 * 1000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [api, entityId, unit]);
  return points;
}

function Sparkline({ points }) {
  if (points.length < 2) return <div className="spark-empty">The curve fills in during the day.</div>;
  const W = 320;
  const H = 90;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const t0 = start.getTime();
  const max = Math.max(500, ...points.map((p) => p.v));
  const xy = points.map((p) => [((p.t - t0) / 86400000) * W, H - (Math.max(0, p.v) / max) * (H - 6)]);
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `${line} L${xy[xy.length - 1][0].toFixed(1)},${H} L${xy[0][0].toFixed(1)},${H} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H + 16}`} className="spark" aria-label="Solar power today">
      <defs>
        <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd60a" stopOpacity="0.45" />
          <stop offset="1" stopColor="#ffd60a" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[6, 12, 18].map((h) => (
        <g key={h}>
          <line x1={(h / 24) * W} x2={(h / 24) * W} y1="0" y2={H} className="spark-grid" />
          <text x={(h / 24) * W} y={H + 13} className="spark-text">{`${h}:00`}</text>
        </g>
      ))}
      <path d={area} fill="url(#sparkFill)" />
      <path d={line} className="spark-line" />
    </svg>
  );
}

export default function EnergyView({ go }) {
  const { config, entities } = useHass();
  const cfg = config.energy;
  const f = computeFlow(cfg, entities);
  const history = useSolarHistory(cfg?.solar_power, entities[cfg?.solar_power]?.attributes?.unit_of_measurement);

  if (!cfg) {
    return (
      <div className="view">
        <Header title="Energy" onSettings={() => go('settings')} />
        <p className="muted">Add an "energy" section to config.json to see solar and power here.</p>
      </div>
    );
  }

  const today = kwh(entities[cfg.solar_today]);
  const sockets = cfg.sockets || [];
  const socketTotal = sockets.reduce((sum, s) => sum + (watts(entities[s.power]) || 0), 0);

  return (
    <div className="view">
      <Header title="Energy" onSettings={() => go('settings')} />
      {f.hasSolar ? (
        <>
          <FlowCard f={f} />

          <div className="stat-row">
            <div className="card stat">
              <div className="stat-value">{formatKwh(today)}</div>
              <div className="stat-label">Solar today</div>
            </div>
            <div className="card stat">
              <div className="stat-value">{f.selfPct != null ? `${f.selfPct}%` : '—'}</div>
              <div className="stat-label">Self-powered now</div>
            </div>
          </div>

          <section className="card">
            <div className="card-title">Solar today</div>
            <Sparkline points={history} />
          </section>
        </>
      ) : (
        <section className="card solar-pending">
          <Icon name="sun" size={28} style={{ color: 'var(--yellow)' }} />
          <div>
            <div className="card-title">Solar isn't connected yet</div>
            <p className="muted small">Once SolarEdge is added in Home Assistant, put its sensors in config.json under "energy" and the power flow appears here.</p>
          </div>
        </section>
      )}

      {sockets.length > 0 && (
        <section className="section">
          <h2>
            Smart sockets <span className="muted small">{formatPower(socketTotal)} now</span>
          </h2>
          <div className="card rows">
            {sockets.map((s) => (
              <div className="row socket-row" key={s.name}>
                <span className="row-icon" style={{ color: 'var(--green)' }}>
                  <Icon name="plug" size={20} />
                </span>
                <span className="row-name">
                  {s.name}
                  <small>
                    Today {formatKwh(kwh(entities[s.today]))} · Month {formatKwh(kwh(entities[s.month]))}
                  </small>
                </span>
                <span className="row-value">{formatPower(watts(entities[s.power]))}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
