# Status Light

A web-based status light for FIRST events. One screen (or many tablets) shows a big fullscreen color and message, and a control page changes it. The light can be driven by hand or follow match events from FTC Live (the FIRST Tech Challenge scorekeeper) automatically.

## Pages

| URL | What it is |
|---|---|
| `http://<host>:3000/` | The status light. Open it fullscreen on the tablets/displays. |
| `http://<host>:3000/controls` | The control panel for the operator. |

Replace `<host>` with the computer running the server (`localhost` on that computer). Everything updates live over Socket.io, so all open screens change at once.

## Install on the event computer (Windows)

Requires [Node.js](https://nodejs.org/) (LTS).

1. Clone or download this repo.
2. Double-click **`Install Service.bat`** and approve the admin prompt. It will:
   - run `npm install` if needed,
   - open TCP port 3000 in Windows Firewall,
   - install and start a Windows service named **Status Light** that starts at boot and runs hidden.
3. Open `http://localhost:3000/controls`.

To remove it, double-click **`Uninstall Service.bat`** (removes the service and the firewall rule).

If you edit `server.js`, restart the service (`services.msc` -> Status Light -> Restart). Changes to files in `public/` only need a browser refresh.

### Running without the service (development)

```bash
npm install
npm start
```

To use a different port, set the `PORT` environment variable first (PowerShell: `$env:PORT=3100; node server.js`). Don't run it on port 3000 while the service is running: only one program can use a port.

## Controls page

- **Green / Yellow / Red** set the light color. (The Yellow button sets orange, which is easier to read.)
- **Custom message** box and **Update Message** button set the text on the light.
- **Quick buttons** set a preset message and color: WAITING FOR RED / BLUE / BOTH ALLIANCES, READY TO POST SCORES, WAITING FOR REF, TECHNICAL ISSUE, MATCH IN PROGRESS, STANDBY, and SCOREKEEPER READY (flashing green).
- WAITING FOR BOTH ALLIANCES shows red/blue stripes on the light, and WAITING FOR REF shows white/black stripes.
- A one-line **live preview** of the light is pinned to the bottom of the page.

## FTC Live automation

Switch the controls page from **Manual** to **Automated (FTC Live)**, enter the scorekeeper's `host:port` (for example `localhost:8080`) and the event code, and click **Connect**. The button is green and says "Connected" when linked, and red when it can't reach FTC Live (it keeps retrying). The settings are saved in `auto-config.json` (not committed), so the service resumes after a reboot.

The server listens to the scorekeeper event stream at `ws://<host>/api/v2/stream/?code=<event>` and reacts to:

| FTC Live message | Light |
|---|---|
| `INIT_SUBMITTED` | SCOREKEEPER READY (flashing green) |
| `MATCH_START` | MATCH IN PROGRESS (orange), starts a 2:45 timer |
| 2:45 after start | WAITING FOR REF |
| `MATCH_COMMIT` | READY TO POST SCORES |
| `MATCH_POST` | STANDBY |
| `MATCH_ABORT` | MATCH ABORTED (flashing red), cancels the timer |

Notes:

- While the 2:45 timer is counting down, other FTC Live events are ignored (for example the other field loading or committing). Only an abort cancels it.
- `MATCH_LOAD`, `SHOW_PREVIEW` and `SHOW_MATCH` are received but do nothing.
- The manual buttons always work and override the light until the next automated event.
- Events from every field are treated the same; there is no per-field filter.
- Tested with FTC Live v8.0.3.

### Capturing FTC Live messages

`tools/capture-ftc-events.js` logs every raw message from the event stream to a file. This is how the event names above were found, and it's useful if a future FTC Live version changes them.

```bash
node tools/capture-ftc-events.js localhost:8080 my_event_code tools/capture.log
```

## How it works

- `server.js` - Express + Socket.io server. Holds the current color and message in memory (they reset to red / "STATUS LIGHT SERVICE STARTED" when the server restarts), and runs the FTC Live listener.
- `public/status-light.html` - the light display. `/?compact` is the one-line version used by the preview strip.
- `public/controls.html` - the operator control panel.
- `service/` - install/uninstall scripts for the Windows service (via [node-windows](https://github.com/coreybutler/node-windows)).
- `tools/` - the FTC Live capture script.

## Troubleshooting

- **Service shows Running for a few seconds, then stops:** another copy of the server is already using port 3000 (for example one started from VS Code or a terminal). Stop that one, then start the service.
- **Other devices can't open the page:** check that the firewall rule "Status Light" exists (the install script creates it) and that you're using the right IP address and port 3000.
- **Controls page says "Not connected":** check the FTC Live host:port and event code, and that the scorekeeper is running.
- **Freshly cloned and nothing runs:** run `npm install` first (`node_modules` is not stored in the repo).

## Security note

There is no login. Anyone on the same network who can reach port 3000 can open `/controls` and change the light. Use it on a closed event network.
