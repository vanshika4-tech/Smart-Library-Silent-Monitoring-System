const express = require('express');
const router = express.Router();
const db = require('../database');

// GET route to fetch current data and historical logs/alerts
router.get('/history', (req, res) => {
    // We execute queries in parallel
    const getSensors = new Promise((resolve, reject) => {
        db.get(`SELECT noise, motion, distance, timestamp FROM sensor_data ORDER BY id DESC LIMIT 1`, (err, row) => {
            if (err) return reject(err);
            resolve(row || { noise: 0, motion: false, distance: 0 });
        });
    });

    const getAlerts = new Promise((resolve, reject) => {
        db.all(`SELECT id, severity, message, timestamp FROM alerts ORDER BY id DESC LIMIT 20`, (err, rows) => {
            if (err) return reject(err);
            resolve(rows || []);
        });
    });

    const getLogs = new Promise((resolve, reject) => {
        db.all(`SELECT id, type, message, timestamp FROM logs ORDER BY id DESC LIMIT 50`, (err, rows) => {
            if (err) return reject(err);
            resolve(rows || []);
        });
    });

    Promise.all([getSensors, getAlerts, getLogs])
        .then(([sensors, alerts, logs]) => {
            // Ensure SQLite timestamps (which are UTC) have 'Z' appended so JS parses them as UTC correctly.
            if (sensors && sensors.timestamp && !sensors.timestamp.endsWith('Z')) {
                sensors.timestamp += 'Z';
            }
            if (alerts) {
                alerts.forEach(a => { if (a.timestamp && !a.timestamp.endsWith('Z')) a.timestamp += 'Z'; });
            }
            if (logs) {
                logs.forEach(l => { if (l.timestamp && !l.timestamp.endsWith('Z')) l.timestamp += 'Z'; });
            }

            res.json({
                sensors,
                alerts,
                logs
            });
        })
        .catch(err => {
            console.error("Error fetching history:", err);
            res.status(500).json({ error: "Internal database error" });
        });
});

// GET route to clear alerts
router.post('/clear-alerts', (req, res) => {
    db.run(`UPDATE alerts SET active = 0`, function(err) {
        if (err) return res.status(500).json({ error: "Failed to clear alerts" });
        
        db.run(`INSERT INTO logs (type, message) VALUES (?, ?)`, ['INFO', 'All alerts cleared by user']);
        res.json({ message: 'Alerts cleared successfully' });
    });
});

// GET route to fetch all users
router.get('/users', (req, res) => {
    db.all(`SELECT id, username, name, email, role, status, last_login FROM users ORDER BY id ASC`, (err, rows) => {
        if (err) return res.status(500).json({ error: "Failed to fetch users" });
        res.json(rows);
    });
});

// DELETE route to remove a user
router.delete('/users/:id', (req, res) => {
    const id = req.params.id;
    db.run(`DELETE FROM users WHERE id = ?`, [id], function(err) {
        if (err) return res.status(500).json({ error: "Failed to delete user" });
        res.json({ message: 'User deleted successfully' });
    });
});

// POST route for login (updates last_login)
router.post('/login', (req, res) => {
    const { username, password } = req.body;
    db.get(`SELECT * FROM users WHERE username = ? AND password = ?`, [username, password], (err, user) => {
        if (err) return res.status(500).json({ error: "Database error" });
        if (!user) return res.status(401).json({ error: "Invalid credentials" });

        // Update last login
        const now = new Date().toISOString();
        db.run(`UPDATE users SET last_login = ? WHERE id = ?`, [now, user.id], (updateErr) => {
            if (updateErr) console.error("Error updating last login:", updateErr);
            
            // Return user info (excluding password for security if needed, but keeping it simple for now)
            res.json({
                success: true,
                user: {
                    id: user.id,
                    username: user.username,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                    last_login: now
                }
            });
        });
    });
});

// DELETE route to clear logs by time or all
router.delete('/clear-logs', (req, res) => {
    const hoursParam = req.query.hours;

    let query;
    let logMessage;

    if (hoursParam === 'all') {
        query = `DELETE FROM logs`;
        logMessage = 'All logs cleared by user';
    } else {
        const hours = parseInt(hoursParam);
        if (isNaN(hours)) return res.status(400).json({ error: 'Invalid hours parameter' });
        // CURRENT_TIMESTAMP in SQLite is UTC; datetime('now') is also UTC — comparison is correct
        query = `DELETE FROM logs WHERE datetime(timestamp) < datetime('now', '-${hours} hours')`;
        logMessage = `Logs older than ${hours} hour(s) cleared by user`;
    }

    db.run(query, function(err) {
        if (err) { console.error('clear-logs error:', err); return res.status(500).json({ error: 'Failed to clear logs' }); }
        const deleted = this.changes;
        // Insert audit log ONLY if we didn't just delete everything
        if (hoursParam !== 'all') {
            db.run(`INSERT INTO logs (type, message) VALUES (?, ?)`, ['INFO', logMessage]);
        }
        res.json({ message: logMessage, deletedCount: deleted });
    });
});

module.exports = router;
