// A fake Home Assistant so the app can be tried without the Pi.
// Open the app with ?demo at the end of the address to use it.

const SUNRISE = 7.5; // a winter day in central Europe, roughly
const SUNSET = 16.35;
const SOLAR_PEAK_W = 3200;

const hoursNow = () => {
  const d = new Date();
  return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
};

function solarAt(h) {
  if (h <= SUNRISE || h >= SUNSET) return 0;
  const x = (h - SUNRISE) / (SUNSET - SUNRISE);
  return SOLAR_PEAK_W * Math.pow(Math.sin(Math.PI * x), 1.6);
}

function solarEnergyUntil(h) {
  let wh = 0;
  for (let t = 0; t < h; t += 1 / 60) wh += solarAt(t) / 60;
  return wh / 1000;
}

const POWER_W = {
  'light.living_room_ceiling': 18,
  'switch.living_room_floor_lamp': 9,
  'light.bedroom_led_strip': 14,
  'switch.kitchen_light': 12,
  'switch.porch_light': 10,
  'switch.garden_light': 60,
  'switch.office_desk_socket': 85,
  'switch.kitchen_coffee_socket': 4,
  'switch.sauna_heater': 6000,
  'media_player.living_room_tv': 110,
  'media_player.bedroom_tv': 70,
  'media_player.living_room_soundbar': 45,
  'media_player.office_receiver': 70,
};

function cover(name, position, extra = {}) {
  return {
    state: position > 0 ? 'open' : 'closed',
    attributes: { friendly_name: name, current_position: position, supported_features: 15, device_class: 'blind', ...extra },
  };
}

function media(name, extra = {}) {
  return {
    state: 'off',
    attributes: { friendly_name: name, volume_level: 0.25, is_volume_muted: false, supported_features: 0, ...extra },
  };
}

const sw = (name, state = 'off') => ({ state, attributes: { friendly_name: name } });
const sensor = (name, state, unit, extra = {}) => ({
  state: String(state),
  attributes: { friendly_name: name, ...(unit ? { unit_of_measurement: unit } : {}), ...extra },
});
const minutesFromNow = (m) => new Date(Date.now() + m * 60000).toISOString();

function initialStates() {
  const s = {
    // Lights: real bulbs are light.*, relays (like Sonoff) are switch.*
    'light.living_room_ceiling': {
      state: 'on',
      attributes: {
        friendly_name: 'Ceiling light',
        supported_color_modes: ['color_temp'],
        color_mode: 'color_temp',
        brightness: 180,
        color_temp_kelvin: 3000,
        min_color_temp_kelvin: 2200,
        max_color_temp_kelvin: 6500,
      },
    },
    'switch.living_room_floor_lamp': sw('Floor lamp', 'on'),
    'light.bedroom_led_strip': {
      state: 'off',
      attributes: {
        friendly_name: 'LED strip',
        supported_color_modes: ['color_temp', 'rgb'],
        color_mode: 'rgb',
        brightness: 150,
        rgb_color: [255, 120, 60],
        min_color_temp_kelvin: 2000,
        max_color_temp_kelvin: 9000,
        effect_list: ['Sunset', 'Aurora', 'Movie', 'Reading', 'Party'],
      },
    },
    'switch.kitchen_light': sw('Kitchen light'),
    'switch.porch_light': sw('Porch light'),
    'switch.garden_light': sw('Garden light'),
    'switch.office_desk_socket': sw('Desk socket', 'on'),
    'switch.kitchen_coffee_socket': sw('Coffee machine'),
    'switch.sauna_heater': sw('Sauna heater'),

    'cover.living_room_blinds': cover('Living room blinds', 100),
    'cover.kitchen_blinds': cover('Kitchen blinds', 60),
    'cover.bedroom_blinds': cover('Bedroom blinds', 0),
    'cover.terrace_awning': cover('Terrace awning', 0, { device_class: 'awning' }),
    // Gate driven by impulse: the cover shows the state, the button moves it
    'cover.driveway_gate': { state: 'closed', attributes: { friendly_name: 'Gate', device_class: 'gate', supported_features: 0 } },
    'button.driveway_gate_impulse': sensor('Gate impulse', 'unknown'),

    'media_player.living_room_tv': media('Living room TV', { device_class: 'tv', volume_level: 0.12 }),
    'remote.living_room_tv': { state: 'off', attributes: { friendly_name: 'Living room TV' } },
    'media_player.living_room_tv_ip_control': media('Living room TV (IP control)', {
      device_class: 'tv',
      source_list: ['HDMI 1', 'HDMI 2', 'HDMI 3', 'HDMI 4'],
      source: 'HDMI 1',
    }),
    'media_player.bedroom_tv': media('Bedroom TV', { device_class: 'tv', volume_level: 0.1 }),
    'remote.bedroom_tv': { state: 'off', attributes: { friendly_name: 'Bedroom TV' } },
    'media_player.living_room_soundbar': media('Soundbar', {
      device_class: 'speaker',
      source_list: ['TV', 'HDMI', 'Bluetooth', 'Chromecast'],
      volume_level: 0.3,
    }),
    'switch.soundbar_night_mode': sw('Soundbar Night mode'),
    'switch.soundbar_voice_boost': sw('Soundbar Voice boost', 'on'),
    'media_player.office_receiver': media('AV receiver', {
      device_class: 'receiver',
      source_list: ['HDMI1', 'HDMI2', 'AirPlay', 'Spotify', 'Net Radio', 'Bluetooth'],
      sound_mode_list: ['Straight', 'Surround Decoder', 'Movie', 'Music', 'Enhanced'],
      sound_mode: 'Straight',
      volume_level: 0.35,
    }),

    // Home Connect style appliances: dishwasher mid-wash, dryer finished
    'sensor.dishwasher_operation_state': sensor('Dishwasher Operation state', 'run'),
    'switch.dishwasher_power': sw('Dishwasher Power', 'on'),
    'sensor.dishwasher_programme_progress': sensor('Dishwasher Programme progress', 58, '%'),
    'sensor.dishwasher_programme_finish_time': sensor('Dishwasher Programme finish time', minutesFromNow(41), null, { device_class: 'timestamp' }),
    'sensor.dishwasher_door': sensor('Dishwasher Door', 'locked'),
    'select.dishwasher_active_programme': sensor('Dishwasher Active programme', 'dishcare_dishwasher_program_eco_50'),
    'button.dishwasher_stop_programme': sensor('Dishwasher Stop programme', 'unknown'),
    'sensor.dryer_operation_state': sensor('Dryer Operation state', 'finished'),
    'switch.dryer_power': sw('Dryer Power', 'on'),
    'sensor.dryer_programme_progress': sensor('Dryer Programme progress', 100, '%'),
    'sensor.dryer_programme_finish_time': sensor('Dryer Programme finish time', 'unknown'),
    'sensor.dryer_door': sensor('Dryer Door', 'closed'),
    'select.dryer_active_programme': sensor('Dryer Active programme', 'laundry_care_dryer_program_cotton'),
    'button.dryer_stop_programme': sensor('Dryer Stop programme', 'unknown'),

    // Robot vacuum
    'vacuum.robot_vacuum': {
      state: 'docked',
      attributes: { friendly_name: 'Robot vacuum', fan_speed: 'balanced', fan_speed_list: ['quiet', 'balanced', 'turbo', 'max', 'max_plus'] },
    },
    'sensor.robot_vacuum_battery': sensor('Robot vacuum Battery', 100, '%'),
    'sensor.robot_vacuum_status': sensor('Robot vacuum Status', 'charging_complete'),
    'sensor.robot_vacuum_current_room': sensor('Robot vacuum Current room', 'unknown'),
    'sensor.robot_vacuum_cleaning_area': sensor('Robot vacuum Cleaning area', 46.5, 'm²'),
    'sensor.robot_vacuum_cleaning_time': sensor('Robot vacuum Cleaning time', 38, 'min'),
    'sensor.robot_vacuum_vacuum_error': sensor('Robot vacuum Vacuum error', 'none'),
    'sensor.robot_vacuum_dock_error': sensor('Robot vacuum Dock error', 'ok'),
    'select.robot_vacuum_selected_map': sensor('Robot vacuum Selected map', 'Ground floor', null, { options: ['Ground floor', 'First floor'] }),
    'image.robot_vacuum_ground_floor': sensor('Robot vacuum Ground floor', 'ok', null, { entity_picture: 'demo-map:ground' }),
    'image.robot_vacuum_first_floor': sensor('Robot vacuum First floor', 'ok', null, { entity_picture: 'demo-map:first' }),
    'select.robot_vacuum_mop_mode': sensor('Robot vacuum Mop mode', 'standard', null, { options: ['standard', 'deep', 'deep_plus'] }),
    'select.robot_vacuum_mop_intensity': sensor('Robot vacuum Mop intensity', 'moderate', null, { options: ['off', 'mild', 'moderate', 'intense'] }),
    'switch.robot_vacuum_dock_dust_emptying': sw('Robot vacuum Dock Dust emptying'),
    'switch.robot_vacuum_do_not_disturb': sw('Robot vacuum Do not disturb', 'on'),

    // Scenes (Home Assistant scripts)
    'script.movie_night': sw('Movie night'),
    'script.good_morning': sw('Good morning'),
    'script.good_night': sw('Good night'),

    // Solar and smart-socket metering
    'sensor.solar_power': sensor('Solar power', 0, 'W', { device_class: 'power' }),
    'sensor.grid_power': sensor('Grid power', 0, 'W', { device_class: 'power' }),
    'sensor.solar_energy_today': sensor('Solar energy today', 0, 'kWh'),
    'sensor.office_desk_socket_power': sensor('Desk socket Power', 85, 'W', { device_class: 'power' }),
    'sensor.office_desk_socket_energy_day': sensor('Desk socket Energy day', 0.61, 'kWh'),
    'sensor.office_desk_socket_energy_month': sensor('Desk socket Energy month', 14.2, 'kWh'),
    'sensor.kitchen_coffee_socket_power': sensor('Coffee machine Power', 0, 'W', { device_class: 'power' }),
    'sensor.kitchen_coffee_socket_energy_day': sensor('Coffee machine Energy day', 0.18, 'kWh'),
    'sensor.kitchen_coffee_socket_energy_month': sensor('Coffee machine Energy month', 4.9, 'kWh'),
  };

  for (const [key, name] of [
    ['front_yard', 'Front yard'],
    ['driveway', 'Driveway'],
    ['garden', 'Garden'],
  ]) {
    s[`camera.${key}_main`] = { state: 'streaming', attributes: { friendly_name: `${name} Main`, entity_picture: `demo:${key}` } };
    s[`camera.${key}_sub`] = { state: 'streaming', attributes: { friendly_name: `${name} Sub`, entity_picture: `demo:${key}` } };
  }

  const out = {};
  const now = new Date().toISOString();
  for (const [id, e] of Object.entries(s)) {
    out[id] = { entity_id: id, last_changed: now, last_updated: now, ...e };
  }
  return out;
}

const CAMERA_LOOKS = {
  front_yard: { sky: ['#0e1a33', '#2a3f6b'], ground: '#1b2a1f', label: 'FRONT YARD' },
  driveway: { sky: ['#141428', '#3b2d52'], ground: '#25252b', label: 'DRIVEWAY' },
  garden: { sky: ['#0b1f2a', '#1f4a55'], ground: '#17301e', label: 'GARDEN' },
};

function cameraSvg(key) {
  const look = CAMERA_LOOKS[key] || CAMERA_LOOKS.front_yard;
  const t = new Date();
  const stamp = `${t.toLocaleDateString('en-GB')} ${t.toLocaleTimeString('en-GB')}`;
  const sway = Math.sin(t.getTime() / 900) * 6;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
  <defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${look.sky[0]}"/><stop offset="1" stop-color="${look.sky[1]}"/></linearGradient></defs>
  <rect width="640" height="360" fill="url(#s)"/>
  <rect y="250" width="640" height="110" fill="${look.ground}"/>
  <path d="M90 250V170l70-50 70 50v80z" fill="#0a0d14" opacity=".85"/>
  <rect x="140" y="200" width="22" height="30" fill="#f6c768" opacity=".7"/>
  <path d="M430 250c0-60 ${30 + sway} -110 ${30 + sway} -110s30 50 30 110z" fill="#0c1a12"/>
  <path d="M520 250c0-40 ${20 + sway / 2} -80 ${20 + sway / 2} -80s20 40 20 80z" fill="#0c1a12"/>
  <path d="M260 360 330 250h40l90 110z" fill="#2c2f36" opacity=".6"/>
  <rect x="14" y="14" width="260" height="26" rx="4" fill="#000" opacity=".45"/>
  <text x="24" y="32" font-family="Menlo,monospace" font-size="15" fill="#e8ecf4">${stamp}</text>
  <text x="626" y="346" font-family="Menlo,monospace" font-size="14" fill="#e8ecf4" text-anchor="end" opacity=".8">${look.label} · DEMO</text>
</svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function mapSvg(which) {
  const rooms =
    which === 'first'
      ? [[40, 40, 220, 150, 'Bedroom'], [270, 40, 130, 150, 'Bath'], [40, 200, 360, 120, 'Study']]
      : [[40, 40, 200, 170, 'Living room'], [250, 40, 150, 110, 'Kitchen'], [250, 160, 150, 160, 'Office'], [40, 220, 200, 100, 'Dining']];
  const fills = ['#3d9bff', '#30d158', '#ffb340', '#bf5af2'];
  const body = rooms
    .map(
      ([x, y, w, h, n], i) =>
        `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fills[i]}" fill-opacity=".22" stroke="${fills[i]}" stroke-opacity=".6" stroke-width="2"/>` +
        `<text x="${x + w / 2}" y="${y + h / 2 + 5}" font-family="-apple-system,sans-serif" font-size="15" fill="#e8ecf4" text-anchor="middle" opacity=".8">${n}</text>`,
    )
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 360"><rect width="440" height="360" fill="#0b0e15"/>${body}<circle cx="330" cy="300" r="7" fill="#64d2ff"/></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

export function createDemoApi() {
  let states = initialStates();
  const listeners = new Set();
  const moving = {};

  const emit = () => {
    const snapshot = { ...states };
    listeners.forEach((cb) => cb(snapshot));
  };

  const patch = (id, change) => {
    const prev = states[id];
    if (!prev) return;
    states[id] = {
      ...prev,
      ...change,
      attributes: { ...prev.attributes, ...(change.attributes || {}) },
      last_updated: new Date().toISOString(),
      last_changed: change.state && change.state !== prev.state ? new Date().toISOString() : prev.last_changed,
    };
  };

  function updateEnergy() {
    const h = hoursNow();
    const noise = 1 + (Math.random() - 0.5) * 0.06;
    const solar = Math.round(solarAt(h) * noise);
    let load = 420 + Math.round(Math.random() * 60);
    for (const [id, w] of Object.entries(POWER_W)) {
      const e = states[id];
      if (!e) continue;
      const on = id.startsWith('media_player') ? !['off', 'standby'].includes(e.state) : e.state === 'on';
      if (on) load += w;
    }
    if (states['sensor.solar_power']) {
      patch('sensor.solar_power', { state: String(solar) });
      patch('sensor.grid_power', { state: String(solar - load) }); // positive = exporting
      patch('sensor.solar_energy_today', { state: solarEnergyUntil(h).toFixed(2) });
    }
    tickAppliances();
    tickVacuum();
    patch('sensor.office_desk_socket_power', { state: states['switch.office_desk_socket'].state === 'on' ? '85.4' : '0' });
    patch('sensor.kitchen_coffee_socket_power', { state: states['switch.kitchen_coffee_socket'].state === 'on' ? '3.8' : '0' });
  }

  function moveCover(id, target) {
    clearInterval(moving[id]);
    const e = states[id];
    const hasPosition = typeof e.attributes.current_position === 'number';
    if (!hasPosition) {
      // Gate: no position, just opening -> open after a few seconds
      const opening = target > 0;
      patch(id, { state: opening ? 'opening' : 'closing' });
      emit();
      moving[id] = setTimeout(() => {
        patch(id, { state: opening ? 'open' : 'closed' });
        emit();
      }, 5000);
      return;
    }
    const start = e.attributes.current_position;
    if (start === target) return;
    patch(id, { state: target > start ? 'opening' : 'closing' });
    emit();
    moving[id] = setInterval(() => {
      const pos = states[id].attributes.current_position;
      const step = target > pos ? Math.min(5, target - pos) : -Math.min(5, pos - target);
      const next = pos + step;
      const done = next === target;
      patch(id, {
        state: done ? (next > 0 ? 'open' : 'closed') : states[id].state,
        attributes: { current_position: next },
      });
      if (done) clearInterval(moving[id]);
      emit();
    }, 250);
  }

  function stopCover(id) {
    clearInterval(moving[id]);
    clearTimeout(moving[id]);
    const e = states[id];
    const pos = e.attributes.current_position;
    patch(id, { state: typeof pos === 'number' ? (pos > 0 ? 'open' : 'closed') : 'open' });
  }

  const isOn = (id) => {
    const e = states[id];
    if (!e) return false;
    if (id.startsWith('media_player')) return !['off', 'standby'].includes(e.state);
    if (id.startsWith('cover')) return e.state !== 'closed';
    return e.state === 'on';
  };

  function setPower(id, on, extra = {}) {
    const e = states[id];
    if (!e || e.state === 'unavailable') return;
    const domain = id.split('.')[0];
    if (domain === 'media_player') {
      patch(id, { state: on ? 'on' : 'off', attributes: on ? { source: e.attributes.source || e.attributes.source_list?.[0] } : {} });
      const remote = id.replace('media_player.', 'remote.');
      if (states[remote]) patch(remote, { state: on ? 'on' : 'off' });
    } else if (domain === 'cover') {
      moveCover(id, on ? 100 : 0);
    } else {
      patch(id, { state: on ? 'on' : 'off', attributes: extra });
    }
  }

  const SCRIPTS = {
    'script.movie_night': () => {
      setPower('light.living_room_ceiling', false);
      setPower('switch.living_room_floor_lamp', false);
      setPower('light.bedroom_led_strip', true, { effect: 'Movie' });
      moveCover('cover.living_room_blinds', 0);
      setPower('media_player.living_room_tv', true);
      setPower('media_player.living_room_soundbar', true);
    },
    'script.good_morning': () => {
      moveCover('cover.living_room_blinds', 100);
      moveCover('cover.kitchen_blinds', 100);
      moveCover('cover.bedroom_blinds', 100);
      setPower('switch.kitchen_light', true);
      setPower('switch.kitchen_coffee_socket', true);
    },
    'script.good_night': () => {
      for (const id of Object.keys(states)) {
        if (id.startsWith('light.') || /light|lamp/.test(id)) setPower(id, false);
        if (id.startsWith('media_player.')) setPower(id, false);
      }
      moveCover('cover.living_room_blinds', 0);
      moveCover('cover.kitchen_blinds', 0);
      moveCover('cover.bedroom_blinds', 0);
    },
  };

  function tickAppliances() {
    for (const base of ['sensor.dishwasher', 'sensor.dryer']) {
      const st = states[`${base}_operation_state`];
      if (st?.state !== 'run') continue;
      const p = Math.min(100, Number(states[`${base}_programme_progress`].state) + 1);
      patch(`${base}_programme_progress`, { state: String(p) });
      if (p >= 100) {
        patch(`${base}_operation_state`, { state: 'finished' });
        patch(`${base}_programme_finish_time`, { state: 'unknown' });
        patch(`${base}_door`, { state: 'closed' });
      }
    }
  }

  const VAC = 'vacuum.robot_vacuum';
  const VAC_ROOMS = ['Living room', 'Kitchen', 'Bedroom', 'Office'];
  function tickVacuum() {
    const v = states[VAC];
    const bat = 'sensor.robot_vacuum_battery';
    const b = Number(states[bat].state);
    if (v.state === 'cleaning') {
      patch(bat, { state: String(Math.max(5, b - 1)) });
      const room = VAC_ROOMS[Math.floor(Date.now() / 12000) % VAC_ROOMS.length];
      patch('sensor.robot_vacuum_current_room', { state: room });
      const t = Number(states['sensor.robot_vacuum_cleaning_time'].state);
      patch('sensor.robot_vacuum_cleaning_time', { state: String(t + 1) });
    } else if (v.state === 'docked' && b < 100) {
      patch(bat, { state: String(Math.min(100, b + 2)) });
      patch('sensor.robot_vacuum_status', { state: b + 2 >= 100 ? 'charging_complete' : 'charging' });
    }
  }

  function vacuumService(service, data) {
    const status = 'sensor.robot_vacuum_status';
    clearTimeout(moving[VAC]);
    if (service === 'start' || service === 'send_command') {
      if (states[VAC].state !== 'paused') patch('sensor.robot_vacuum_cleaning_time', { state: '0' });
      patch(VAC, { state: 'cleaning' });
      patch(status, { state: 'cleaning' });
    } else if (service === 'pause' || service === 'stop') {
      patch(VAC, { state: 'paused' });
      patch(status, { state: 'paused' });
    } else if (service === 'return_to_base') {
      patch(VAC, { state: 'returning' });
      patch(status, { state: 'returning_home' });
      moving[VAC] = setTimeout(() => {
        patch(VAC, { state: 'docked' });
        patch(status, { state: 'charging' });
        patch('sensor.robot_vacuum_current_room', { state: 'unknown' });
        emit();
      }, 6000);
    } else if (service === 'set_fan_speed') {
      patch(VAC, { attributes: { fan_speed: data.fan_speed } });
    }
  }

  function pressButton(id) {
    if (id === 'button.driveway_gate_impulse') {
      // Impulse: closed -> opens, moving -> stops, open -> closes
      const gate = 'cover.driveway_gate';
      const st = states[gate].state;
      if (st === 'opening' || st === 'closing') stopCover(gate);
      else moveCover(gate, st === 'closed' ? 100 : 0);
      return;
    }
    const m = /^button\.(.+)_stop_programme$/.exec(id);
    if (!m) return;
    const base = `sensor.${m[1]}`;
    patch(`${base}_operation_state`, { state: 'aborting' });
    setTimeout(() => {
      patch(`${base}_operation_state`, { state: 'ready' });
      patch(`${base}_programme_progress`, { state: '0' });
      patch(`${base}_programme_finish_time`, { state: 'unknown' });
      patch(`${base}_door`, { state: 'closed' });
      emit();
    }, 2000);
  }

  function handle(domain, service, data = {}) {
    const ids = [].concat(data.entity_id || []);
    for (const id of ids) {
      const e = states[id];
      if (!e) continue;
      const d = id.split('.')[0];

      if (d === 'vacuum') {
        vacuumService(service, data);
        continue;
      }
      if (d === 'button') {
        pressButton(id);
        continue;
      }
      if (d === 'script') {
        patch(id, { state: 'on' });
        SCRIPTS[id]?.();
        setTimeout(() => {
          patch(id, { state: 'off' });
          emit();
        }, 1500);
        continue;
      }

      switch (service) {
        case 'toggle':
          setPower(id, !isOn(id));
          break;
        case 'turn_on': {
          const extra = {};
          if (data.brightness_pct != null) extra.brightness = Math.round((data.brightness_pct / 100) * 255);
          if (data.rgb_color) Object.assign(extra, { rgb_color: data.rgb_color, color_mode: 'rgb', effect: null });
          if (data.color_temp_kelvin) Object.assign(extra, { color_temp_kelvin: data.color_temp_kelvin, color_mode: 'color_temp', effect: null });
          if (data.effect) extra.effect = data.effect;
          if (d === 'light' && e.state === 'on') patch(id, { attributes: extra });
          else setPower(id, true, extra);
          break;
        }
        case 'turn_off':
          setPower(id, false);
          break;
        case 'open_cover':
          moveCover(id, 100);
          break;
        case 'close_cover':
          moveCover(id, 0);
          break;
        case 'stop_cover':
          stopCover(id);
          break;
        case 'set_cover_position':
          moveCover(id, data.position);
          break;
        case 'volume_set':
          patch(id, { attributes: { volume_level: data.volume_level, is_volume_muted: false } });
          break;
        case 'volume_up':
        case 'volume_down': {
          const v = e.attributes.volume_level ?? 0.2;
          patch(id, { attributes: { volume_level: Math.max(0, Math.min(1, v + (service === 'volume_up' ? 0.02 : -0.02))) } });
          break;
        }
        case 'volume_mute':
          patch(id, { attributes: { is_volume_muted: data.is_volume_muted } });
          break;
        case 'select_source':
          patch(id, { attributes: { source: data.source } });
          break;
        case 'select_sound_mode':
          patch(id, { attributes: { sound_mode: data.sound_mode } });
          break;
        case 'media_play_pause':
          patch(id, { state: e.state === 'playing' ? 'paused' : 'playing' });
          break;
        case 'select_option':
          patch(id, { state: data.option });
          break;
        default:
          break; // remote.send_command, button.press: nothing to show
      }
    }
    updateEnergy();
    emit();
  }

  updateEnergy();
  const energyTimer = setInterval(() => {
    updateEnergy();
    emit();
  }, 4000);

  return {
    mode: 'demo',
    hassUrl: '',
    subscribeEntities(cb) {
      listeners.add(cb);
      cb({ ...states });
      return () => listeners.delete(cb);
    },
    async callService(domain, service, data) {
      await new Promise((r) => setTimeout(r, 120));
      if (data?.entity_id && [].concat(data.entity_id).some((id) => states[id]?.state === 'unavailable')) {
        throw new Error('That device is offline.');
      }
      handle(domain, service, data);
    },
    async callServiceWithResponse(domain, service, data, target) {
      if (domain !== 'roborock' || service !== 'get_maps') throw new Error('Not available in the demo.');
      const floor = states['select.robot_vacuum_selected_map']?.state || 'Ground floor';
      return { [target.entity_id]: { maps: [{ flag: 0, name: floor, rooms: { 16: 'Kitchen', 17: 'Living room', 18: 'Hallway', 19: 'Bathroom' } }] } };
    },
    async send(message) {
      if (message.type === 'history/history_during_period') {
        const result = {};
        for (const id of message.entity_ids) {
          if (id !== 'sensor.solar_power') continue;
          const start = new Date();
          start.setHours(0, 0, 0, 0);
          const points = [];
          const end = hoursNow();
          for (let h = 0; h <= end; h += 1 / 12) {
            points.push({ s: String(Math.round(solarAt(h) * (1 + (Math.random() - 0.5) * 0.08))), lu: start.getTime() / 1000 + h * 3600 });
          }
          result[id] = points;
        }
        return result;
      }
      if (message.type === 'camera/stream') {
        throw new Error('Live video is not available in the demo.');
      }
      return null;
    },
    getUser: async () => ({ name: 'Demo', is_admin: true }),
    url: (path) => path,
    snapshotUrl(entity) {
      const pic = entity?.attributes?.entity_picture || '';
      if (pic.startsWith('demo-map:')) return mapSvg(pic.replace('demo-map:', ''));
      return cameraSvg(pic.replace('demo:', ''));
    },
    onStatus: () => () => {},
    logout() {
      clearInterval(energyTimer);
      location.href = location.pathname;
    },
  };
}
