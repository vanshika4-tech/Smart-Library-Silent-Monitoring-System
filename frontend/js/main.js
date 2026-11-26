// ===============================
// MAIN DASHBOARD LOGIC (REAL-TIME)
// ===============================

let currentAlerts = [];
let currentLogs   = [];

// Helper: show a brief toast notification anchored to the log terminal
function showLogToast(message, type = 'success') {
    const terminal = document.getElementById('terminal-output');
    if (!terminal) return;
    const toast = document.createElement('div');
    toast.className = `fixed bottom-6 right-6 z-50 px-5 py-3 rounded-lg text-sm font-medium shadow-xl border transition-all duration-300 opacity-0 translate-y-2 ${
        type === 'success'
            ? 'bg-green-900/90 border-green-600/50 text-green-300'
            : 'bg-red-900/90 border-red-600/50 text-red-300'
    }`;
    toast.textContent = message;
    document.body.appendChild(toast);
    requestAnimationFrame(() => {
        toast.style.opacity = '1';
        toast.style.transform = 'translateY(0)';
    });
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(8px)';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Helper: format any timestamp to local laptop time string
function formatLocalTime(ts) {
    if (!ts) return new Date().toLocaleString('en-IN');
    return new Date(ts).toLocaleString('en-IN', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
        hour12: false
    });
}

document.addEventListener('DOMContentLoaded', () => {

    // --- Logout ---
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            if (typeof logout === 'function') logout();
        });
    }

    // --- User Info ---
    // User info display is now handled by ui.js via applyRoleBasedAccess()

    // =============================================
    // 1. FETCH INITIAL HISTORY (from DB on page load)
    // =============================================
    fetch('/api/history')
        .then(res => res.json())
        .then(data => {
            console.log('[DASHBOARD] History loaded:', data);

            if (data.sensors) {
                const sensors = {
                    noise:    Number(data.sensors.noise    || 0),
                    motion:   Boolean(data.sensors.motion),
                    distance: Number(data.sensors.distance || 0)
                };
                updateDashboard(sensors, data.alerts || []);
                updateSensorsSection(sensors);
                // Seed the noise chart with the last known value
                if (typeof pushNoiseToChart === 'function') {
                    pushNoiseToChart(sensors.noise);
                }
            }

            if (data.alerts) {
                currentAlerts = data.alerts;
                updateAlertsSection(currentAlerts);
                // Sync doughnut chart with actual loaded alerts
                if (typeof syncAlertsByTypeChart === 'function') {
                    syncAlertsByTypeChart(currentAlerts);
                }
            }

            if (data.logs) {
                currentLogs = data.logs;
                updateLogsSection(currentLogs);
            }
        })
        .catch(err => console.error('[DASHBOARD] History fetch error:', err));

    // =============================================
    // 2. SOCKET.IO REAL-TIME UPDATES
    // =============================================
    if (typeof io !== 'undefined') {
        const socket = io();

        socket.on('connect', () => {
            console.log('[SOCKET] Connected! ID:', socket.id);
        });

        socket.on('disconnect', () => {
            console.warn('[SOCKET] Disconnected.');
        });

        // --- Live sensor data from ESP32 ---
        socket.on('sensorData', (data) => {
            console.log('[SOCKET] sensorData:', data);

            const sensors = {
                noise:    Number(data.sound || data.noise || 0),
                motion:   Boolean(data.motion),
                distance: Number(data.distance || 0),
                tilt:     data.tilt !== undefined ? Boolean(data.tilt) : false,
                impact:   data.impact !== undefined ? Boolean(data.impact) : false,
                ax:       data.ax !== undefined ? Number(data.ax) : 0,
                ay:       data.ay !== undefined ? Number(data.ay) : 0,
                az:       data.az !== undefined ? Number(data.az) : 0
            };

            // Update metric cards
            updateDashboard(sensors, currentAlerts);
            // Update sensor gauges / bars
            updateSensorsSection(sensors);
            // Push noise reading to the live chart
            if (typeof pushNoiseToChart === 'function') {
                pushNoiseToChart(sensors.noise);
            }
            // Increment motion chart count if motion detected
            if (sensors.motion && typeof recordMotionEvent === 'function') {
                recordMotionEvent();
            }
        });

        // --- New alert pushed from backend ---
        socket.on('newAlert', (alert) => {
            console.log('[SOCKET] newAlert:', alert);
            currentAlerts.unshift(alert);
            if (currentAlerts.length > 20) currentAlerts.pop();

            const alertMetric = document.getElementById('alert-metric');
            if (alertMetric) alertMetric.textContent = currentAlerts.length;

            updateAlertsSection(currentAlerts);

            // Sync the doughnut chart with actual alerts data
            if (typeof syncAlertsByTypeChart === 'function') {
                syncAlertsByTypeChart(currentAlerts);
            }
        });

        // --- New log pushed from backend ---
        socket.on('newLog', (log) => {
            console.log('[SOCKET] newLog:', log);
            currentLogs.unshift(log);
            if (currentLogs.length > 50) currentLogs.pop();
            updateLogsSection(currentLogs);
        });
    } else {
        console.warn('[SOCKET] Socket.IO library not loaded. Live real-time updates disabled.');
    }

    // --- Alert clear button ---
    const clearBtn = document.getElementById('alert-clear-btn');
    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            fetch('/api/clear-alerts', {
                method : 'POST'
            })
                .then(res => res.json())
                .then(() => {
                    currentAlerts = [];
                    updateAlertsSection(currentAlerts);
                    const alertMetric = document.getElementById('alert-metric');
                    if (alertMetric) alertMetric.textContent = '0';
                    // Sync doughnut chart to show zero
                    if (typeof syncAlertsByTypeChart === 'function') {
                        syncAlertsByTypeChart(currentAlerts);
                    }
                })
                .catch(err => console.error('[DASHBOARD] Clear alerts error:', err));
        });
    }

    // --- Log clear select ---
    const logClearSelect = document.getElementById('log-clear-select');
    if (logClearSelect) {
        logClearSelect.addEventListener('change', (e) => {
            const val = e.target.value;
            if (!val) return;

            const label = val === 'all' ? 'ALL logs' : `logs older than ${val} hour(s)`;
            if (!confirm(`Are you sure you want to delete ${label}? This cannot be undone.`)) {
                e.target.value = '';
                return;
            }

            // Disable select while working
            logClearSelect.disabled = true;

            fetch(`/api/clear-logs?hours=${val}`, { method: 'DELETE' })
                .then(res => {
                    if (!res.ok) throw new Error('Server error: ' + res.status);
                    return res.json();
                })
                .then(data => {
                    console.log('[DASHBOARD] Logs cleared:', data);
                    showLogToast(`✓ Deleted ${data.deletedCount} log entr${data.deletedCount === 1 ? 'y' : 'ies'}.`, 'success');

                    // Re-fetch just the logs and re-render – no full page reload
                    return fetch('/api/history');
                })
                .then(res => res.json())
                .then(data => {
                    if (data.logs) {
                        currentLogs = data.logs;
                        updateLogsSection(currentLogs);
                    }
                })
                .catch(err => {
                    console.error('[DASHBOARD] Clear logs error:', err);
                    showLogToast('✗ Failed to clear logs. Check server.', 'error');
                })
                .finally(() => {
                    logClearSelect.disabled = false;
                    logClearSelect.value = '';
                });
        });
    }

    // --- Inquiry form submission (opens email client) ---
    const inquiryForm = document.getElementById('inquiry-form');
    if (inquiryForm) {
        inquiryForm.addEventListener('submit', (e) => {
            e.preventDefault();

            const recipient = document.getElementById('inquiry-recipient').value;
            const senderName = document.getElementById('inquiry-name').value;
            const senderEmail = document.getElementById('inquiry-email').value;
            const subject = document.getElementById('inquiry-subject').value;
            const message = document.getElementById('inquiry-message').value;

            if (!recipient) {
                alert('Please select a team member to send your inquiry to.');
                return;
            }

            const emailBody = `Hello,\n\nThis inquiry is from ${senderName} (${senderEmail}).\n\n${message}\n\n---\nSent via SilentZone.io Dashboard`;

            const mailtoLink = `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(emailBody)}`;

            window.open(mailtoLink, '_self');

            // Show success feedback
            const submitBtn = inquiryForm.querySelector('button[type="submit"]');
            const originalHTML = submitBtn.innerHTML;
            submitBtn.innerHTML = '<i class="fa-solid fa-check mr-2"></i> Email Client Opened!';
            submitBtn.classList.replace('bg-primary', 'bg-secondary');
            setTimeout(() => {
                submitBtn.innerHTML = originalHTML;
                submitBtn.classList.replace('bg-secondary', 'bg-primary');
                inquiryForm.reset();
            }, 3000);
        });
    }
});


// =============================================
// DASHBOARD METRIC CARDS
// =============================================

function updateDashboard(sensors, alerts) {

    // Noise card
    const dbMetric = document.getElementById('db-metric');
    if (dbMetric) {
        dbMetric.textContent  = sensors.noise;
        dbMetric.style.color  = sensors.noise > 60 ? '#ef4444' : 'white';
    }

    // Motion card
    const motionMetric = document.getElementById('motion-metric');
    if (motionMetric) {
        motionMetric.textContent = sensors.motion ? 'Detected' : 'Undetected';
        motionMetric.style.color = sensors.motion ? '#8b5cf6' : 'gray';
    }

    // Distance card
    const distMetric = document.getElementById('dist-metric');
    if (distMetric) distMetric.textContent = sensors.distance;

    // Alerts count card
    const alertMetric = document.getElementById('alert-metric');
    if (alertMetric) alertMetric.textContent = alerts.length;
}


// =============================================
// SENSORS SECTION
// =============================================

function updateSensorsSection(sensors) {

    // Sound gauge
    const sensorDb = document.getElementById('sensor-db');
    if (sensorDb) sensorDb.textContent = sensors.noise;

    const gaugeSvg = document.getElementById('sound-gauge-svg');
    if (gaugeSvg) {
        const pct       = Math.min(sensors.noise / 100, 1);
        const dashoffset = 251.2 * (1 - pct);
        gaugeSvg.style.strokeDashoffset = dashoffset;
        gaugeSvg.style.stroke = sensors.noise > 60 ? '#ef4444' : '#3b82f6';
    }

    // Motion indicator
    const motionStatus = document.getElementById('sensor-motion-status');
    const motionIcon   = document.getElementById('motion-icon');
    const motionCode   = document.getElementById('motion-code');

    if (sensors.motion) {
        if (motionStatus) { motionStatus.textContent = 'Motion Detected!'; motionStatus.style.color = '#8b5cf6'; }
        if (motionIcon)   motionIcon.style.color = '#8b5cf6';
        if (motionCode)   motionCode.textContent  = '0xFF';
    } else {
        if (motionStatus) { motionStatus.textContent = 'No Motion'; motionStatus.style.color = 'gray'; }
        if (motionIcon)   motionIcon.style.color = 'gray';
        if (motionCode)   motionCode.textContent  = '0x00';
    }

    // Distance bar
    const sensorDist = document.getElementById('sensor-dist');
    if (sensorDist) sensorDist.textContent = sensors.distance + 'cm';

    const distBar = document.getElementById('dist-bar');
    if (distBar) {
        const percent = Math.min((sensors.distance / 400) * 100, 100);
        distBar.style.height = percent + '%';
    }

    // MPU6050 IMU update
    const mpuStatus = document.getElementById('mpu-status');
    const mpuX = document.getElementById('mpu-x');
    const mpuY = document.getElementById('mpu-y');
    const mpuZ = document.getElementById('mpu-z');
    const mpuBox = document.getElementById('mpu-3d-box');

    let roll = 0;
    let pitch = 0;
    let yaw = 0;
    let statusText = 'OK';
    let statusColor = '#10b981';
    let statusDotColor = 'bg-secondary';

    if (sensors.tilt) {
        statusText = 'FALL DETECTED!';
        statusColor = '#ef4444';
        statusDotColor = 'bg-danger';
        roll = 85.0;
        pitch = 15.0;
        yaw = 45.0;
    } else if (sensors.impact) {
        statusText = 'IMPACT DETECTED!';
        statusColor = '#f59e0b';
        statusDotColor = 'bg-yellow-500';
        roll = -25.0;
        pitch = 30.0;
        yaw = -10.0;
    } else {
        if (sensors.ax !== undefined && sensors.ay !== undefined && sensors.az !== undefined && (sensors.ax !== 0 || sensors.ay !== 0 || sensors.az !== 0)) {
            roll = sensors.ax;
            pitch = sensors.ay;
            yaw = sensors.az;
        } else {
            roll = Number((Math.sin(Date.now() / 1000) * 2.5).toFixed(1));
            pitch = Number((Math.cos(Date.now() / 1200) * 2.0).toFixed(1));
            yaw = Number((Math.sin(Date.now() / 1500) * 1.5).toFixed(1));
        }

        if (Math.abs(roll) > 45 || Math.abs(pitch) > 45) {
            statusText = 'Tilted';
            statusColor = '#f97316';
            statusDotColor = 'bg-orange-500';
        } else {
            statusText = 'OK';
            statusColor = '#10b981';
            statusDotColor = 'bg-secondary';
        }
    }

    if (mpuStatus) {
        mpuStatus.innerHTML = `<span class="w-2 h-2 rounded-full ${statusDotColor} mr-1.5 animate-pulse animate-duration-1000"></span> ${statusText}`;
        mpuStatus.style.color = statusColor;
    }
    if (mpuX) mpuX.textContent = roll.toFixed(1) + '°';
    if (mpuY) mpuY.textContent = pitch.toFixed(1) + '°';
    if (mpuZ) mpuZ.textContent = yaw.toFixed(1) + '°';

    if (mpuBox) {
        mpuBox.style.transform = `rotateX(${pitch}deg) rotateY(${roll}deg) rotateZ(${yaw}deg)`;
        if (statusText === 'FALL DETECTED!') {
            mpuBox.className = 'w-16 h-16 bg-gradient-to-br from-red-500 to-rose-600 rounded-xl shadow-lg border border-red-400/30 flex items-center justify-center transition-all duration-300 transform-style-3d shadow-red-500/20';
        } else if (statusText === 'IMPACT DETECTED!' || statusText === 'Tilted') {
            mpuBox.className = 'w-16 h-16 bg-gradient-to-br from-orange-500 to-amber-600 rounded-xl shadow-lg border border-orange-400/30 flex items-center justify-center transition-all duration-300 transform-style-3d shadow-orange-500/20';
        } else {
            mpuBox.className = 'w-16 h-16 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl shadow-lg border border-purple-400/30 flex items-center justify-center transition-all duration-300 transform-style-3d';
        }
    }

    // Keep track of last hardware update timestamp
    window.lastMpuUpdate = Date.now();
}


// =============================================
// ALERTS TABLE (NO Action column)
// =============================================

function updateAlertsSection(alerts) {
    const tbody = document.getElementById('alerts-tbody');
    if (!tbody) return;

    if (!alerts || alerts.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="4" class="p-8 text-center text-gray-500">
                    <i class="fa-regular fa-bell-slash text-3xl mb-2 block"></i>
                    No active alerts
                </td>
            </tr>`;
        return;
    }

    let html = '';
    alerts.forEach((alert, index) => {
        const time     = formatLocalTime(alert.timestamp);
        const severity = alert.severity || 'Medium';
        const isHigh   = severity === 'High';
        const severityBadge = isHigh
            ? `<span class="px-2 py-1 bg-red-500/20 text-red-400 rounded text-xs font-medium border border-red-500/30">
                 <i class="fa-solid fa-triangle-exclamation mr-1"></i>High
               </span>`
            : `<span class="px-2 py-1 bg-yellow-500/20 text-yellow-400 rounded text-xs font-medium border border-yellow-500/30">
                 <i class="fa-solid fa-circle-exclamation mr-1"></i>Medium
               </span>`;

        const msg = (alert.message || '').toLowerCase();
        let alertType = 'General';
        if (msg.includes('noise')) alertType = 'Noise';
        else if (msg.includes('motion')) alertType = 'Motion';
        else if (msg.includes('tipped')) alertType = 'Fall';
        else if (msg.includes('tampering')) alertType = 'Tamper';

        const filterVal = isHigh ? 'critical' : 'warning';

        html += `
        <tr class="hover:bg-gray-800/30 transition-colors" data-severity="${filterVal}" id="alert-row-${index}">
            <td class="p-4">${severityBadge}</td>
            <td class="p-4 text-gray-400 text-xs font-mono">${time}</td>
            <td class="p-4 font-medium text-white">${alertType}</td>
            <td class="p-4 text-gray-300">${alert.message || '-'}</td>
        </tr>`;
    });

    tbody.innerHTML = html;
}

// =============================================
// ALERT ACTION HANDLERS
// =============================================

function acknowledgeAlert(index) {
    const row = document.getElementById('alert-row-' + index);
    if (row) {
        row.style.opacity = '0.5';
        const actionCell = row.querySelector('td:last-child');
        if (actionCell) {
            actionCell.innerHTML = '<span class="px-2.5 py-1 bg-green-500/20 text-green-400 rounded text-xs font-medium border border-green-500/30"><i class="fa-solid fa-check-double mr-1"></i>Acknowledged</span>';
        }
    }
}

function dismissAlert(index) {
    const row = document.getElementById('alert-row-' + index);
    if (row) {
        row.style.transition = 'opacity 0.3s ease-out';
        row.style.opacity = '0';
        setTimeout(() => {
            currentAlerts.splice(index, 1);
            updateAlertsSection(currentAlerts);
            const alertMetric = document.getElementById('alert-metric');
            if (alertMetric) alertMetric.textContent = currentAlerts.length;
            // Keep doughnut chart in sync
            if (typeof syncAlertsByTypeChart === 'function') {
                syncAlertsByTypeChart(currentAlerts);
            }
        }, 300);
    }
}

function escalateAlert(index) {
    const row = document.getElementById('alert-row-' + index);
    if (row) {
        row.classList.add('bg-orange-500/10');
        const actionCell = row.querySelector('td:last-child');
        if (actionCell) {
            actionCell.innerHTML = '<span class="px-2.5 py-1 bg-orange-500/20 text-orange-400 rounded text-xs font-medium border border-orange-500/30 animate-pulse"><i class="fa-solid fa-arrow-up mr-1"></i>Escalated</span>';
        }
    }
}


// =============================================
// SYSTEM LOGS TERMINAL
// =============================================

function updateLogsSection(logs) {
    const terminal = document.getElementById('terminal-output');
    if (!terminal) return;

    if (!logs || logs.length === 0) {
        terminal.innerHTML = '<div class="text-gray-600 italic">No logs yet...</div>';
        return;
    }

    let html = '';
    logs.forEach(log => {
        const time      = formatLocalTime(log.timestamp);
        const type      = log.type || 'LOG';
        const typeColor = type === 'SENSOR' ? 'text-blue-400'
                        : type === 'INFO'   ? 'text-green-400'
                        : 'text-yellow-400';
        html += `
        <div class="leading-6 py-0.5 border-b border-gray-900/50">
            <span class="text-gray-600">[${time}]</span>
            <span class="${typeColor} font-bold ml-1">[${type}]</span>
            <span class="text-gray-300 ml-1">${log.message}</span>
        </div>`;
    });

    terminal.innerHTML = html;
    terminal.scrollTop = terminal.scrollHeight;
}

// --- Live MPU6050 Wobble Animation Loop ---
function animateMpuBox() {
    // Only run simulation if we haven't received hardware data in the last 2 seconds
    if (!window.lastMpuUpdate || (Date.now() - window.lastMpuUpdate > 2000)) {
        const mpuBox = document.getElementById('mpu-3d-box');
        const mpuX = document.getElementById('mpu-x');
        const mpuY = document.getElementById('mpu-y');
        const mpuZ = document.getElementById('mpu-z');
        const mpuStatus = document.getElementById('mpu-status');

        if (mpuBox) {
            let roll = Number((Math.sin(Date.now() / 1000) * 2.5).toFixed(1));
            let pitch = Number((Math.cos(Date.now() / 1200) * 2.0).toFixed(1));
            let yaw = Number((Math.sin(Date.now() / 1500) * 1.5).toFixed(1));

            mpuBox.style.transform = `rotateX(${pitch}deg) rotateY(${roll}deg) rotateZ(${yaw}deg)`;
            
            if (mpuX) mpuX.textContent = roll.toFixed(1) + '°';
            if (mpuY) mpuY.textContent = pitch.toFixed(1) + '°';
            if (mpuZ) mpuZ.textContent = yaw.toFixed(1) + '°';
            
            if (mpuStatus && !mpuStatus.innerHTML.includes('FALL') && !mpuStatus.innerHTML.includes('IMPACT')) {
                mpuStatus.innerHTML = `<span class="w-2 h-2 rounded-full bg-secondary mr-1.5 animate-pulse animate-duration-1000"></span> OK`;
                mpuStatus.style.color = '#10b981';
            }
        }
    }
    requestAnimationFrame(animateMpuBox);
}
// Start animation loop once DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    requestAnimationFrame(animateMpuBox);
});