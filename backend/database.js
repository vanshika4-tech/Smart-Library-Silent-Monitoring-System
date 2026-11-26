const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Open the database in the root of the backend folder
const dbPath = path.resolve(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        
        // Initialize Tables
        db.serialize(() => {
            // Sensor Data Table
            db.run(`CREATE TABLE IF NOT EXISTS sensor_data (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                noise INTEGER,
                motion BOOLEAN,
                distance INTEGER,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
            )`);
            
            // Alerts Table
            db.run(`CREATE TABLE IF NOT EXISTS alerts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                severity TEXT,
                message TEXT,
                active BOOLEAN DEFAULT 1,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
            )`);
            
            // Logs Table
            db.run(`CREATE TABLE IF NOT EXISTS logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                type TEXT,
                message TEXT,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
            )`);

            // Users Table
            db.run(`CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE,
                password TEXT,
                name TEXT,
                email TEXT,
                role TEXT,
                status TEXT DEFAULT 'Active',
                last_login DATETIME
            )`, (err) => {
                if (!err) {
                    db.get("SELECT COUNT(*) as count FROM users", (err, row) => {
                        if (row && row.count === 0) {
                            const stmt = db.prepare("INSERT INTO users (username, password, name, email, role, last_login) VALUES (?, ?, ?, ?, ?, ?)");
                            stmt.run('admin', '1234', 'Admin User', 'admin@library.edu', 'Administrator', new Date().toISOString());
                            stmt.run('jane', '1234', 'Librarian Jane', 'jane@library.edu', 'Staff', new Date(Date.now() - 7200000).toISOString()); // 2 hours ago
                            stmt.run('guard', '1234', 'Night Guard', 'guard@library.edu', 'Viewer', new Date(Date.now() - 86400000).toISOString()); // Yesterday
                            stmt.finalize();
                        }
                    });
                }
            });
        });
    }
});

module.exports = db;
