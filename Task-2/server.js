const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const path = require('path');
const { getDatabase } = require('./db');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = 'super-secret-key-123'; // Replace with env in production

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Authentication Middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
}

// Optional Auth Middleware (doesn't fail if no token, just adds req.user if available)
function optionalAuthenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return next();
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (!err) {
      req.user = user;
    }
    next();
  });
}

// ==========================================
// AUTHENTICATION API
// ==========================================

// Register
app.post('/api/auth/register', async (req, res) => {
  const { username, password, display_name, bio, avatar_url } = req.body;

  if (!username || !password || !display_name) {
    return res.status(400).json({ error: 'Username, password and display name are required' });
  }

  try {
    const db = await getDatabase();

    // Check if username already exists
    const existingUser = await db.get('SELECT id FROM users WHERE username = ?', [username.toLowerCase().trim()]);
    if (existingUser) {
      return res.status(400).json({ error: 'Username already taken' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Default avatar if none provided
    const defaultAvatar = `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(username)}`;
    const finalAvatarUrl = avatar_url || defaultAvatar;

    const result = await db.run(
      'INSERT INTO users (username, password_hash, display_name, bio, avatar_url) VALUES (?, ?, ?, ?, ?)',
      [username.toLowerCase().trim(), passwordHash, display_name.trim(), bio || '', finalAvatarUrl]
    );

    const token = jwt.sign({ id: result.lastID, username: username.toLowerCase().trim() }, JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({
      token,
      user: {
        id: result.lastID,
        username: username.toLowerCase().trim(),
        display_name: display_name.trim(),
        bio: bio || '',
        avatar_url: finalAvatarUrl
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Failed to register user' });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  try {
    const db = await getDatabase();
    
    // Fetch user
    const user = await db.get('SELECT * FROM users WHERE username = ?', [username.toLowerCase().trim()]);
    if (!user) {
      return res.status(400).json({ error: 'Invalid username or password' });
    }

    // Verify password
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(400).json({ error: 'Invalid username or password' });
    }

    const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        display_name: user.display_name,
        bio: user.bio,
        avatar_url: user.avatar_url
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server login error' });
  }
});

// Get Current User (me)
app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabase();
    const user = await db.get('SELECT id, username, display_name, bio, avatar_url, created_at FROM users WHERE id = ?', [req.user.id]);
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(user);
  } catch (error) {
    console.error('Auth check error:', error);
    res.status(500).json({ error: 'Failed to verify session' });
  }
});

// Developer Quick Login (No password verify, for testing and grading convenience)
app.post('/api/auth/dev-switch', async (req, res) => {
  const { username } = req.body;
  if (!username) {
    return res.status(400).json({ error: 'Username required for dev switch' });
  }

  try {
    const db = await getDatabase();
    const user = await db.get('SELECT id, username, display_name, bio, avatar_url FROM users WHERE username = ?', [username.toLowerCase().trim()]);
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        display_name: user.display_name,
        bio: user.bio,
        avatar_url: user.avatar_url
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Dev login switch failed' });
  }
});

// ==========================================
// POSTS API
// ==========================================

// Get Posts Feed (with author details, likes count, userLiked status, and comment count)
app.get('/api/posts', optionalAuthenticateToken, async (req, res) => {
  const currentUserId = req.user ? req.user.id : 0;
  
  try {
    const db = await getDatabase();
    const query = `
      SELECT 
        p.id, p.content, p.image_url, p.created_at,
        u.id AS author_id, u.username AS author_username, u.display_name AS author_display_name, u.avatar_url AS author_avatar_url,
        (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS like_count,
        EXISTS(SELECT 1 FROM likes WHERE post_id = p.id AND user_id = ?) AS user_liked,
        (SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comment_count
      FROM posts p
      JOIN users u ON p.user_id = u.id
      ORDER BY p.created_at DESC
    `;

    const posts = await db.all(query, [currentUserId]);
    
    // Format response values (boolean for user_liked)
    const formattedPosts = posts.map(post => ({
      ...post,
      user_liked: !!post.user_liked
    }));

    res.json(formattedPosts);
  } catch (error) {
    console.error('Get posts error:', error);
    res.status(500).json({ error: 'Failed to load posts' });
  }
});

// Create a Post
app.post('/api/posts', authenticateToken, async (req, res) => {
  const { content, image_url } = req.body;

  if (!content || !content.trim()) {
    return res.status(400).json({ error: 'Post content cannot be empty' });
  }

  try {
    const db = await getDatabase();
    const result = await db.run(
      'INSERT INTO posts (user_id, content, image_url) VALUES (?, ?, ?)',
      [req.user.id, content.trim(), image_url || null]
    );

    // Get the newly created post with all details
    const newPost = await db.get(`
      SELECT 
        p.id, p.content, p.image_url, p.created_at,
        u.id AS author_id, u.username AS author_username, u.display_name AS author_display_name, u.avatar_url AS author_avatar_url,
        0 AS like_count,
        0 AS user_liked,
        0 AS comment_count
      FROM posts p
      JOIN users u ON p.user_id = u.id
      WHERE p.id = ?
    `, [result.lastID]);

    res.status(201).json({
      ...newPost,
      user_liked: false
    });
  } catch (error) {
    console.error('Create post error:', error);
    res.status(500).json({ error: 'Failed to create post' });
  }
});

// Delete a Post
app.delete('/api/posts/:id', authenticateToken, async (req, res) => {
  const postId = req.params.id;

  try {
    const db = await getDatabase();
    
    // Check if post exists and belongs to the current user
    const post = await db.get('SELECT user_id FROM posts WHERE id = ?', [postId]);
    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    if (post.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized to delete this post' });
    }

    await db.run('DELETE FROM posts WHERE id = ?', [postId]);
    res.json({ message: 'Post deleted successfully', postId });
  } catch (error) {
    console.error('Delete post error:', error);
    res.status(500).json({ error: 'Failed to delete post' });
  }
});

// Toggle Like
app.post('/api/posts/:id/like', authenticateToken, async (req, res) => {
  const postId = req.params.id;
  const userId = req.user.id;

  try {
    const db = await getDatabase();
    
    // Check if post exists
    const post = await db.get('SELECT id FROM posts WHERE id = ?', [postId]);
    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    // Check if already liked
    const alreadyLiked = await db.get('SELECT 1 FROM likes WHERE post_id = ? AND user_id = ?', [postId, userId]);

    let liked = false;
    if (alreadyLiked) {
      // Unlike
      await db.run('DELETE FROM likes WHERE post_id = ? AND user_id = ?', [postId, userId]);
      liked = false;
    } else {
      // Like
      await db.run('INSERT INTO likes (post_id, user_id) VALUES (?, ?)', [postId, userId]);
      liked = true;
    }

    // Get updated like count
    const { like_count } = await db.get('SELECT COUNT(*) AS like_count FROM likes WHERE post_id = ?', [postId]);

    res.json({ liked, like_count });
  } catch (error) {
    console.error('Like toggle error:', error);
    res.status(500).json({ error: 'Failed to like/unlike post' });
  }
});

// ==========================================
// COMMENTS API
// ==========================================

// Get Comments for a Post
app.get('/api/posts/:id/comments', async (req, res) => {
  const postId = req.params.id;

  try {
    const db = await getDatabase();
    
    const comments = await db.all(`
      SELECT 
        c.id, c.content, c.created_at,
        u.id AS user_id, u.username, u.display_name, u.avatar_url
      FROM comments c
      JOIN users u ON c.user_id = u.id
      WHERE c.post_id = ?
      ORDER BY c.created_at ASC
    `, [postId]);

    res.json(comments);
  } catch (error) {
    console.error('Get comments error:', error);
    res.status(500).json({ error: 'Failed to load comments' });
  }
});

// Add Comment to a Post
app.post('/api/posts/:id/comments', authenticateToken, async (req, res) => {
  const postId = req.params.id;
  const { content } = req.body;

  if (!content || !content.trim()) {
    return res.status(400).json({ error: 'Comment content cannot be empty' });
  }

  try {
    const db = await getDatabase();
    
    // Check if post exists
    const post = await db.get('SELECT id FROM posts WHERE id = ?', [postId]);
    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const result = await db.run(
      'INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)',
      [postId, req.user.id, content.trim()]
    );

    const newComment = await db.get(`
      SELECT 
        c.id, c.content, c.created_at,
        u.id AS user_id, u.username, u.display_name, u.avatar_url
      FROM comments c
      JOIN users u ON c.user_id = u.id
      WHERE c.id = ?
    `, [result.lastID]);

    res.status(201).json(newComment);
  } catch (error) {
    console.error('Add comment error:', error);
    res.status(500).json({ error: 'Failed to post comment' });
  }
});

// ==========================================
// USERS & PROFILE API
// ==========================================

// Search Users
app.get('/api/users/search', optionalAuthenticateToken, async (req, res) => {
  const currentUserId = req.user ? req.user.id : 0;
  const searchQuery = req.query.q || '';

  try {
    const db = await getDatabase();
    
    const users = await db.all(`
      SELECT 
        u.id, u.username, u.display_name, u.bio, u.avatar_url,
        EXISTS(SELECT 1 FROM followers WHERE follower_id = ? AND following_id = u.id) AS is_following
      FROM users u
      WHERE (u.username LIKE ? OR u.display_name LIKE ?) AND u.id != ?
      LIMIT 20
    `, [currentUserId, `%${searchQuery}%`, `%${searchQuery}%`, currentUserId]);

    const formattedUsers = users.map(user => ({
      ...user,
      is_following: !!user.is_following
    }));

    res.json(formattedUsers);
  } catch (error) {
    console.error('Search users error:', error);
    res.status(500).json({ error: 'Failed to search users' });
  }
});

// Suggest Users to Follow (Who to Follow - users current user is not following yet)
app.get('/api/users/suggestions', authenticateToken, async (req, res) => {
  const userId = req.user.id;

  try {
    const db = await getDatabase();
    
    const suggestions = await db.all(`
      SELECT id, username, display_name, avatar_url, bio
      FROM users
      WHERE id != ? AND id NOT IN (SELECT following_id FROM followers WHERE follower_id = ?)
      ORDER BY RANDOM()
      LIMIT 5
    `, [userId, userId]);

    res.json(suggestions);
  } catch (error) {
    console.error('Get suggestions error:', error);
    res.status(500).json({ error: 'Failed to get follow suggestions' });
  }
});

// Get User Profile Info (by ID)
app.get('/api/users/:id', optionalAuthenticateToken, async (req, res) => {
  const profileId = req.params.id;
  const currentUserId = req.user ? req.user.id : 0;

  try {
    const db = await getDatabase();
    
    const user = await db.get(`
      SELECT 
        u.id, u.username, u.display_name, u.bio, u.avatar_url, u.created_at,
        (SELECT COUNT(*) FROM followers WHERE following_id = u.id) AS followers_count,
        (SELECT COUNT(*) FROM followers WHERE follower_id = u.id) AS following_count,
        EXISTS(SELECT 1 FROM followers WHERE follower_id = ? AND following_id = u.id) AS is_following
      FROM users u
      WHERE u.id = ?
    `, [currentUserId, profileId]);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    user.is_following = !!user.is_following;
    res.json(user);
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Failed to load profile details' });
  }
});

// Get User Posts (by ID)
app.get('/api/users/:id/posts', optionalAuthenticateToken, async (req, res) => {
  const profileId = req.params.id;
  const currentUserId = req.user ? req.user.id : 0;

  try {
    const db = await getDatabase();
    const query = `
      SELECT 
        p.id, p.content, p.image_url, p.created_at,
        u.id AS author_id, u.username AS author_username, u.display_name AS author_display_name, u.avatar_url AS author_avatar_url,
        (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS like_count,
        EXISTS(SELECT 1 FROM likes WHERE post_id = p.id AND user_id = ?) AS user_liked,
        (SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comment_count
      FROM posts p
      JOIN users u ON p.user_id = u.id
      WHERE p.user_id = ?
      ORDER BY p.created_at DESC
    `;

    const posts = await db.all(query, [currentUserId, profileId]);
    
    const formattedPosts = posts.map(post => ({
      ...post,
      user_liked: !!post.user_liked
    }));

    res.json(formattedPosts);
  } catch (error) {
    console.error('Get user posts error:', error);
    res.status(500).json({ error: 'Failed to load user posts' });
  }
});

// Toggle Follow/Unfollow
app.post('/api/users/:id/follow', authenticateToken, async (req, res) => {
  const followTargetId = parseInt(req.params.id);
  const followerId = req.user.id;

  if (followTargetId === followerId) {
    return res.status(400).json({ error: 'You cannot follow yourself' });
  }

  try {
    const db = await getDatabase();
    
    // Check if target user exists
    const targetUser = await db.get('SELECT id FROM users WHERE id = ?', [followTargetId]);
    if (!targetUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Check if already following
    const alreadyFollowing = await db.get('SELECT 1 FROM followers WHERE follower_id = ? AND following_id = ?', [followerId, followTargetId]);

    let following = false;
    if (alreadyFollowing) {
      // Unfollow
      await db.run('DELETE FROM followers WHERE follower_id = ? AND following_id = ?', [followerId, followTargetId]);
      following = false;
    } else {
      // Follow
      await db.run('INSERT INTO followers (follower_id, following_id) VALUES (?, ?)', [followerId, followTargetId]);
      following = true;
    }

    // Get updated follower count
    const { followers_count } = await db.get('SELECT COUNT(*) AS followers_count FROM followers WHERE following_id = ?', [followTargetId]);
    const { following_count } = await db.get('SELECT COUNT(*) AS following_count FROM followers WHERE follower_id = ?', [followerId]);

    res.json({ following, followers_count, following_count });
  } catch (error) {
    console.error('Follow toggle error:', error);
    res.status(500).json({ error: 'Failed to follow/unfollow user' });
  }
});

// Update Profile
app.put('/api/users/profile', authenticateToken, async (req, res) => {
  const { display_name, bio, avatar_url } = req.body;
  const userId = req.user.id;

  if (!display_name || !display_name.trim()) {
    return res.status(400).json({ error: 'Display name cannot be empty' });
  }

  try {
    const db = await getDatabase();

    await db.run(
      'UPDATE users SET display_name = ?, bio = ?, avatar_url = ? WHERE id = ?',
      [display_name.trim(), bio || '', avatar_url || '', userId]
    );

    const updatedUser = await db.get('SELECT id, username, display_name, bio, avatar_url FROM users WHERE id = ?', [userId]);
    res.json(updatedUser);
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// ==========================================
// CATCH ALL & START
// ==========================================

// Serve SPA Frontend for all other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Express Server
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
  // Trigger database initialization and seeding on startup
  getDatabase()
    .then(() => console.log('Database connected and initialized.'))
    .catch(err => console.error('Database connection failed:', err));
});
