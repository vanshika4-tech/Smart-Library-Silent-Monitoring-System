// DOM Elements
const sidebar = document.getElementById('sidebar');
const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const navLinks = document.querySelectorAll('.nav-link');
const contentSections = document.querySelectorAll('.content-section');
const pageTitle = document.getElementById('page-title');

// Sidebar Toggle for mobile
mobileMenuBtn.addEventListener('click', () => {
    sidebar.classList.toggle('open');
});

// Single Page Application Routing
function switchSection(targetId, title) {
    navLinks.forEach(link => {
        link.classList.toggle('active', link.dataset.target === targetId);
    });

    contentSections.forEach(section => {
        section.classList.toggle('active', section.id === targetId);
    });

    pageTitle.textContent = title;

    // Load users if that section is opened
    if (targetId === 'users-section') {
        fetchUsers();
    }

    const footer = document.querySelector('footer');
    if (footer) {
        footer.style.display = targetId === 'home-section' ? 'flex' : 'none';
    }

    if (window.innerWidth <= 1024) {
        sidebar.classList.remove('open');
    }
}

navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        const targetId = link.dataset.target;
        const title = link.textContent.trim();
        switchSection(targetId, title);
    });
});


// ==========================================
// Dashboard Charts (Chart.js)
// ==========================================

Chart.defaults.color = '#9ca3af';
Chart.defaults.borderColor = '#1f2937';
Chart.defaults.font.family = "'Inter', sans-serif";

let noiseChart, motionChart, typeChart;

// Noise chart history: max 20 points
const noiseHistory = {
    labels: [],
    data: []
};

// Motion/Alert counters for charts
let motionEventCount = 0;
let noiseAlertCount  = 0;

function getLocalTime() {
    return new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
    });
}

function initCharts() {
    // ---- Noise Level Live Chart ----
    const ctxNoise = document.getElementById('noiseChart').getContext('2d');

    let gradient = ctxNoise.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, 'rgba(59, 130, 246, 0.5)');
    gradient.addColorStop(1, 'rgba(59, 130, 246, 0.0)');

    // Seed with zeroes so chart appears immediately
    for (let i = 0; i < 20; i++) {
        noiseHistory.labels.push('--:--:--');
        noiseHistory.data.push(0);
    }

    noiseChart = new Chart(ctxNoise, {
        type: 'line',
        data: {
            labels: noiseHistory.labels,
            datasets: [{
                label: 'Noise Level (dB)',
                data: noiseHistory.data,
                borderColor: '#3b82f6',
                backgroundColor: gradient,
                borderWidth: 2,
                pointBackgroundColor: '#0b0f19',
                pointBorderColor: '#3b82f6',
                pointBorderWidth: 2,
                pointRadius: 3,
                pointHoverRadius: 5,
                fill: true,
                tension: 0.4
            }, {
                label: 'Threshold (60dB)',
                data: Array(20).fill(60),
                borderColor: '#ef4444',
                borderWidth: 1.5,
                borderDash: [5, 5],
                pointRadius: 0,
                fill: false,
                tension: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: 300 },
            plugins: {
                legend: { display: false },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    backgroundColor: '#151c2c',
                    titleColor: '#fff',
                    bodyColor: '#cbd5e1',
                    borderColor: '#374151',
                    borderWidth: 1
                }
            },
            scales: {
                y: {
                    min: 0,
                    max: 100,
                    grid: { color: '#1f2937' },
                    ticks: {
                        callback: val => val + ' dB'
                    }
                },
                x: {
                    grid: { display: false },
                    ticks: {
                        maxTicksLimit: 6,
                        maxRotation: 0
                    }
                }
            }
        }
    });

    // ---- Motion Detection Frequency Bar Chart (live counts) ----
    const ctxMotion = document.getElementById('motionChart').getContext('2d');
    motionChart = new Chart(ctxMotion, {
        type: 'bar',
        data: {
            labels: ['Session'],
            datasets: [{
                label: 'Motion Events',
                data: [0],
                backgroundColor: '#8b5cf6',
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { color: '#1f2937' },
                    ticks: { stepSize: 1, precision: 0 }
                },
                x: { grid: { display: false } }
            }
        }
    });

    // ---- Alerts by Type Doughnut Chart ----
    const ctxType = document.getElementById('typeChart').getContext('2d');
    typeChart = new Chart(ctxType, {
        type: 'doughnut',
        data: {
            labels: ['Noise', 'Motion'],
            datasets: [{
                data: [0, 0],
                backgroundColor: ['#ef4444', '#8b5cf6'],
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '75%',
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { boxWidth: 10, padding: 10 }
                }
            }
        }
    });
}

// ==========================================
// PUBLIC: Push a noise reading into chart
// Called from main.js on every sensorData event
// ==========================================
function pushNoiseToChart(noiseDb) {
    const time = getLocalTime();

    noiseHistory.labels.push(time);
    noiseHistory.data.push(noiseDb);

    // Keep only last 20 points
    if (noiseHistory.labels.length > 20) {
        noiseHistory.labels.shift();
        noiseHistory.data.shift();
    }

    if (noiseChart) {
        noiseChart.data.labels = noiseHistory.labels;
        noiseChart.data.datasets[0].data = noiseHistory.data;
        noiseChart.data.datasets[1].data = Array(noiseHistory.data.length).fill(60);
        noiseChart.update('none'); // 'none' skips animation for performance
    }
}

// ==========================================
// PUBLIC: Record a motion event
// ==========================================
function recordMotionEvent() {
    motionEventCount++;
    if (motionChart) {
        motionChart.data.datasets[0].data = [motionEventCount];
        motionChart.update();
    }
}

// ==========================================
// PUBLIC: Sync Alerts by Type chart with actual alerts data
// Called from main.js whenever alerts change
// ==========================================
function syncAlertsByTypeChart(alerts) {
    if (!typeChart) return;

    let noiseCount = 0;
    let motionCount = 0;

    (alerts || []).forEach(a => {
        const msg = (a.message || '').toLowerCase();
        if (msg.includes('noise')) {
            noiseCount++;
        } else {
            motionCount++;
        }
    });

    typeChart.data.datasets[0].data = [noiseCount, motionCount];
    typeChart.update();

    // Update the center total display
    const totalEl = document.getElementById('type-chart-total');
    if (totalEl) totalEl.textContent = noiseCount + motionCount;
}

// ==========================================
// UI Interactions
// ==========================================
let currentAlertFilter = 'all';

function initProfileInteractions() {
    const saveBtn = document.getElementById('save-profile-btn');
    if (saveBtn) {
        saveBtn.addEventListener('click', () => {
            const nameInput = document.getElementById('profile-name-input').value;
            const roleInput = document.getElementById('profile-role-input').value;
            const loginUser = document.getElementById('profile-login-user')?.value;
            const loginPass = document.getElementById('profile-login-pass')?.value;

            if (typeof updateCredentials === 'function') {
                if (loginUser || loginPass) {
                    updateCredentials(loginUser, loginPass);
                    const passField = document.getElementById('profile-login-pass');
                    if (passField) passField.value = '';
                }
            }

            document.getElementById('header-user-name').textContent = nameInput;
            document.getElementById('profile-display-name').textContent = nameInput;
            document.getElementById('profile-display-role').textContent = roleInput;

            localStorage.setItem('username', nameInput);
            localStorage.setItem('role', roleInput);

            const avatarUrl = 'https://ui-avatars.com/api/?name=' + encodeURIComponent(nameInput) + '&background=3b82f6&color=fff';
            document.getElementById('header-avatar').src = avatarUrl;
            document.getElementById('profile-avatar').src = avatarUrl + '&size=128';

            const originalText = saveBtn.textContent;
            saveBtn.innerHTML = '<i class="fa-solid fa-check mr-1"></i> Saved!';
            saveBtn.classList.replace('bg-primary', 'bg-secondary');
            saveBtn.classList.replace('hover:bg-blue-600', 'hover:bg-green-600');

            setTimeout(() => {
                saveBtn.textContent = originalText;
                saveBtn.classList.replace('bg-secondary', 'bg-primary');
                saveBtn.classList.replace('hover:bg-green-600', 'hover:bg-blue-600');
            }, 2000);
        });
    }
}

function initAlertInteractions() {
    const filterSelect = document.getElementById('alert-filter-select');
    if (filterSelect) {
        filterSelect.addEventListener('change', (e) => {
            currentAlertFilter = e.target.value;
            const tbody = document.getElementById('alerts-tbody');
            if (!tbody) return;
            const rows = tbody.querySelectorAll('tr');
            rows.forEach(row => {
                const sev = row.getAttribute('data-severity') || 'all';
                row.style.display =
                    currentAlertFilter === 'all' || sev === currentAlertFilter ? '' : 'none';
            });
        });
    }
}

function applyRoleBasedAccess() {
    if (typeof getCurrentUser !== 'function') return;
    
    const user = getCurrentUser();
    if (!user.username) return;

    // Update header
    const headerName = document.getElementById('header-user-name');
    if (headerName) headerName.textContent = user.name;
    const headerEmail = headerName?.nextElementSibling;
    if (headerEmail && headerEmail.tagName === 'P') headerEmail.textContent = user.email;

    // Update Profile Section defaults
    const profileName = document.getElementById('profile-display-name');
    if (profileName) profileName.textContent = user.name;
    const profileRole = document.getElementById('profile-display-role');
    if (profileRole) profileRole.textContent = user.role;
    
    const profileNameInput = document.getElementById('profile-name-input');
    if (profileNameInput) profileNameInput.value = user.name;
    const profileEmailInput = document.querySelector('#profile-section input[type="email"]');
    if (profileEmailInput) profileEmailInput.value = user.email;
    const profileRoleInput = document.getElementById('profile-role-input');
    if (profileRoleInput) {
        // match select
        for (let i = 0; i < profileRoleInput.options.length; i++) {
            if (profileRoleInput.options[i].value.includes(user.role)) {
                profileRoleInput.selectedIndex = i;
                break;
            }
        }
    }

    // Role-based visibility
    if (user.role === 'Staff') {
        // Hide Users, Settings, and Gallery
        const hiddenSections = ['users-section', 'settings-section', 'gallery-section'];
        hiddenSections.forEach(sec => {
            const link = document.querySelector(`[data-target="${sec}"]`);
            if (link) link.style.display = 'none';
        });
    } else if (user.role === 'Viewer') {
        // Hide Users, Settings, Docs, Team, and Gallery
        const hiddenSections = ['users-section', 'settings-section', 'docs-section', 'team-section', 'gallery-section'];
        hiddenSections.forEach(sec => {
            const link = document.querySelector(`[data-target="${sec}"]`);
            if (link) link.style.display = 'none';
        });
    }
}

// ==========================================
// User Access Management
// ==========================================

function fetchUsers() {
    const tbody = document.querySelector('#users-section tbody');
    if (!tbody) return;

    fetch('/api/users')
        .then(res => res.json())
        .then(users => {
            renderUsersTable(users);
        })
        .catch(err => console.error('Error fetching users:', err));
}

function renderUsersTable(users) {
    const tbody = document.querySelector('#users-section tbody');
    if (!tbody) return;

    let html = '';
    users.forEach(user => {
        const lastLogin = user.last_login ? formatRelativeTime(user.last_login) : 'Never';
        const statusColor = user.status === 'Active' ? 'secondary' : 'gray-500';
        
        html += `
            <tr class="hover:bg-gray-800/30 transition" id="user-row-${user.id}">
                <td class="p-4">
                    <div class="flex items-center gap-3">
                        <img src="https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=3b82f6&color=fff" class="w-8 h-8 rounded-full">
                        <div>
                            <p class="text-white font-medium">${user.name}</p>
                            <p class="text-xs text-gray-500">${user.email}</p>
                        </div>
                    </div>
                </td>
                <td class="p-4"><span class="text-white font-mono bg-gray-700 px-2 py-1 rounded text-xs">${user.password}</span></td>
                <td class="p-4"><span class="bg-primary/20 text-primary border border-primary/30 px-2 py-1 rounded text-xs">${user.role}</span></td>
                <td class="p-4"><span class="flex items-center text-${statusColor} text-xs"><span class="w-2 h-2 rounded-full bg-${statusColor} mr-2"></span> ${user.status}</span></td>
                <td class="p-4 text-gray-400">${lastLogin}</td>
                <td class="p-4 text-right">
                    <button class="text-gray-400 hover:text-white mx-1" onclick="alert('Edit user functionality is currently limited to demo.')"><i class="fa-solid fa-pen"></i></button>
                    <button class="text-gray-400 hover:text-danger mx-1" onclick="deleteUser(${user.id}, '${user.username}')"><i class="fa-solid fa-trash"></i></button>
                </td>
            </tr>
        `;
    });
    tbody.innerHTML = html;
}

function deleteUser(id, username) {
    if (username === 'admin') {
        alert('Cannot delete the primary administrator account.');
        return;
    }

    if (!confirm(`Are you sure you want to delete user "${username}"?`)) return;

    fetch(`/api/users/${id}`, { method: 'DELETE' })
        .then(res => res.json())
        .then(data => {
            fetchUsers(); // Refresh table
        })
        .catch(err => console.error('Error deleting user:', err));
}

function formatRelativeTime(timestamp) {
    const now = new Date();
    const past = new Date(timestamp);
    const diffMs = now - past;
    const diffSec = Math.round(diffMs / 1000);
    const diffMin = Math.round(diffSec / 60);
    const diffHour = Math.round(diffMin / 60);
    const diffDay = Math.round(diffHour / 24);

    if (diffSec < 60) return 'Just now';
    if (diffMin < 60) return `${diffMin} min ago`;
    if (diffHour < 24) return `${diffHour} hours ago`;
    if (diffDay === 1) return 'Yesterday';
    return past.toLocaleDateString();
}

// ==========================================
// 3D Tilt Effect for Gallery
// ==========================================
function initTiltEffect() {
    const cards = document.querySelectorAll('.tilt-card');
    
    cards.forEach(card => {
        card.addEventListener('mousemove', (e) => {
            const rect = card.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            
            const centerX = rect.width / 2;
            const centerY = rect.height / 2;
            
            const rotateX = ((y - centerY) / centerY) * -10; // Max 10 degrees
            const rotateY = ((x - centerX) / centerX) * 10;
            
            card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.02, 1.02, 1.02)`;
        });
        
        card.addEventListener('mouseleave', () => {
            card.style.transform = 'perspective(1000px) rotateX(0) rotateY(0) scale3d(1, 1, 1)';
        });
    });
}

// ==========================================
// Sensor Gallery Modal
// ==========================================

function openSensorGallery() {
    const modal = document.getElementById('sensor-gallery-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    // Trigger reflow then add visible class for smooth fade-in
    requestAnimationFrame(() => {
        modal.classList.add('modal-visible');
    });
    document.body.style.overflow = 'hidden'; // Prevent background scroll
}

function closeSensorGallery() {
    const modal = document.getElementById('sensor-gallery-modal');
    if (!modal) return;
    modal.classList.remove('modal-visible');
    setTimeout(() => {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
    }, 300); // Match CSS transition duration
}

// ==========================================
// Circuit Diagram Modal
// ==========================================

function openCircuitModal() {
    const modal = document.getElementById('circuit-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    // Trigger reflow then add visible class for smooth fade-in
    requestAnimationFrame(() => {
        modal.classList.add('modal-visible');
    });
    document.body.style.overflow = 'hidden'; // Prevent background scroll
}

function closeCircuitModal() {
    const modal = document.getElementById('circuit-modal');
    if (!modal) return;
    modal.classList.remove('modal-visible');
    setTimeout(() => {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
    }, 300); // Match CSS transition duration
}

// Close modals on ESC key
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        closeSensorGallery();
        closeCircuitModal();
    }
});

// Initialize App when DOM loads
document.addEventListener('DOMContentLoaded', () => {
    initCharts();
    initProfileInteractions();
    initAlertInteractions();
    applyRoleBasedAccess();
    initTiltEffect();
    switchSection('home-section', 'Home');
});
