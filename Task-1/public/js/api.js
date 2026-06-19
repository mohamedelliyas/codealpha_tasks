/**
 * Zenith Gear API and Helper Utilities
 */

const API = {
  // Authentication
  async checkAuth() {
    try {
      const response = await fetch('/api/auth/me');
      return await response.json();
    } catch (error) {
      console.error('Check auth error:', error);
      return { loggedIn: false };
    }
  },

  async login(usernameOrEmail, password) {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernameOrEmail, password })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Login failed.');
    return data;
  },

  async register(username, email, password) {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, email, password })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Registration failed.');
    return data;
  },

  async logout() {
    const response = await fetch('/api/auth/logout', { method: 'POST' });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Logout failed.');
    return data;
  },

  // Products
  async getProducts() {
    const response = await fetch('/api/products');
    if (!response.ok) throw new Error('Failed to load products.');
    return await response.json();
  },

  async getProductById(id) {
    const response = await fetch(`/api/products/${id}`);
    if (!response.ok) throw new Error('Failed to load product details.');
    return await response.json();
  },

  // Orders
  async getOrders() {
    const response = await fetch('/api/orders');
    if (!response.ok) throw new Error('Failed to load order history.');
    return await response.json();
  },

  async placeOrder(cartItems, shippingAddress) {
    const response = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cartItems, shippingAddress })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Checkout failed.');
    return data;
  }
};

/**
 * Local Storage Shopping Cart Management Helper
 */
const Cart = {
  get() {
    const cart = localStorage.getItem('zenith_cart');
    return cart ? JSON.parse(cart) : [];
  },

  save(cart) {
    localStorage.setItem('zenith_cart', JSON.stringify(cart));
    // Dispatch custom event to let other scripts know the cart was updated
    window.dispatchEvent(new Event('cartUpdated'));
  },

  add(productId, quantity = 1, name = '', price = 0, imageUrl = '') {
    const cart = this.get();
    const existingItem = cart.find(item => item.productId === productId);
    
    if (existingItem) {
      existingItem.quantity += quantity;
    } else {
      cart.push({ productId, quantity, name, price, imageUrl });
    }
    
    this.save(cart);
    showNotification('Product added to cart!');
  },

  updateQuantity(productId, quantity) {
    let cart = this.get();
    const item = cart.find(item => item.productId === productId);
    if (item) {
      item.quantity = parseInt(quantity);
      if (item.quantity <= 0) {
        cart = cart.filter(i => i.productId !== productId);
      }
      this.save(cart);
    }
  },

  remove(productId) {
    let cart = this.get();
    cart = cart.filter(item => item.productId !== productId);
    this.save(cart);
    showNotification('Item removed from cart.', 'error');
  },

  clear() {
    localStorage.removeItem('zenith_cart');
    window.dispatchEvent(new Event('cartUpdated'));
  },

  count() {
    const cart = this.get();
    return cart.reduce((total, item) => total + item.quantity, 0);
  },

  total() {
    const cart = this.get();
    return cart.reduce((total, item) => total + (item.price * item.quantity), 0);
  }
};

/**
 * Dynamic User-Facing Notifications
 */
function showNotification(message, type = 'success') {
  let container = document.getElementById('notification-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'notification-container';
    container.className = `notification ${type}`;
    document.body.appendChild(container);
  } else {
    container.className = `notification ${type}`;
  }
  
  container.innerHTML = `
    <span>${type === 'success' ? '⚡' : '⚠️'}</span>
    <span>${message}</span>
  `;
  
  // Trigger transition
  setTimeout(() => {
    container.classList.add('show');
  }, 50);

  // Hide after 3 seconds
  setTimeout(() => {
    container.classList.remove('show');
  }, 3000);
}

/**
 * Shared layout component updates (Header states)
 */
async function updateHeaderState() {
  const authBtn = document.getElementById('header-auth-btn');
  const cartBadge = document.getElementById('header-cart-count');
  
  // Update cart count badge
  if (cartBadge) {
    const count = Cart.count();
    cartBadge.textContent = count;
    cartBadge.style.display = count > 0 ? 'flex' : 'none';
  }

  // Update auth button state
  if (authBtn) {
    const auth = await API.checkAuth();
    if (auth.loggedIn) {
      authBtn.innerHTML = `<span>👤</span> ${auth.user.username}`;
      authBtn.onclick = () => window.location.href = '/dashboard.html';
    } else {
      authBtn.innerHTML = `<span>🔑</span> Sign In`;
      authBtn.onclick = () => window.location.href = '/auth.html';
    }
  }
}

// Initial update and event listener hookups
document.addEventListener('DOMContentLoaded', () => {
  updateHeaderState();
  window.addEventListener('cartUpdated', updateHeaderState);
});
