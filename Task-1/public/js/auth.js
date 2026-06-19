/**
 * Zenith Gear Authentication Controller
 */

document.addEventListener('DOMContentLoaded', async () => {
  // Check if user is already logged in, redirect if true
  const auth = await API.checkAuth();
  if (auth.loggedIn) {
    window.location.href = '/dashboard.html';
    return;
  }

  // Get DOM nodes
  const loginCard = document.getElementById('login-card');
  const registerCard = document.getElementById('register-card');
  
  const toRegisterLink = document.getElementById('toggle-to-register');
  const toLoginLink = document.getElementById('toggle-to-login');

  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');

  // 1. Toggle between forms
  toRegisterLink.addEventListener('click', (e) => {
    e.preventDefault();
    loginCard.style.display = 'none';
    registerCard.style.display = 'block';
  });

  toLoginLink.addEventListener('click', (e) => {
    e.preventDefault();
    registerCard.style.display = 'none';
    loginCard.style.display = 'block';
  });

  // 2. Login Submit Handler
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const usernameOrEmail = document.getElementById('login-user').value.trim();
    const password = document.getElementById('login-pass').value;

    if (!usernameOrEmail || !password) {
      showNotification('Please fill in all fields.', 'error');
      return;
    }

    try {
      const btn = document.getElementById('btn-login-submit');
      btn.disabled = true;
      btn.textContent = 'Signing In...';

      await API.login(usernameOrEmail, password);
      
      showNotification('Signed in successfully!');
      
      // Redirect to dashboard (or return to checkout if from cart)
      setTimeout(() => {
        const next = new URLSearchParams(window.location.search).get('next');
        window.location.href = next || '/dashboard.html';
      }, 800);
      
    } catch (err) {
      showNotification(err.message, 'error');
      const btn = document.getElementById('btn-login-submit');
      btn.disabled = false;
      btn.textContent = 'Sign In';
    }
  });

  // 3. Register Submit Handler
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('reg-username').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-pass').value;
    const confirm = document.getElementById('reg-confirm').value;

    if (!username || !email || !password || !confirm) {
      showNotification('All fields are required.', 'error');
      return;
    }

    if (password !== confirm) {
      showNotification('Passwords do not match.', 'error');
      return;
    }

    if (password.length < 6) {
      showNotification('Password must be at least 6 characters.', 'error');
      return;
    }

    try {
      const btn = document.getElementById('btn-register-submit');
      btn.disabled = true;
      btn.textContent = 'Creating Account...';

      await API.register(username, email, password);
      
      showNotification('Account created successfully!');
      
      setTimeout(() => {
        const next = new URLSearchParams(window.location.search).get('next');
        window.location.href = next || '/dashboard.html';
      }, 800);

    } catch (err) {
      showNotification(err.message, 'error');
      const btn = document.getElementById('btn-register-submit');
      btn.disabled = false;
      btn.textContent = 'Create Free Account';
    }
  });
});
