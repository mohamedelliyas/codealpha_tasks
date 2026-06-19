const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const dbPath = path.join(__dirname, 'zenith_gear.db');

// Connect to SQLite database
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error connecting to database:', err.message);
  } else {
    console.log('Connected to the SQLite database: zenith_gear.db');
  }
});

// Helper functions to wrap sqlite3 queries in Promises for modern async/await syntax
const dbRun = (query, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(query, params, function (err) {
      if (err) reject(err);
      else resolve(this); // 'this' contains lastID and changes
    });
  });
};

const dbGet = (query, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(query, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

const dbAll = (query, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(query, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

// Initialize database schema
const initDatabase = async () => {
  try {
    // 1. Users Table
    await dbRun(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 2. Products Table
    await dbRun(`
      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        price REAL NOT NULL,
        image_url TEXT NOT NULL,
        category TEXT NOT NULL,
        specs TEXT NOT NULL
      )
    `);

    // 3. Orders Table
    await dbRun(`
      CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        total_price REAL NOT NULL,
        status TEXT DEFAULT 'Pending',
        shipping_address TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    // 4. Order Items Table
    await dbRun(`
      CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL,
        product_id INTEGER,
        quantity INTEGER NOT NULL,
        price REAL NOT NULL,
        FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
      )
    `);

    console.log('Database tables verified/created successfully.');

    // Seed initial products if the table is empty
    const productCount = await dbGet('SELECT COUNT(*) as count FROM products');
    if (productCount.count === 0) {
      console.log('Products table empty. Seeding initial products...');
      const seedProducts = [
        {
          name: 'Apex Keyboard v3',
          description: 'A premium, hot-swappable mechanical keyboard featuring a 75% layout, custom-lubed tactile switches, and high-fidelity double-shot PBT keycaps. Crafted with an aluminum top frame for ultimate desk aesthetics.',
          price: 189.99,
          image_url: '/images/apex_keyboard.png',
          category: 'Keyboards',
          specs: JSON.stringify({
            'Switch Type': 'Gateron Brown (Tactile, Hot-swappable)',
            'Keycaps': 'PBT Double-Shot, Cherry Profile',
            'Layout': '75% Minimalist Layout',
            'Connectivity': 'Detachable Braided USB-C',
            'Backlight': 'RGB Customizable South-facing LEDs'
          })
        },
        {
          name: 'Nova Wireless Headset',
          description: 'High-end audiophile grade gaming and music headset. Featuring hybrid active noise cancellation, custom 40mm neodymium drivers, and a plush memory foam headband covered in breathable mesh.',
          price: 249.99,
          image_url: '/images/nova_headphones.png',
          category: 'Audio',
          specs: JSON.stringify({
            'Drivers': '40mm Custom Neodymium',
            'Battery Life': 'Up to 30 Hours (ANC On)',
            'ANC': 'Hybrid Active Noise Cancellation',
            'Connectivity': 'Bluetooth 5.2 & Low-Latency 2.4GHz Wireless',
            'Microphone': 'Detachable Broadcast-Grade Cardioid'
          })
        },
        {
          name: 'Orbit Desk Mat',
          description: 'Elevate your desk setup with a luxurious merino wool felt desk mat. Features a non-slip natural cork base and stitched anti-fray edges for a clean, premium surface to support your workspace.',
          price: 59.99,
          image_url: '/images/orbit_desk_mat.png',
          category: 'Accessories',
          specs: JSON.stringify({
            'Material': '80% Merino Wool, 20% Polyester Felt, Natural Cork Base',
            'Dimensions': '900mm x 400mm (Extended Size)',
            'Thickness': '4mm',
            'Colorway': 'Minimalist Space Gray',
            'Care': 'Spot Cleanable with Mild Detergent'
          })
        },
        {
          name: 'Ion Charge Dock',
          description: 'A minimalist 3-in-1 magnetic wireless charging dock. Charge your smartphone, wireless earbuds, and smartwatch concurrently on a singular heavy anodized aluminum stand.',
          price: 79.99,
          image_url: '/images/ion_charge_dock.png',
          category: 'Charging',
          specs: JSON.stringify({
            'Compatibilities': 'iPhone MagSafe, Apple Watch, Qi-enabled Earbuds',
            'Charging Output': '15W Fast Wireless Charging (Phone), 5W (Watch/Buds)',
            'Material': 'CNC Anodized Space Gray Aluminum',
            'Safety Features': 'Over-voltage & Over-temperature Protection',
            'Input': 'USB-C PD 30W Adapter Required'
          })
        },
        {
          name: 'Helios Desk Lamp',
          description: 'An architectural smart desk lamp designed to cast the perfect diffuse ambient light. Adjust brightness, color temperature, and angle seamlessly with intuitive touch controls or smart home integration.',
          price: 129.99,
          image_url: '/images/helios_desk_lamp.png',
          category: 'Lighting',
          specs: JSON.stringify({
            'Luminance': '800 Lumens Max (Dimmable)',
            'Color Temp Range': '2700K (Warm Glow) to 6500K (Cool Daylight)',
            'Smart Integration': 'Apple HomeKit, Google Home, Amazon Alexa',
            'CRI': 'Ra > 95 (True Color Rendering)',
            'Base Charger': 'Built-in 5W USB-A pass-through port'
          })
        },
        {
          name: 'Vortex Keycaps',
          description: 'Customize your mechanical keyboard with this stunning double-shot PBT keycap set. Features high-contrast dark cyberpunk legends that resist fading, oil, and wear over years of heavy usage.',
          price: 45.99,
          image_url: '/images/vortex_keycaps.png',
          category: 'Keyboards',
          specs: JSON.stringify({
            'Profile': 'Cherry Profile Keycaps',
            'Compatibility': 'Fits standard ANSI/ISO 60%, 65%, 75%, and Full-Size',
            'Material': 'Double-shot PBT, 1.5mm Thickness',
            'Legends': 'Opaque, Crisp Cherry-style Typeface',
            'Colors': 'Midnight Cyberpunk (Dark Indigo & Cyan)'
          })
        }
      ];

      for (const p of seedProducts) {
        await dbRun(
          'INSERT INTO products (name, description, price, image_url, category, specs) VALUES (?, ?, ?, ?, ?, ?)',
          [p.name, p.description, p.price, p.image_url, p.category, p.specs]
        );
      }
      console.log('Seeded 6 default products successfully.');
    }
  } catch (error) {
    console.error('Error during database initialization:', error);
  }
};

module.exports = {
  db,
  dbRun,
  dbGet,
  dbAll,
  initDatabase
};
