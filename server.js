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

io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);

    // Send the current state of the light switch to the new user
    socket.emit('state_change', isLightOn);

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
        isLightOn = state;
        // Broadcast the new state to all clients including the sender
        // We broadcast to all to ensure perfectly sync'd states
        io.emit('state_change', isLightOn);
    });

    // Handle disconnects
    socket.on('disconnect', () => {
        console.log(`User disconnected: ${socket.id}`);
        delete players[socket.id];
        io.emit('player_disconnect', socket.id);
    });
});

const PORT = process.env.PORT || 8080;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on port ${PORT}`);
});
