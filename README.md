# Home Control

One dark-glass app for every smart device in the house, built on [Home Assistant](https://www.home-assistant.io). Home Assistant talks to the devices; Home Control is the interface you actually want to use on your phone.

Tested with Sonoff (eWeLink) lights, sockets and blinds, a gate on homee, a Govee LED strip, Sony Bravia TVs, a Yamaha receiver, a JBL soundbar, a Roborock vacuum and a Home Connect dishwasher and dryer. Anything Home Assistant supports can be added in the config.

**Try it without Home Assistant:** run the demo (below) or open the app with `?demo` at the end of the address.

## Features

- **Home:** greeting, live status chips, scenes, a hold-to-open gate card, weather and solar, favourites, recent activity (doorbell, small door, gate) and a camera preview; sections can be reordered or hidden
- **Scenes:** Movie night, Good morning, Good night and Leaving home, built from your rooms and editable in the app; they never switch the gate, doors or locks
- **Edit in the app:** add, remove and reorder favourites, rooms and their devices
- **Rooms:** a tab per room, tiles that toggle with one tap, sheets for brightness, colour, blind position and TV remotes
- **Backgrounds:** seven colour presets, or one that follows the time of day
- **Appliances:** dishwasher and dryer tiles with progress and time left; the robot vacuum with battery, map, clean / dock / find, suction and mop settings, cleaning of chosen rooms and emptying the dust bin
- **Cameras:** a snapshot list, an all-live grid or your own saved groups, and instant full-screen live video over WebRTC (HLS as a backup); a door station's view has buttons for the small door and the gate
- **Energy:** animated solar / grid / home power flow, today's solar curve, smart-socket usage
- **Safety:** the gate and stopping a running appliance need a press-and-hold; programmes can't be started from the app; Settings has a config check that lists missing entities
- **Secure login:** signs in through Home Assistant's own login page, so no password or token is stored in the code

## Quick start

```bash
npm install
npm run demo     # fake devices at http://localhost:5173/?demo
```

## Use it with your own Home Assistant

1. **Make your config.** Copy `public/config.example.json` to `public/config.json` and replace the entity IDs with yours (Home Assistant → Settings → Devices & services → Entities). `config.json` is in `.gitignore`, so your home's layout never ends up on GitHub.
2. **Build.**

   ```bash
   npm run build    # production files in dist/
   ```

3. **Copy** everything in `dist/` to `config/www/home-control/` on Home Assistant. If `www` is a new folder, restart Home Assistant once.
4. **Open** `http://homeassistant.local/local/home-control/index.html` (your Home Assistant address plus `/local/home-control/index.html`) and sign in.
5. In the app, open **Settings → Config check** to see any entity IDs it can't find.

After the first install you can edit `config.json` straight on Home Assistant. The app reads it fresh every time it opens.

## The config file

`config.json` is the starting point for what the app shows. Changes made inside the app (favourites, rooms, scenes, background, camera groups) are saved to your Home Assistant login, so they follow you between devices and take priority over the file. **Settings → Reset** goes back to the file's rooms and favourites and the starter scenes.

The example file has one of everything:

| Key | What it does |
|---|---|
| `favourites` | Tiles on the Home screen |
| `scenes` | Buttons that run Home Assistant scripts or scenes |
| `gate` | The gate card. Add `impulse` for gates that open, stop and close with one button (like Hörmann on homee) |
| `confirm_on` | Devices that ask before switching on |
| `rooms` | One tab per room, each with its own list of devices |
| `media` | TV remotes (`remote`), an extra entity for HDMI inputs (`inputs_from`) and soundbar switches (`extras`) |
| `remote_commands` | Command names your TV's remote integration expects (Android TV names by default) |
| `appliances` | Dishwasher, dryer and similar machines, with their state, progress and stop button |
| `vacuum` | The robot vacuum's sensors, maps and mop settings |
| `cameras` | Snapshot and live-stream entity per camera (leave empty to find them automatically) |
| `energy` | Solar, grid and smart-socket sensors |
| `names` | Nicer names for devices |

Relay lights such as Sonoff show up in Home Assistant as `switch.`. Any switch with "light" or "lamp" in its name is treated as a light.

## Develop against a real Home Assistant

1. Copy `.env.example` to `.env.local` and set your Home Assistant address.
2. In Home Assistant's `configuration.yaml`:

   ```yaml
   http:
     cors_allowed_origins:
       - http://localhost:5173
   ```

3. Restart Home Assistant, then `npm run dev`.

## How it's built

- React + Vite, no UI library: the dark-glass look is plain CSS.
- `src/ha/live.js` uses `home-assistant-js-websocket` for login (`getAuth`), the WebSocket connection and live entity updates (`subscribeEntities`).
- `src/ha/demo.js` is a fake Home Assistant with simulated lights, blinds, gate, appliances, vacuum, solar and cameras.
- `src/ha/HassProvider.jsx` shares state and `callService` with every screen through React context.
- `src/lib/energy.js` works out the power flow from whichever sensors exist.
- Camera live view uses WebRTC (`camera/webrtc/offer`), the same as Home Assistant's own page. It tries the main stream, then the sub stream (for H.265 cameras), and falls back to HLS (`camera/stream`, native on Safari, `hls.js` elsewhere) and then snapshots.
- Home Assistant lets browsers cache `/local/` files for a long time, so `scripts/no-cache-loader.mjs` makes `index.html` load the newest build from `asset-manifest.json`. Updates show up without clearing the browser cache.

## License

MIT
