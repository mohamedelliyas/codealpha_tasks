/**
 * Zenith Gear Shopping Cart Controller
 */

let userIsLoggedIn = false;

async function initCartPage() {
  // Check auth state
  const auth = await API.checkAuth();
  userIsLoggedIn = auth.loggedIn;

  // Listen to cart events to re-render
  window.addEventListener('cartUpdated', renderCart);

  // Initial render
  renderCart();
}

function renderCart() {
  const wrapper = document.getElementById('cart-content-wrapper');
  if (!wrapper) return;

  const items = Cart.get();

  if (items.length === 0) {
    wrapper.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <div class="empty-state-icon">🛒</div>
        <p class="empty-state-title">Your cart is empty</p>
        <p class="empty-state-desc">Explore our catalog and customize your desktop setup with premium gear.</p>
        <a href="/index.html" class="btn btn-primary">Go to Catalog</a>
      </div>
    `;
    return;
  }

  // Calculate pricing
  const subtotal = Cart.total();
  const shipping = subtotal >= 150 ? 0 : 15.00; // Free shipping over $150
  const tax = subtotal * 0.08; // 8% sales tax
  const total = subtotal + shipping + tax;

  // Compile items HTML
  let itemsHtml = '';
  items.forEach(item => {
    itemsHtml += `
      <div class="cart-item">
        <img src="${item.imageUrl}" alt="${item.name}" class="cart-item-img">
        <div class="cart-item-details">
          <h3 class="cart-item-title">${item.name}</h3>
          <div class="cart-item-price">$${item.price.toFixed(2)}</div>
        </div>
        <div class="cart-item-qty-row">
          <div class="qty-selector">
            <button class="qty-btn" onclick="updateCartItemQty(${item.productId}, -1)">-</button>
            <span class="qty-val">${item.quantity}</span>
            <button class="qty-btn" onclick="updateCartItemQty(${item.productId}, 1)">+</button>
          </div>
          <button class="cart-item-remove" onclick="removeCartItem(${item.productId})" aria-label="Remove item">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </div>
    `;
  });

  wrapper.innerHTML = `
    <!-- Left: Cart Items List -->
    <div class="cart-items-container">
      ${itemsHtml}
    </div>

    <!-- Right: Summary & Checkout Forms -->
    <div class="checkout-sidebar">
      <div class="glass-card">
        <h3 style="font-family: var(--font-display); font-size: 18px; margin-bottom: 20px; font-weight: 600;">Order Summary</h3>
        
        <div class="summary-row">
          <span>Subtotal</span>
          <span>$${subtotal.toFixed(2)}</span>
        </div>
        <div class="summary-row">
          <span>Shipping</span>
          <span>${shipping === 0 ? 'FREE' : `$${shipping.toFixed(2)}`}</span>
        </div>
        <div class="summary-row" style="margin-bottom: 20px;">
          <span>Estimated Tax (8%)</span>
          <span>$${tax.toFixed(2)}</span>
        </div>

        <div class="summary-row total">
          <span>Total</span>
          <span>$${total.toFixed(2)}</span>
        </div>

        <!-- Shipping form -->
        <form id="checkout-form" style="margin-top: 24px;" onsubmit="handleCheckout(event)">
          <div class="form-group">
            <label for="shipping-address">Shipping Address</label>
            <textarea id="shipping-address" class="form-control" rows="3" placeholder="Enter your full street address, city, state, and zip code..." required style="resize: none; font-family: inherit; font-size: 13px;"></textarea>
          </div>
          
          <button type="submit" class="btn btn-primary" style="width: 100%; margin-top: 10px;" id="btn-checkout-submit">
            ${userIsLoggedIn ? 'Submit Order' : 'Sign In to Order'}
          </button>
        </form>
      </div>
    </div>
  `;
}

// Inline cart quantity adjuster
window.updateCartItemQty = function(productId, change) {
  const items = Cart.get();
  const item = items.find(i => i.productId === productId);
  if (item) {
    const newQty = item.quantity + change;
    Cart.updateQuantity(productId, newQty);
  }
};

// Remove cart item
window.removeCartItem = function(productId) {
  Cart.remove(productId);
};

// Checkout submit handler
window.handleCheckout = async function(e) {
  e.preventDefault();

  if (!userIsLoggedIn) {
    showNotification('Please sign in to complete checkout.', 'error');
    // Save address state in sessionStorage so they don't have to retype it
    const address = document.getElementById('shipping-address').value;
    sessionStorage.setItem('temp_shipping_address', address);
    
    // Redirect to login with cart redirect
    setTimeout(() => {
      window.location.href = '/auth.html?next=/cart.html';
    }, 1000);
    return;
  }

  const shippingAddress = document.getElementById('shipping-address').value.trim();
  if (!shippingAddress) {
    showNotification('Please enter a valid shipping address.', 'error');
    return;
  }

  const items = Cart.get();
  const formattedItems = items.map(item => ({
    productId: item.productId,
    quantity: item.quantity
  }));

  try {
    const btn = document.getElementById('btn-checkout-submit');
    btn.disabled = true;
    btn.textContent = 'Processing Order...';

    const result = await API.placeOrder(formattedItems, shippingAddress);
    
    showNotification('Thank you! Order placed successfully.');
    Cart.clear();
    sessionStorage.removeItem('temp_shipping_address');

    // Redirect to dashboard order log
    setTimeout(() => {
      window.location.href = '/dashboard.html';
    }, 1200);

  } catch (err) {
    showNotification(err.message, 'error');
    const btn = document.getElementById('btn-checkout-submit');
    btn.disabled = false;
    btn.textContent = 'Submit Order';
  }
};

// Bind init and retrieve cached address
document.addEventListener('DOMContentLoaded', () => {
  initCartPage();
  
  // Retrieve saved shipping address if coming back from login
  setTimeout(() => {
    const savedAddress = sessionStorage.getItem('temp_shipping_address');
    const input = document.getElementById('shipping-address');
    if (savedAddress && input) {
      input.value = savedAddress;
    }
  }, 100);
});
