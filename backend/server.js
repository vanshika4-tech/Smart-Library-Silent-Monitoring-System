const express = require('express');
const cors = require('cors');
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');

const apiRoutes = require('./routes/api');
const db = require('./database'); // Import DB

const app = express();
const server = http.createServer(app);

// 🔥 Socket.IO setup
const io = new Server(server, {
  cors: { origin: "*" }
});

const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Serve frontend
app.use(express.static(path.join(__dirname, '../frontend')));

// API Routes
app.use('/api', apiRoutes);

// 🔥 NEW: ESP sends data here
app.post('/data', (req, res) => {
  const data = req.body;
  const zone = data.zone || 'Zone A';
  const noise = Number(data.sound || data.noise || 0);
  const motion = Boolean(data.motion);
  const distance = Number(data.distance || 0);

  console.log(`[${zone}] ESP DATA:`, data);

  // Insert into DB
  db.run(`INSERT INTO sensor_data (noise, motion, distance) VALUES (?, ?, ?)`, [noise, motion, distance], function (err) {
    if (err) console.error("Error saving sensor data:", err.message);
  });

  // Log
  const logMessage = `[${zone}] Noise: ${noise}dB, Motion: ${motion}, Distance: ${distance}cm`;
  db.run(`INSERT INTO logs (type, message) VALUES (?, ?)`, ['SENSOR', logMessage], function (err) {
    if (!err) {
      io.emit('newLog', { id: this.lastID, type: 'SENSOR', message: logMessage, timestamp: new Date() });
    }
  });

  // Alert check
  if (noise > 60) {
    const alertMsg = `[${zone}] High noise level detected: ${noise} dB`;
    db.run(`INSERT INTO alerts (severity, message) VALUES (?, ?)`, ['High', alertMsg], function (err) {
      if (!err) {
        io.emit('newAlert', { id: this.lastID, severity: 'High', message: alertMsg, timestamp: new Date() });
      }
    });
  }

  if (motion) {
    const alertMsg = `[${zone}] Motion detected by PIR sensor`;
    db.run(`INSERT INTO alerts (severity, message) VALUES (?, ?)`, ['Medium', alertMsg], function (err) {
      if (!err) {
        io.emit('newAlert', { id: this.lastID, severity: 'Medium', message: alertMsg, timestamp: new Date() });
      }
    });
  }

  // 🔥 NEW: MPU6050 Alerts
  if (data.tilt) {
    const alertMsg = `[${zone}] CRITICAL: Robot tipped over! (Fall Detected)`;
    db.run(`INSERT INTO alerts (severity, message) VALUES (?, ?)`, ['High', alertMsg], function (err) {
      if (!err) {
        io.emit('newAlert', { id: this.lastID, severity: 'High', message: alertMsg, timestamp: new Date() });
      }
    });
  }

  if (data.impact) {
    const alertMsg = `[${zone}] SECURITY: Tampering detected! (Impact Detected)`;
    db.run(`INSERT INTO alerts (severity, message) VALUES (?, ?)`, ['High', alertMsg], function (err) {
      if (!err) {
        io.emit('newAlert', { id: this.lastID, severity: 'High', message: alertMsg, timestamp: new Date() });
      }
    });
  }

  // send to dashboard instantly
  io.emit("sensorData", data);

  res.send("OK");
});

// Catch-all
app.get('*', (req, res) => {
  if (req.url.startsWith('/api')) {
    return res.status(404).json({ error: 'API route not found' });
  }
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`http://localhost:${PORT}`);
});