// Authentication Logic

// List of allowed users and roles based on dashboard.html
const USERS = {
    'admin': { password: '1234', role: 'Administrator', name: 'Admin User', email: 'admin@library.edu' },
    'jane': { password: '1234', role: 'Staff', name: 'Librarian Jane', email: 'jane@library.edu' },
    'guard': { password: '1234', role: 'Viewer', name: 'Night Guard', email: 'guard@library.edu' }
};

// Initialize localStorage if not present (for credentials storage only)
if (!localStorage.getItem('loginUsername')) {
    localStorage.setItem('loginUsername', 'admin');
}
if (!localStorage.getItem('currentPassword')) {
    localStorage.setItem('currentPassword', '1234');
}
if (!localStorage.getItem('lastPassword')) {
    localStorage.setItem('lastPassword', '1234'); // Fallback initial history
}

async function handleLogin(username, password) {
    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (data.success) {
            sessionStorage.setItem('isLoggedIn', 'true');
            sessionStorage.setItem('currentUser', data.user.username);
            sessionStorage.setItem('userRole', data.user.role);
            sessionStorage.setItem('userName', data.user.name);
            sessionStorage.setItem('userEmail', data.user.email);
            return true;
        }
    } catch (error) {
        console.error('Login error:', error);
    }
    return false;
}

function isLoggedIn() {
    return sessionStorage.getItem('isLoggedIn') === 'true';
}

function getCurrentUser() {
    return {
        username: sessionStorage.getItem('currentUser') || 'admin',
        role: sessionStorage.getItem('userRole') || 'Administrator',
        name: sessionStorage.getItem('userName') || 'Admin User',
        email: sessionStorage.getItem('userEmail') || 'admin@library.edu'
    };
}

function updatePassword(newPassword) {
    const oldPassword = localStorage.getItem('currentPassword');
    if (oldPassword !== newPassword) {
        localStorage.setItem('lastPassword', oldPassword);
        localStorage.setItem('currentPassword', newPassword);
    }
}

function updateCredentials(newUsername, newPassword) {
    if (newUsername) {
        localStorage.setItem('loginUsername', newUsername);
    }
    if (newPassword) {
        updatePassword(newPassword);
    }
}

function resetPassword(lastPass, newPass) {
    const storedLast = localStorage.getItem('lastPassword');
    if (lastPass === storedLast) {
        // Valid last password provided
        updatePassword(newPass);
        return true;
    }
    return false;
}

function logout() {
    sessionStorage.removeItem('isLoggedIn');
    sessionStorage.removeItem('currentUser');
    sessionStorage.removeItem('userRole');
    sessionStorage.removeItem('userName');
    sessionStorage.removeItem('userEmail');
    window.location.href = 'login.html';
}

// Check auth on secure pages — redirect to login if not authenticated
if (window.location.pathname.includes('dashboard.html')) {
    if (!isLoggedIn()) {
        window.location.href = 'login.html';
    }
}
