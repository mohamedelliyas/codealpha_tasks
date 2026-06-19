/**
 * Zenith Gear Dashboard Controller
 */

document.addEventListener('DOMContentLoaded', async () => {
  // 1. Guard check: User must be logged in to view dashboard
  const auth = await API.checkAuth();
  if (!auth.loggedIn) {
    showNotification('Access denied. Please login first.', 'error');
    setTimeout(() => {
      window.location.href = '/auth.html';
    }, 800);
    return;
  }

  // Render User Card info
  renderProfile(auth.user);

  // Fetch and render orders
  loadUserOrders();
});

function renderProfile(user) {
  const profileContainer = document.getElementById('profile-container');
  if (!profileContainer) return;

  const initial = user.username.charAt(0).toUpperCase();

  profileContainer.innerHTML = `
    <div class="profile-avatar">${initial}</div>
    <div class="profile-info" style="flex-grow: 1;">
      <h2>Welcome, ${user.username}</h2>
      <p>Email: ${user.email} &bull; Account Registered</p>
    </div>
    <button class="btn btn-secondary" onclick="handleLogout()" id="btn-logout" style="padding: 8px 16px; font-size: 13px;">
      Sign Out
    </button>
  `;
}

async function loadUserOrders() {
  const listContainer = document.getElementById('orders-list-container');
  if (!listContainer) return;

  try {
    const orders = await API.getOrders();
    listContainer.innerHTML = '';

    if (orders.length === 0) {
      listContainer.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📦</div>
          <p class="empty-state-title">No orders yet</p>
          <p class="empty-state-desc">You haven't placed any orders with Zenith Gear. Start customizing your workspace today!</p>
          <a href="/index.html" class="btn btn-primary">Go to Catalog</a>
        </div>
      `;
      return;
    }

    // Render orders
    orders.forEach(order => {
      // Format date nicely
      const orderDate = new Date(order.created_at).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });

      // Map order items to html lists
      let itemsHtml = '';
      order.items.forEach(item => {
        const itemImg = item.image_url || '/images/apex_keyboard.png'; // fallback
        itemsHtml += `
          <div class="order-detail-item">
            <div style="display: flex; align-items: center; gap: 12px;">
              <img src="${itemImg}" alt="${item.name}" style="width: 40px; height: 40px; border-radius: 6px; object-fit: cover;">
              <div>
                <span class="order-detail-item-title">${item.name || 'Unknown Product'}</span>
                <span style="display: block; font-size: 11px; color: var(--text-muted);">Qty: ${item.quantity}</span>
              </div>
            </div>
            <strong>$${(item.price * item.quantity).toFixed(2)}</strong>
          </div>
        `;
      });

      const orderCard = document.createElement('div');
      orderCard.className = 'glass-card order-card';
      orderCard.id = `order-card-${order.id}`;

      // Calculate status class for styling
      const statusClass = order.status.toLowerCase();

      orderCard.innerHTML = `
        <div class="order-header">
          <div>
            <span class="order-id">Order ID: #ZG-${10000 + order.id}</span>
            <div class="order-date">${orderDate}</div>
          </div>
          <span class="order-status ${statusClass}">${order.status}</span>
        </div>
        
        <div class="order-items-list" style="display: flex; flex-direction: column; gap: 10px;">
          ${itemsHtml}
        </div>

        <div class="order-shipping">
          <div><strong>Shipping Address:</strong> ${order.shipping_address}</div>
          <div style="margin-top: 10px; display: flex; justify-content: space-between; align-items: center;">
            <span style="font-weight: 600; color: var(--text-primary);">Total Paid:</span>
            <span style="font-size: 18px; font-weight: 700; color: var(--secondary);">$${order.total_price.toFixed(2)}</span>
          </div>
        </div>
      `;

      listContainer.appendChild(orderCard);
    });

  } catch (error) {
    console.error('Error fetching orders:', error);
    listContainer.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">⚠️</div>
        <p class="empty-state-title">Error Loading Orders</p>
        <p class="empty-state-desc">Failed to fetch order history from server. Please refresh or try again later.</p>
      </div>
    `;
  }
}

// Log out handler
window.handleLogout = async function() {
  try {
    await API.logout();
    showNotification('Logged out successfully.');
    setTimeout(() => {
      window.location.href = '/index.html';
    }, 800);
  } catch (err) {
    showNotification(err.message, 'error');
  }
};
