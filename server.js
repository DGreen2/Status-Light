const express = require('express');
const http = require('http');
const socketIo = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

let currentStatus = 'red'; // Default status is red
let currentMessage = 'Waiting for Update'; // Default message

// Use an absolute path so this works no matter what folder the service starts in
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

    // Handle color changes
    socket.on('set-status', (color) => {
        currentStatus = color;
        io.emit('status-update', { color });
    });

    // Handle message changes
    socket.on('set-message', (message) => {
        currentMessage = message;
        io.emit('message-update', { message });
    });

    // Handle start flashing green for "SCOREKEEPER READY"
    socket.on('start-flashing-green', () => {
        io.emit('flash-green');
    });

    socket.on('disconnect', () => {
        console.log('user disconnected');
    });
});

server.listen(3000, () => {
    console.log('Server is running on http://localhost:3000');
});
