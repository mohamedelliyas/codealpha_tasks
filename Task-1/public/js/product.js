/**
 * Zenith Gear Product Details Controller
 */

let currentProduct = null;
let selectedQuantity = 1;

async function initProductDetails() {
  const container = document.getElementById('product-detail-container');
  if (!container) return;

  // Extract ID from query params
  const urlParams = new URLSearchParams(window.location.search);
  const productId = urlParams.get('id');

  if (!productId) {
    renderError('Product ID is missing in request.');
    return;
  }

  try {
    // Fetch detailed product info from backend
    currentProduct = await API.getProductById(productId);
    
    // Set document title
    document.title = `${currentProduct.name} | Zenith Gear`;
    
    // Render product details
    renderDetails();
  } catch (error) {
    console.error('Error loading product:', error);
    renderError('The requested product could not be found or failed to load.');
  }
}

function renderError(message) {
  const container = document.getElementById('product-detail-container');
  if (container) {
    container.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <div class="empty-state-icon">⚠️</div>
        <p class="empty-state-title">Product Error</p>
        <p class="empty-state-desc">${message}</p>
        <a href="/index.html" class="btn btn-primary">Return to Shop</a>
      </div>
    `;
  }
}

function renderDetails() {
  const container = document.getElementById('product-detail-container');
  if (!container || !currentProduct) return;

  // Map Specs object to table rows
  let specsHtml = '';
  if (currentProduct.specs && typeof currentProduct.specs === 'object') {
    specsHtml = Object.entries(currentProduct.specs)
      .map(([key, val]) => `
        <tr>
          <td class="spec-name">${key}</td>
          <td class="spec-val">${val}</td>
        </tr>
      `).join('');
  }

  container.innerHTML = `
    <!-- Left Column: Gallery / Image -->
    <div class="detail-gallery">
      <img src="${currentProduct.image_url}" alt="${currentProduct.name}">
    </div>

    <!-- Right Column: Specs & Purchase Panel -->
    <div class="detail-info">
      <span class="category">${currentProduct.category}</span>
      <h1>${currentProduct.name}</h1>
      <div class="price">$${currentProduct.price.toFixed(2)}</div>
      <p class="description">${currentProduct.description}</p>
      
      <!-- Interactive purchase controls -->
      <div class="action-row">
        <div class="qty-selector">
          <button class="qty-btn" id="qty-minus" onclick="updateQty(-1)" aria-label="Decrease quantity">-</button>
          <span class="qty-val" id="qty-display">${selectedQuantity}</span>
          <button class="qty-btn" id="qty-plus" onclick="updateQty(1)" aria-label="Increase quantity">+</button>
        </div>
        <button class="btn btn-primary" style="flex-grow: 1;" onclick="addToCartFromDetails()" id="btn-add-detail">
          Add to Cart
        </button>
      </div>

      <!-- Specifications Table -->
      <div class="specs-section">
        <h3>Technical Specifications</h3>
        <table class="specs-table">
          <tbody>
            ${specsHtml || '<tr><td colspan="2">No specs available.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// Update local state quantity
window.updateQty = function(change) {
  const newQty = selectedQuantity + change;
  if (newQty >= 1 && newQty <= 10) {
    selectedQuantity = newQty;
    const display = document.getElementById('qty-display');
    if (display) display.textContent = selectedQuantity;
  } else if (newQty > 10) {
    showNotification('Maximum limit is 10 units per order.', 'error');
  }
};

// Add to cart click handler
window.addToCartFromDetails = function() {
  if (!currentProduct) return;
  Cart.add(
    currentProduct.id, 
    selectedQuantity, 
    currentProduct.name, 
    currentProduct.price, 
    currentProduct.image_url
  );
  // Reset quantity display
  selectedQuantity = 1;
  const display = document.getElementById('qty-display');
  if (display) display.textContent = selectedQuantity;
};

// Bind init on page load
document.addEventListener('DOMContentLoaded', initProductDetails);
