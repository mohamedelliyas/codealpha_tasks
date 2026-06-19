/**
 * Zenith Gear Homepage App Controller
 */

let allProducts = [];
let activeCategory = 'all';

// Fetch products and initialize page
async function initHomepage() {
  const container = document.getElementById('product-list-container');
  
  try {
    // Fetch products list from backend
    allProducts = await API.getProducts();
    
    // Setup category filter event listeners
    setupFilters();
    
    // Render initial products list
    renderProducts();
  } catch (error) {
    console.error('Failed to initialize catalog:', error);
    if (container) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">⚠️</div>
          <p class="empty-state-title">Unable to Load Catalog</p>
          <p class="empty-state-desc">Something went wrong while loading the products. Please reload the page.</p>
          <button class="btn btn-secondary" onclick="window.location.reload()">Retry Connection</button>
        </div>
      `;
    }
  }
}

// Category filter setup
function setupFilters() {
  const filterTabs = document.querySelectorAll('.filter-tab');
  
  filterTabs.forEach(tab => {
    tab.addEventListener('click', (e) => {
      // Remove active class from all tabs
      filterTabs.forEach(t => t.classList.remove('active'));
      
      // Add active class to clicked tab
      tab.classList.add('active');
      
      // Set active category and re-render
      activeCategory = tab.getAttribute('data-category');
      renderProducts();
    });
  });
}

// Render product cards based on category
function renderProducts() {
  const container = document.getElementById('product-list-container');
  if (!container) return;

  // Filter products by active category
  const filteredProducts = activeCategory === 'all'
    ? allProducts
    : allProducts.filter(p => p.category === activeCategory);

  // Clear container
  container.innerHTML = '';

  if (filteredProducts.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📂</div>
        <p class="empty-state-title">No products found</p>
        <p class="empty-state-desc">There are no items in the "${activeCategory}" category at the moment.</p>
      </div>
    `;
    return;
  }

  // Generate cards
  filteredProducts.forEach(product => {
    const card = document.createElement('article');
    card.className = 'glass-card product-card';
    card.id = `product-card-${product.id}`;
    
    card.innerHTML = `
      <div class="product-image-container" onclick="window.location.href='/product.html?id=${product.id}'" style="cursor: pointer;">
        <img src="${product.image_url}" alt="${product.name}" class="product-image" loading="lazy">
      </div>
      <div class="product-category">${product.category}</div>
      <h2 class="product-title" onclick="window.location.href='/product.html?id=${product.id}'" style="cursor: pointer; hover: underline;">
        ${product.name}
      </h2>
      <p class="product-desc">${product.description}</p>
      <div class="product-footer">
        <span class="product-price">$${product.price.toFixed(2)}</span>
        <button class="btn btn-primary btn-sm" onclick="handleAddToCart(${product.id}, '${product.name}', ${product.price}, '${product.image_url}')" id="btn-add-to-cart-${product.id}">
          Add to Cart
        </button>
      </div>
    `;
    
    container.appendChild(card);
  });
}

// Event handler for Add to Cart button
function handleAddToCart(productId, name, price, imageUrl) {
  // Prevent default bubbling and add to cart
  Cart.add(productId, 1, name, price, imageUrl);
}

// Fire init when DOM is loaded
document.addEventListener('DOMContentLoaded', initHomepage);
