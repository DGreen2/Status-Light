// Logs every message from the FTC Live scorekeeper event stream to a file.
// Usage: node tools/capture-ftc-events.js [host:port] [eventCode] [outFile]
const WebSocket = require('ws');
const fs = require('fs');
const path = require('path');

const host = process.argv[2] || 'localhost:8080';
const code = process.argv[3] || 'dg_test2';
const out = process.argv[4] || path.join(__dirname, 'ftc-capture.log');
const url = `ws://${host}/api/v2/stream/?code=${encodeURIComponent(code)}`;

function log(line) {
    const entry = `${new Date().toISOString()}  ${line}`;
    console.log(entry);
    fs.appendFileSync(out, entry + '\n');
}

function connect() {
    log(`CONNECTING ${url}`);
    const ws = new WebSocket(url);
    ws.on('open', () => log('OPEN'));
    ws.on('message', (data) => log(`MSG ${data.toString()}`));
    ws.on('close', (c, r) => { log(`CLOSE ${c} ${r}`); setTimeout(connect, 2000); });
    ws.on('error', (e) => log(`ERROR ${e.message}`));
}
connect();
