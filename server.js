const express = require('express');
const http = require('http');
const { Server } = require("socket.io");
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Serve static files from the 'client' directory
app.use(express.static(path.join(__dirname, 'client')));

// Global state
let isLightOn = false;
const players = {};
let lightSideTime = 0;
let darkSideTime = 0;
let lastStateChange = Date.now();

function getScores() {
    const now = Date.now();
    const elapsed = now - lastStateChange;
    return {
        lightSide: isLightOn ? lightSideTime + elapsed : lightSideTime,
        darkSide: !isLightOn ? darkSideTime + elapsed : darkSideTime
    };
}

io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);

    // Send the current state of the light switch to the new user
    socket.emit('state_change', isLightOn);
    
    // Send the current score state to the new user
    socket.emit('score_update', getScores());

    // Add new player to our state and notify others
    players[socket.id] = { x: 50, y: 50 }; // Default to center
    io.emit('players_update', players);

    // Handle mouse movements
    socket.on('mousemove', (data) => {
        if (players[socket.id]) {
            players[socket.id] = data;
            // Broadcast the movement to all OTHER clients
            socket.broadcast.emit('mouse_update', { id: socket.id, ...data });
        }
    });

    // Handle light switch toggles
    socket.on('toggle', (state) => {
        const now = Date.now();
        const elapsed = now - lastStateChange;
        if (isLightOn) {
            lightSideTime += elapsed;
        } else {
            darkSideTime += elapsed;
        }
        lastStateChange = now;
        isLightOn = state;
        
        // Broadcast the new state and scores to all clients including the sender
        // We broadcast to all to ensure perfectly sync'd states
        io.emit('state_change', isLightOn);
        io.emit('score_update', getScores());
    });

    // Handle disconnects
    socket.on('disconnect', () => {
        console.log(`User disconnected: ${socket.id}`);
        delete players[socket.id];
        io.emit('player_disconnect', socket.id);
    });
});

// Periodic score updates
setInterval(() => {
    io.emit('score_update', getScores());
}, 1000);

const PORT = process.env.PORT || 8080;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on port ${PORT}`);
});
