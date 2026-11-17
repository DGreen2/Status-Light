const express = require('express');
const http = require('http');
const fs = require('fs');
const path = require('path');
const socketIo = require('socket.io');
const WebSocket = require('ws');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

const CONFIG_FILE = path.join(__dirname, 'auto-config.json');
const MATCH_DURATION_MS = (2 * 60 + 45) * 1000; // 2:45 after MATCH_START -> WAITING FOR REF (includes FTC Live signal delay)

let currentStatus = 'red'; // Default status is red
let currentMessage = 'STATUS LIGHT SERVICE STARTED'; // Default message

// ---- Light actions (same effect as the buttons on the controls page) ----
function setStatus(color) {
    currentStatus = color;
    io.emit('status-update', { color });
}

function setMessage(message) {
    currentMessage = message;
    io.emit('message-update', { message });
}

function quickMessage(message, color) {
    setStatus(color);
    setMessage(message);
}

function scorekeeperReady() {
    quickMessage('SCOREKEEPER READY', 'green');
    io.emit('flash-green');
}

// ---- FTC Live automation ----
// auto.enabled: true = follow FTC Live, false = manual only
let auto = { enabled: false, host: 'localhost:8080', event: '' };
let autoConnected = false;
let autoError = '';
let ftcSocket = null;
let reconnectTimer = null;
let matchTimer = null;

try {
    auto = { ...auto, ...JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')) };
} catch (e) { /* no saved config yet */ }

function saveConfig() {
    try {
        fs.writeFileSync(CONFIG_FILE, JSON.stringify(auto, null, 2));
    } catch (e) {
        console.error('Could not save auto-config.json:', e.message);
    }
}

function broadcastAuto(target = io) {
    target.emit('auto-config', { ...auto, connected: autoConnected, error: autoError });
}

// FTC Live message -> action. Messages not listed here are ignored.
const FTC_ACTIONS = {
    INIT_SUBMITTED: () => scorekeeperReady(),
    MATCH_START: () => {
        quickMessage('MATCH IN PROGRESS', 'orange');
        matchTimer = setTimeout(() => {
            matchTimer = null;
            quickMessage('WAITING FOR REF', 'stripes-white-black');
        }, MATCH_DURATION_MS);
    },
    MATCH_COMMIT: () => quickMessage('READY TO POST SCORES', 'purple'),
    MATCH_POST: () => quickMessage('STANDBY', 'red'),
};

function handleFtcMessage(raw) {
    const text = raw.toString();
    if (text === 'pong') return;
    let msg;
    try { msg = JSON.parse(text); } catch (e) { return; }
    const type = msg.updateType;
    console.log('FTC Live:', type);

    // An abort is the only thing that stops the match countdown early
    if (type === 'MATCH_ABORT') {
        clearTimeout(matchTimer);
        matchTimer = null;
        // Same as typing MATCH ABORTED in the custom message box + Update Message, with a flashing red light
        setStatus('red');
        setMessage('MATCH ABORTED');
        io.emit('flash-color', { color: 'red' });
        return;
    }

    // While the match countdown is running, ignore everything else from FTC Live
    // (e.g. the other field loading or committing a match)
    if (matchTimer) return;

    if (FTC_ACTIONS[type]) FTC_ACTIONS[type]();
}

function disconnectFtc() {
    clearTimeout(reconnectTimer);
    clearTimeout(matchTimer);
    matchTimer = null;
    if (ftcSocket) {
        ftcSocket.removeAllListeners();
        ftcSocket.on('error', () => {});
        ftcSocket.terminate();
        ftcSocket = null;
    }
    autoConnected = false;
}

function connectFtc() {
    disconnectFtc();
    if (!auto.enabled) { autoError = ''; broadcastAuto(); return; }

    const url = `ws://${auto.host}/api/v2/stream/?code=${encodeURIComponent(auto.event)}`;
    console.log('Connecting to FTC Live:', url);
    const ws = new WebSocket(url);
    ftcSocket = ws;

    ws.on('open', () => {
        autoConnected = true;
        autoError = '';
        console.log('FTC Live connected');
        broadcastAuto();
    });
    ws.on('message', handleFtcMessage);
    ws.on('error', (e) => { autoError = e.message; });
    ws.on('close', () => {
        if (ftcSocket !== ws) return; // replaced by a newer connection
        autoConnected = false;
        broadcastAuto();
        reconnectTimer = setTimeout(connectFtc, 3000);
    });
}

// Only allow plain hostnames/IPs with an optional port, and simple event codes
const HOST_RE = /^[A-Za-z0-9.\-]+(:\d{1,5})?$/;
const EVENT_RE = /^[A-Za-z0-9_\-]+$/;

app.use(express.static(__dirname + '/public'));

// Serve the control panel
app.get('/controls', (req, res) => {
    res.sendFile(__dirname + '/public/controls.html');
});

// Serve the status light page
app.get('/', (req, res) => {
    res.sendFile(__dirname + '/public/status-light.html');
});

io.on('connection', (socket) => {
    console.log('a user connected');

    // Emit the current status and message when a new user connects
    socket.emit('status-update', { color: currentStatus });
    socket.emit('message-update', { message: currentMessage });
    broadcastAuto(socket);

    // Handle color changes
    socket.on('set-status', (color) => {
        setStatus(color);
    });

    // Handle message changes
    socket.on('set-message', (message) => {
        setMessage(message);
    });

    // Handle start flashing green for "SCOREKEEPER READY"
    socket.on('start-flashing-green', () => {
        io.emit('flash-green');
    });

    // Switch between manual and FTC Live automated control
    socket.on('set-auto-config', (cfg) => {
        if (!cfg || typeof cfg !== 'object') return;
        const next = {
            enabled: !!cfg.enabled,
            host: String(cfg.host || '').trim(),
            event: String(cfg.event || '').trim(),
        };
        if (next.enabled && (!HOST_RE.test(next.host) || !EVENT_RE.test(next.event))) {
            autoError = 'Enter a valid host:port and event code';
            broadcastAuto();
            return;
        }
        auto = next;
        saveConfig();
        connectFtc();
        broadcastAuto();
    });

    socket.on('disconnect', () => {
        console.log('user disconnected');
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
    connectFtc(); // resume automation if it was enabled before a restart
});
