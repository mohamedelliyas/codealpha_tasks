const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const bcrypt = require('bcryptjs');
const path = require('path');

let dbPromise = null;

async function getDatabase() {
  if (dbPromise) return dbPromise;
  
  dbPromise = (async () => {
    const db = await open({
      filename: path.join(__dirname, 'social.db'),
      driver: sqlite3.Database
    });

    // Enable foreign keys
    await db.run('PRAGMA foreign_keys = ON');

    // Create tables
    await db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        display_name TEXT NOT NULL,
        bio TEXT,
        avatar_url TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        content TEXT NOT NULL,
        image_url TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS comments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        post_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        content TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS likes (
        post_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        PRIMARY KEY (post_id, user_id),
        FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS followers (
        follower_id INTEGER NOT NULL,
        following_id INTEGER NOT NULL,
        PRIMARY KEY (follower_id, following_id),
        FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (following_id) REFERENCES users(id) ON DELETE CASCADE
      );
    `);

    // Seed data if database is empty
    const userCount = await db.get('SELECT COUNT(*) as count FROM users');
    if (userCount.count === 0) {
      console.log('Seeding initial data...');
      
      const salt = await bcrypt.genSalt(10);
      const defaultPasswordHash = await bcrypt.hash('password123', salt);

      // Create users
      const users = [
        {
          username: 'alice',
          password_hash: defaultPasswordHash,
          display_name: 'Alice Vance',
          bio: 'Tech enthusiast, UI/UX developer, and avid coffee drinker. Let\'s build something cool! 🚀',
          avatar_url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&h=150&fit=crop&crop=face'
        },
        {
          username: 'bob',
          password_hash: defaultPasswordHash,
          display_name: 'Bob Miller',
          bio: 'Backend engineer. I turn coffee into code and server-side logic. Open source contributor. 🛠️',
          avatar_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=face'
        },
        {
          username: 'charlie',
          password_hash: defaultPasswordHash,
          display_name: 'Charlie Smith',
          bio: 'Digital nomad, photographer, and adventurer. Documenting the world one click at a time. 📸⛰️',
          avatar_url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&h=150&fit=crop&crop=face'
        }
      ];

      const insertedUsers = [];
      for (const u of users) {
        const result = await db.run(
          `INSERT INTO users (username, password_hash, display_name, bio, avatar_url) VALUES (?, ?, ?, ?, ?)`,
          [u.username, u.password_hash, u.display_name, u.bio, u.avatar_url]
        );
        insertedUsers.push({ id: result.lastID, username: u.username });
      }

      const aliceId = insertedUsers.find(u => u.username === 'alice').id;
      const bobId = insertedUsers.find(u => u.username === 'bob').id;
      const charlieId = insertedUsers.find(u => u.username === 'charlie').id;

      // Follows
      // Alice follows Bob & Charlie
      // Bob follows Alice
      // Charlie follows Alice & Bob
      await db.run(`INSERT INTO followers (follower_id, following_id) VALUES (?, ?)`, [aliceId, bobId]);
      await db.run(`INSERT INTO followers (follower_id, following_id) VALUES (?, ?)`, [aliceId, charlieId]);
      await db.run(`INSERT INTO followers (follower_id, following_id) VALUES (?, ?)`, [bobId, aliceId]);
      await db.run(`INSERT INTO followers (follower_id, following_id) VALUES (?, ?)`, [charlieId, aliceId]);
      await db.run(`INSERT INTO followers (follower_id, following_id) VALUES (?, ?)`, [charlieId, bobId]);

      // Seed Posts
      const posts = [
        {
          user_id: aliceId,
          content: 'Just launched my new open-source portfolio website! Built with modern Vanilla JS and CSS variables. Let me know what you think! 🚀💻 #webdev #portfolio',
          image_url: 'https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?w=800&h=450&fit=crop'
        },
        {
          user_id: bobId,
          content: 'Spent the weekend optimizing database queries on an Express API. Reduced load times by 40% using proper indexes and caching. Backend dev is satisfying! ⚡📊',
          image_url: null
        },
        {
          user_id: charlieId,
          content: 'Caught a beautiful sunrise at the top of the mountains this morning. Hard hike but totally worth it. Nature never fails to amaze. ⛰️🌅',
          image_url: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=800&h=450&fit=crop'
        }
      ];

      const insertedPosts = [];
      for (const p of posts) {
        const result = await db.run(
          `INSERT INTO posts (user_id, content, image_url) VALUES (?, ?, ?)`,
          [p.user_id, p.content, p.image_url]
        );
        insertedPosts.push({ id: result.lastID, user_id: p.user_id });
      }

      const post1Id = insertedPosts[0].id;
      const post2Id = insertedPosts[1].id;
      const post3Id = insertedPosts[2].id;

      // Seed Likes
      await db.run(`INSERT INTO likes (post_id, user_id) VALUES (?, ?)`, [post1Id, bobId]);
      await db.run(`INSERT INTO likes (post_id, user_id) VALUES (?, ?)`, [post1Id, charlieId]);
      await db.run(`INSERT INTO likes (post_id, user_id) VALUES (?, ?)`, [post2Id, aliceId]);
      await db.run(`INSERT INTO likes (post_id, user_id) VALUES (?, ?)`, [post3Id, aliceId]);
      await db.run(`INSERT INTO likes (post_id, user_id) VALUES (?, ?)`, [post3Id, bobId]);

      // Seed Comments
      await db.run(
        `INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)`,
        [post1Id, bobId, 'Looks absolutely stunning, Alice! Clean design. CSS variables are the way to go. 🎨']
      );
      await db.run(
        `INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)`,
        [post1Id, charlieId, 'Wow! Love the layouts and smooth animations! Inspiring work!']
      );
      await db.run(
        `INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)`,
        [post2Id, aliceId, 'That database speedup is awesome, Bob! Do you have a blog post about it? 📈']
      );
      await db.run(
        `INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)`,
        [post3Id, aliceId, 'Incredible capture, Charlie! The lighting is perfect. Which camera did you use?']
      );
      await db.run(
        `INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)`,
        [post3Id, charlieId, '@alice I used my trusty Sony a7III with a 24-70mm lens! Thanks!']
      );
    }

    return db;
  })();

  return dbPromise;
}

module.exports = { getDatabase };
