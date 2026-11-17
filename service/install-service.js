const path = require('path');
const { Service } = require('node-windows');

const svc = new Service({
    name: 'Status Light',
    description: 'FIRST event status light web server (port 3000)',
    script: path.join(__dirname, '..', 'server.js'),
    workingDirectory: path.join(__dirname, '..'),
});

svc.on('install', () => {
    console.log('Service installed. Starting...');
    svc.start();
});
svc.on('alreadyinstalled', () => console.log('Service is already installed.'));
svc.on('start', () => console.log('Service started. Status light: http://localhost:3000  Controls: http://localhost:3000/controls'));
svc.on('error', (e) => console.error('Error:', e));

svc.install();
