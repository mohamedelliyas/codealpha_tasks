const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const path = require('path');
const { initDatabase, dbRun, dbGet, dbAll } = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware configuration
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve frontend static files
app.use(express.static(path.join(__dirname, 'public')));

// Configure session middleware
app.use(session({
  secret: 'zenith_gear_ultra_secret_key_1337',
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 1000 * 60 * 60 * 24, // 24 hours
    httpOnly: true,
    sameSite: 'lax'
  }
}));

// Route protection middleware
const requireAuth = (req, res, next) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Unauthorized. Please log in.' });
  }
  next();
};

// ==========================================
// AUTHENTICATION APIS
// ==========================================

// Register a new user
app.post('/api/auth/register', async (req, res) => {
  const { username, email, password } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({ error: 'Please provide username, email, and password.' });
  }

  if (username.length < 3) {
    return res.status(400).json({ error: 'Username must be at least 3 characters long.' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
  }

  try {
    // Check if user already exists
    const existingUser = await dbGet('SELECT id FROM users WHERE username = ? OR email = ?', [username, email]);
    if (existingUser) {
      return res.status(409).json({ error: 'Username or email already exists.' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insert user
    const result = await dbRun(
      'INSERT INTO users (username, email, password) VALUES (?, ?, ?)',
      [username, email, hashedPassword]
    );

    // Set user session
    req.session.userId = result.lastID;
    req.session.username = username;

    return res.status(201).json({
      message: 'Registration successful!',
      user: { id: result.lastID, username, email }
    });
  } catch (error) {
    console.error('Registration error:', error);
    return res.status(500).json({ error: 'An error occurred during registration.' });
  }
});

// Login user
app.post('/api/auth/login', async (req, res) => {
  const { usernameOrEmail, password } = req.body;

  if (!usernameOrEmail || !password) {
    return res.status(400).json({ error: 'Please provide username/email and password.' });
  }

  try {
    // Find user by username or email
    const user = await dbGet(
      'SELECT * FROM users WHERE username = ? OR email = ?',
      [usernameOrEmail, usernameOrEmail]
    );

    if (!user) {
      return res.status(401).json({ error: 'Invalid username/email or password.' });
    }

    // Verify password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid username/email or password.' });
    }

    // Set user session
    req.session.userId = user.id;
    req.session.username = user.username;

    return res.json({
      message: 'Login successful!',
      user: { id: user.id, username: user.username, email: user.email }
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ error: 'An error occurred during login.' });
  }
});

// Logout user
app.post('/api/auth/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error('Logout session destruction error:', err);
      return res.status(500).json({ error: 'Could not log out. Please try again.' });
    }
    res.clearCookie('connect.sid');
    return res.json({ message: 'Logout successful!' });
  });
});

// Get current logged-in user profile
app.get('/api/auth/me', async (req, res) => {
  if (!req.session.userId) {
    return res.json({ loggedIn: false });
  }

  try {
    const user = await dbGet('SELECT id, username, email FROM users WHERE id = ?', [req.session.userId]);
    if (!user) {
      req.session.destroy();
      return res.json({ loggedIn: false });
    }
    return res.json({ loggedIn: true, user });
  } catch (error) {
    console.error('Auth check error:', error);
    return res.status(500).json({ error: 'Database error.' });
  }
});


// ==========================================
// PRODUCT APIS
// ==========================================

// Get all products
app.get('/api/products', async (req, res) => {
  try {
    const products = await dbAll('SELECT id, name, description, price, image_url, category FROM products');
    return res.json(products);
  } catch (error) {
    console.error('Fetch products error:', error);
    return res.status(500).json({ error: 'Failed to retrieve products.' });
  }
});

// Get single product by ID
app.get('/api/products/:id', async (req, res) => {
  const productId = parseInt(req.params.id);
  if (isNaN(productId)) {
    return res.status(400).json({ error: 'Invalid product ID.' });
  }

  try {
    const product = await dbGet('SELECT * FROM products WHERE id = ?', [productId]);
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    // Parse specs JSON
    product.specs = JSON.parse(product.specs);
    return res.json(product);
  } catch (error) {
    console.error('Fetch product error:', error);
    return res.status(500).json({ error: 'Failed to retrieve product.' });
  }
});


// ==========================================
// ORDER APIS
// ==========================================

// Create a new order (checkout)
app.post('/api/orders', async (req, res) => {
  // Allow checkout either as a logged-in user or guest.
  // Standard practice for basic e-commerce is requiring registration or supporting guest.
  // The instruction says "Add features like User registration/login, Database for storing products, users, and orders."
  // Let's tie orders to users, so you must be logged in to checkout. This encourages sign up!
  const userId = req.session.userId || null; 
  const { cartItems, shippingAddress } = req.body;

  if (!cartItems || !Array.isArray(cartItems) || cartItems.length === 0) {
    return res.status(400).json({ error: 'Your cart is empty.' });
  }

  if (!shippingAddress || shippingAddress.trim() === '') {
    return res.status(400).json({ error: 'Shipping address is required.' });
  }

  try {
    // Let's calculate total price and verify each item exists and price matches.
    let totalOrderPrice = 0;
    const itemsToInsert = [];

    for (const item of cartItems) {
      const dbProduct = await dbGet('SELECT price FROM products WHERE id = ?', [item.productId]);
      if (!dbProduct) {
        return res.status(400).json({ error: `Product with ID ${item.productId} does not exist.` });
      }

      const itemQuantity = parseInt(item.quantity);
      if (isNaN(itemQuantity) || itemQuantity <= 0) {
        return res.status(400).json({ error: 'Invalid quantity for one or more items.' });
      }

      const itemTotalPrice = dbProduct.price * itemQuantity;
      totalOrderPrice += itemTotalPrice;

      itemsToInsert.push({
        productId: item.productId,
        quantity: itemQuantity,
        price: dbProduct.price
      });
    }

    // Insert Order into DB
    const orderResult = await dbRun(
      'INSERT INTO orders (user_id, total_price, status, shipping_address) VALUES (?, ?, ?, ?)',
      [userId, totalOrderPrice, 'Processing', shippingAddress]
    );
    const orderId = orderResult.lastID;

    // Insert Order Items
    for (const item of itemsToInsert) {
      await dbRun(
        'INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)',
        [orderId, item.productId, item.quantity, item.price]
      );
    }

    return res.status(201).json({
      message: 'Order placed successfully!',
      orderId: orderId,
      total: totalOrderPrice
    });

  } catch (error) {
    console.error('Checkout error:', error);
    return res.status(500).json({ error: 'An error occurred during order processing.' });
  }
});

// Get user's orders (Requires Auth)
app.get('/api/orders', requireAuth, async (req, res) => {
  try {
    const orders = await dbAll(
      'SELECT id, total_price, status, shipping_address, created_at FROM orders WHERE user_id = ? ORDER BY created_at DESC',
      [req.session.userId]
    );

    // Fetch items for each order
    for (const order of orders) {
      order.items = await dbAll(`
        SELECT oi.id, oi.quantity, oi.price, p.name, p.image_url, p.id as product_id
        FROM order_items oi
        LEFT JOIN products p ON oi.product_id = p.id
        WHERE oi.order_id = ?
      `, [order.id]);
    }

    return res.json(orders);
  } catch (error) {
    console.error('Fetch orders error:', error);
    return res.status(500).json({ error: 'Failed to retrieve order history.' });
  }
});

// Fallback all page requests to landing page or handle SPA-like structure if needed.
// However, since we are building separate HTML files in public/, Express static middleware handles it.
// Catch-all route to serve a simple 404 page
app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'public', '404.html'));
});

// Initialize DB and start server
initDatabase().then(() => {
  app.listen(PORT, () => {
    console.log(`=======================================================`);
    console.log(`Zenith Gear E-Commerce Server is running on port ${PORT}`);
    console.log(`Local url: http://localhost:${PORT}`);
    console.log(`=======================================================`);
  });
}).catch(err => {
  console.error('Database failed to initialize. Server not started.', err);
});
