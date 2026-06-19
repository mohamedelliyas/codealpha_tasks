/* ==========================================================================
   STATE & CONSTANTS
   ========================================================================== */
const appState = {
  token: localStorage.getItem('token') || null,
  currentUser: JSON.parse(localStorage.getItem('user')) || null,
  activeView: 'feed', // 'feed' | 'explore' | 'profile'
  activeProfileId: null // Id of user profile currently viewed
};

// ==========================================================================
// DOM ELEMENT REFERENCES
// ==========================================================================
// Overlay & Loaders
const loadingOverlay = document.getElementById('loading-overlay');
const toastContainer = document.getElementById('toast-container');
const appWrapper = document.getElementById('app-wrapper');
const authOverlay = document.getElementById('auth-overlay');

// Auth Forms
const formLogin = document.getElementById('form-login');
const formRegister = document.getElementById('form-register');
const tabLoginBtn = document.getElementById('tab-login-btn');
const tabRegisterBtn = document.getElementById('tab-register-btn');

// Navigation
const navFeed = document.getElementById('nav-feed');
const navExplore = document.getElementById('nav-explore');
const navProfileBtn = document.getElementById('nav-profile-btn');
const btnLogout = document.getElementById('btn-logout');

// Headers
const viewTitle = document.getElementById('view-title');
const themeToggle = document.getElementById('theme-toggle');
const themeIcon = document.getElementById('theme-icon');

// Views
const viewFeed = document.getElementById('view-feed');
const viewExplore = document.getElementById('view-explore');
const viewProfile = document.getElementById('view-profile');

// Feed Elements
const feedPosts = document.getElementById('feed-posts');
const formCreatePost = document.getElementById('form-create-post');
const postContentInput = document.getElementById('post-content-input');
const btnToggleImageInput = document.getElementById('btn-toggle-image-input');
const imageInputContainer = document.getElementById('image-input-container');
const postImageUrl = document.getElementById('post-image-url');

// Search Elements
const searchUsersInput = document.getElementById('search-users-input');
const searchResultsList = document.getElementById('search-results-list');
const searchPlaceholderMsg = document.getElementById('search-placeholder-msg');

// Profile Elements
const profileAvatar = document.getElementById('profile-avatar');
const profileName = document.getElementById('profile-name');
const profileUsername = document.getElementById('profile-username');
const profileBio = document.getElementById('profile-bio');
const profileFollowersCount = document.getElementById('profile-followers-count');
const profileFollowingCount = document.getElementById('profile-following-count');
const profilePostsList = document.getElementById('profile-posts-list');
const profileActionButtons = document.getElementById('profile-action-buttons');
const statPostsCount = document.getElementById('stat-posts-count').querySelector('.stat-num');

// Sidebar Right Elements
const currentUserAvatars = document.querySelectorAll('.current-user-avatar');
const myDisplayName = document.getElementById('my-display-name');
const myUsername = document.getElementById('my-username');
const followSuggestions = document.getElementById('follow-suggestions');
const btnEditProfileMini = document.getElementById('btn-edit-profile-mini');
const devUserSelect = document.getElementById('dev-user-select');

// Modals
const modalEditProfile = document.getElementById('modal-edit-profile');
const formEditProfile = document.getElementById('form-edit-profile');
const editDisplayName = document.getElementById('edit-display-name');
const editBio = document.getElementById('edit-bio');
const editAvatarUrl = document.getElementById('edit-avatar-url');
const btnCancelEdit = document.getElementById('btn-cancel-edit');
const btnCloseEditModal = document.getElementById('btn-close-edit-modal');

const btnComposePost = document.getElementById('btn-compose-post');
const modalComposePost = document.getElementById('modal-compose-post');
const formModalCreatePost = document.getElementById('form-modal-create-post');
const modalPostContentInput = document.getElementById('modal-post-content-input');
const modalPostImageUrl = document.getElementById('modal-post-image-url');
const btnCancelCompose = document.getElementById('btn-cancel-compose');
const btnCloseComposeModal = document.getElementById('btn-close-compose-modal');

// ==========================================================================
// UTILITY FUNCTIONS
// ==========================================================================

// Global loading toggle
function showLoading(show) {
  if (show) {
    loadingOverlay.classList.remove('hidden');
  } else {
    loadingOverlay.classList.add('hidden');
  }
}

// Toast notification trigger
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let iconName = 'info';
  if (type === 'success') iconName = 'check_circle';
  if (type === 'error') iconName = 'warning';
  
  toast.innerHTML = `
    <span class="material-symbols-rounded">${iconName}</span>
    <span>${message}</span>
  `;
  
  toastContainer.appendChild(toast);
  
  // Slide out and destroy after 3s
  setTimeout(() => {
    toast.style.animation = 'fadeIn var(--transition-fast) reverse forwards';
    setTimeout(() => {
      toast.remove();
    }, 200);
  }, 3000);
}

// Format ISO date string into friendly relative format
function formatRelativeTime(dateString) {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now - date;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (isNaN(date.getTime())) return 'Some time ago';
  if (diffSec < 60) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

// API request wrapper
async function apiRequest(endpoint, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(appState.token ? { 'Authorization': `Bearer ${appState.token}` } : {})
  };
  
  const config = {
    ...options,
    headers: {
      ...headers,
      ...options.headers
    }
  };

  try {
    const response = await fetch(endpoint, config);
    const data = await response.json();

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        // Force logout if token invalid
        logout();
        showToast('Session expired. Please sign in again.', 'error');
      }
      throw new Error(data.error || 'Something went wrong');
    }

    return data;
  } catch (error) {
    console.error(`API Error on ${endpoint}:`, error);
    throw error;
  }
}

// Check URL validity helper
function isValidImageUrl(url) {
  if (!url) return false;
  return (url.match(/\.(jpeg|jpg|gif|png|webp|svg)$/) != null) || url.startsWith('https://images.unsplash.com/') || url.startsWith('https://api.dicebear.com/');
}

// ==========================================
// SESSION MANAGEMENT (AUTH)
// ==========================================

function handleAuthSuccess(token, user) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
  
  appState.token = token;
  appState.currentUser = user;
  
  setupAuthUI();
  loadActiveView();
  showToast(`Welcome back, ${user.display_name}!`, 'success');
}

function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  
  appState.token = null;
  appState.currentUser = null;
  appState.activeProfileId = null;
  
  appWrapper.classList.add('hidden');
  authOverlay.classList.remove('hidden');
  
  // Clear forms
  formLogin.reset();
  formRegister.reset();
}

function setupAuthUI() {
  if (!appState.currentUser) return;
  
  // Hide auth screen, show main app
  authOverlay.classList.add('hidden');
  appWrapper.classList.remove('hidden');

  // Update current user references across UI
  currentUserAvatars.forEach(img => {
    img.src = appState.currentUser.avatar_url;
  });
  myDisplayName.textContent = appState.currentUser.display_name;
  myUsername.textContent = `@${appState.currentUser.username}`;
  
  // Pre-fill edit modal inputs
  editDisplayName.value = appState.currentUser.display_name;
  editBio.value = appState.currentUser.bio || '';
  editAvatarUrl.value = appState.currentUser.avatar_url || '';

  // Get follow suggestions
  loadSuggestions();
}

async function verifyAuthSession() {
  if (!appState.token) {
    logout();
    showLoading(false);
    return;
  }

  try {
    const verifiedUser = await apiRequest('/api/auth/me');
    appState.currentUser = verifiedUser;
    localStorage.setItem('user', JSON.stringify(verifiedUser));
    setupAuthUI();
    loadActiveView();
  } catch (err) {
    // Handled in apiRequest wrapper (automatic logout)
  } finally {
    showLoading(false);
  }
}

// ==========================================
// THEME SWITCHER
// ==========================================
function initTheme() {
  const savedTheme = localStorage.getItem('theme') || 'dark';
  if (savedTheme === 'light') {
    document.body.classList.remove('dark-theme');
    themeIcon.textContent = 'dark_mode';
  } else {
    document.body.classList.add('dark-theme');
    themeIcon.textContent = 'light_mode';
  }
}

themeToggle.addEventListener('click', () => {
  const isDark = document.body.classList.toggle('dark-theme');
  localStorage.setItem('theme', isDark ? 'dark' : 'light');
  themeIcon.textContent = isDark ? 'light_mode' : 'dark_mode';
  showToast(`${isDark ? 'Dark' : 'Light'} theme enabled`, 'info');
});

// ==========================================
// ROUTING / NAVIGATION VIEWS
// ==========================================
function switchView(viewName, profileId = null) {
  // Update state
  appState.activeView = viewName;
  appState.activeProfileId = profileId;

  // Toggle active styling in navigation menu
  document.querySelectorAll('.nav-item').forEach(btn => {
    if (btn.getAttribute('data-view') === viewName) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  // Toggle visible view container
  document.querySelectorAll('.app-view').forEach(view => {
    if (view.id === `view-${viewName}`) {
      view.classList.remove('hidden');
    } else {
      view.classList.add('hidden');
    }
  });

  // Change view header title
  if (viewName === 'feed') {
    viewTitle.textContent = 'Home Feed';
  } else if (viewName === 'explore') {
    viewTitle.textContent = 'Explore Users';
    searchUsersInput.focus();
  } else if (viewName === 'profile') {
    viewTitle.textContent = 'User Profile';
  }

  // Load the view data
  loadActiveView();
}

function loadActiveView() {
  if (appState.activeView === 'feed') {
    loadFeed();
  } else if (appState.activeView === 'explore') {
    // Reset/load search view
    performSearch(searchUsersInput.value.trim());
  } else if (appState.activeView === 'profile') {
    const profileId = appState.activeProfileId || appState.currentUser.id;
    loadProfile(profileId);
  }
}

// ==========================================
// FEED VIEW ACTIONS
// ==========================================
async function loadFeed() {
  try {
    const posts = await apiRequest('/api/posts');
    renderPostsList(posts, feedPosts);
  } catch (err) {
    showToast('Failed to load home feed', 'error');
  }
}

// Render dynamic post list inside a target container
function renderPostsList(posts, container) {
  if (posts.length === 0) {
    container.innerHTML = `
      <div class="placeholder-msg">
        <span class="material-symbols-rounded">chat_bubble_outline</span>
        <p>No posts available yet. Be the first to share your thoughts!</p>
      </div>
    `;
    return;
  }

  container.innerHTML = posts.map(post => {
    const isOwner = appState.currentUser && post.author_id === appState.currentUser.id;
    const hasImage = post.image_url ? true : false;
    
    return `
      <article class="post-card" data-post-id="${post.id}">
        <!-- Post Header -->
        <header class="post-header">
          <img class="user-avatar post-avatar" src="${post.author_avatar_url}" alt="${post.author_display_name}" data-user-id="${post.author_id}">
          <div class="post-author-info">
            <span class="post-author-name" data-user-id="${post.author_id}">${post.author_display_name}</span>
            <div class="post-author-meta">
              <span>@${post.author_username}</span>
              <span class="post-dot">•</span>
              <span>${formatRelativeTime(post.created_at)}</span>
            </div>
          </div>
          ${isOwner ? `
            <button class="post-delete-btn" title="Delete Post">
              <span class="material-symbols-rounded">delete</span>
            </button>
          ` : ''}
        </header>

        <!-- Post Content Body -->
        <div class="post-body">
          <p>${escapeHTML(post.content)}</p>
        </div>

        <!-- Optional Attached Image -->
        ${hasImage ? `
          <img class="post-image" src="${post.image_url}" alt="Post attachment image" onerror="this.style.display='none'">
        ` : ''}

        <!-- Post Action Buttons -->
        <div class="post-actions">
          <button class="post-action-btn btn-like ${post.user_liked ? 'liked' : ''}">
            <span class="material-symbols-rounded">favorite</span>
            <span class="like-count-label">${post.like_count}</span>
          </button>
          
          <button class="post-action-btn btn-comment" data-comment-expanded="false">
            <span class="material-symbols-rounded">chat_bubble</span>
            <span class="comment-count-label">${post.comment_count}</span>
          </button>
        </div>

        <!-- Comments Drawer (Hidden by default) -->
        <div class="comments-drawer hidden">
          <div class="comments-list">
            <!-- Dynamically populated comments -->
          </div>
          <form class="comment-form">
            <img class="user-avatar" src="${appState.currentUser ? appState.currentUser.avatar_url : ''}" alt="Your avatar">
            <div class="comment-input-wrapper">
              <input type="text" placeholder="Write a comment..." required maxlength="300">
              <button type="submit" class="comment-submit-btn">
                <span class="material-symbols-rounded">send</span>
              </button>
            </div>
          </form>
        </div>
      </article>
    `;
  }).join('');
}

// Create new post form logic
formCreatePost.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const content = postContentInput.value.trim();
  const imageUrl = postImageUrl.value.trim();
  
  if (!content) return;
  
  showLoading(true);
  try {
    const newPost = await apiRequest('/api/posts', {
      method: 'POST',
      body: JSON.stringify({
        content,
        image_url: imageUrl || null
      })
    });
    
    showToast('Post created successfully!', 'success');
    formCreatePost.reset();
    imageInputContainer.classList.add('hidden');
    loadFeed();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    showLoading(false);
  }
});

btnToggleImageInput.addEventListener('click', () => {
  imageInputContainer.classList.toggle('hidden');
  if (!imageInputContainer.classList.contains('hidden')) {
    postImageUrl.focus();
  }
});

// ==========================================
// COMMENTS SECTION LOGIC (Event Delegation)
// ==========================================

async function toggleComments(postCard) {
  const postId = postCard.getAttribute('data-post-id');
  const commentsDrawer = postCard.querySelector('.comments-drawer');
  const commentBtn = postCard.querySelector('.btn-comment');
  const isExpanded = commentBtn.getAttribute('data-comment-expanded') === 'true';

  if (isExpanded) {
    commentsDrawer.classList.add('hidden');
    commentBtn.setAttribute('data-comment-expanded', 'false');
    commentBtn.classList.remove('active');
  } else {
    // Load and render comments
    commentsDrawer.classList.remove('hidden');
    commentBtn.setAttribute('data-comment-expanded', 'true');
    commentBtn.classList.add('active');
    
    loadPostComments(postId, postCard.querySelector('.comments-list'));
  }
}

async function loadPostComments(postId, listContainer) {
  listContainer.innerHTML = '<div style="text-align: center; padding: 10px; font-size: 0.8rem; color: var(--color-text-muted);">Loading comments...</div>';
  
  try {
    const comments = await apiRequest(`/api/posts/${postId}/comments`);
    
    if (comments.length === 0) {
      listContainer.innerHTML = '<div class="no-comments-msg" style="text-align: center; padding: 14px; font-size: 0.85rem; color: var(--color-text-muted);">No comments yet. Start the conversation!</div>';
      return;
    }
    
    listContainer.innerHTML = comments.map(c => `
      <div class="comment-item">
        <img class="user-avatar comment-avatar" src="${c.avatar_url}" alt="${c.display_name}" data-user-id="${c.user_id}">
        <div class="comment-content">
          <div class="comment-user-info">
            <span class="comment-user-name" data-user-id="${c.user_id}">${c.display_name}</span>
            <span class="comment-time">${formatRelativeTime(c.created_at)}</span>
          </div>
          <p class="comment-text">${escapeHTML(c.content)}</p>
        </div>
      </div>
    `).join('');
    
    // Auto-scroll to bottom of comment drawer
    listContainer.scrollTop = listContainer.scrollHeight;
  } catch (err) {
    listContainer.innerHTML = '<div style="text-align: center; padding: 10px; color: #ef4444; font-size: 0.8rem;">Failed to load comments</div>';
  }
}

async function handleCommentSubmit(postCard, form) {
  const postId = postCard.getAttribute('data-post-id');
  const input = form.querySelector('input');
  const content = input.value.trim();

  if (!content) return;

  try {
    const newComment = await apiRequest(`/api/posts/${postId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content })
    });
    
    input.value = '';
    
    // Clear "no comments" message if present
    const listContainer = postCard.querySelector('.comments-list');
    const noComments = listContainer.querySelector('.no-comments-msg');
    if (noComments) noComments.remove();
    
    // Append the new comment
    const commentHtml = `
      <div class="comment-item" style="animation: fadeIn var(--transition-fast) ease-out;">
        <img class="user-avatar comment-avatar" src="${newComment.avatar_url}" alt="${newComment.display_name}" data-user-id="${newComment.user_id}">
        <div class="comment-content">
          <div class="comment-user-info">
            <span class="comment-user-name" data-user-id="${newComment.user_id}">${newComment.display_name}</span>
            <span class="comment-time">${formatRelativeTime(newComment.created_at)}</span>
          </div>
          <p class="comment-text">${escapeHTML(newComment.content)}</p>
        </div>
      </div>
    `;
    listContainer.insertAdjacentHTML('beforeend', commentHtml);
    listContainer.scrollTop = listContainer.scrollHeight;
    
    // Update comment count UI badge
    const badge = postCard.querySelector('.comment-count-label');
    badge.textContent = parseInt(badge.textContent) + 1;
    
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ==========================================
// LIKE INTERACTION
// ==========================================
async function handleLikeToggle(postCard, likeBtn) {
  const postId = postCard.getAttribute('data-post-id');
  
  try {
    const data = await apiRequest(`/api/posts/${postId}/like`, { method: 'POST' });
    
    // Toggle active state
    if (data.liked) {
      likeBtn.classList.add('liked');
    } else {
      likeBtn.classList.remove('liked');
    }
    
    // Update count label
    postCard.querySelector('.like-count-label').textContent = data.like_count;
  } catch (err) {
    showToast('Failed to update like status', 'error');
  }
}

// ==========================================
// DELETE POST INTERACTION
// ==========================================
async function handleDeletePost(postCard) {
  const postId = postCard.getAttribute('data-post-id');
  
  if (!confirm('Are you sure you want to delete this post?')) return;
  
  showLoading(true);
  try {
    await apiRequest(`/api/posts/${postId}`, { method: 'DELETE' });
    showToast('Post deleted successfully', 'success');
    
    // Add slide-out visual and delete node
    postCard.style.transform = 'scale(0.9)';
    postCard.style.opacity = '0';
    postCard.style.transition = 'all 0.3s ease-out';
    setTimeout(() => {
      postCard.remove();
      // Reload active profile stats if delete occurs on profile screen
      if (appState.activeView === 'profile') {
        loadProfile(appState.activeProfileId);
      }
    }, 300);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    showLoading(false);
  }
}

// ==========================================
// USER SEARCH & EXPLORE VIEW
// ==========================================
let searchDebounceTimeout = null;

searchUsersInput.addEventListener('input', (e) => {
  clearTimeout(searchDebounceTimeout);
  
  const query = e.target.value.trim();
  searchDebounceTimeout = setTimeout(() => {
    performSearch(query);
  }, 300); // Debounce 300ms
});

async function performSearch(query) {
  if (!query) {
    searchResultsList.innerHTML = '';
    searchPlaceholderMsg.classList.remove('hidden');
    return;
  }

  searchPlaceholderMsg.classList.add('hidden');
  searchResultsList.innerHTML = '<div style="grid-column: 1/-1; text-align: center; padding: 20px;">Searching creators...</div>';

  try {
    const users = await apiRequest(`/api/users/search?q=${encodeURIComponent(query)}`);
    
    if (users.length === 0) {
      searchResultsList.innerHTML = `
        <div style="grid-column: 1/-1;" class="placeholder-msg">
          <span class="material-symbols-rounded">search_off</span>
          <p>No creators match your query "${escapeHTML(query)}"</p>
        </div>
      `;
      return;
    }

    searchResultsList.innerHTML = users.map(user => `
      <div class="user-card-large" data-user-id="${user.id}">
        <img class="user-avatar" src="${user.avatar_url}" alt="${user.display_name}" data-user-id="${user.id}">
        <h4 data-user-id="${user.id}">${user.display_name}</h4>
        <span class="username-handle">@${user.username}</span>
        <p class="user-bio-snippet">${escapeHTML(user.bio) || 'No bio written yet.'}</p>
        <button class="btn-follow ${user.is_following ? 'following' : ''}" data-user-id="${user.id}">
          ${user.is_following ? 'Following' : 'Follow'}
        </button>
      </div>
    `).join('');
  } catch (err) {
    searchResultsList.innerHTML = '<div style="grid-column: 1/-1; text-align: center; color: #ef4444;">Search failed to execute</div>';
  }
}

// ==========================================
// PROFILE VIEW ACTIONS
// ==========================================
async function loadProfile(userId) {
  try {
    const user = await apiRequest(`/api/users/${userId}`);
    
    // Update header profile card fields
    profileAvatar.src = user.avatar_url;
    profileName.textContent = user.display_name;
    profileUsername.textContent = `@${user.username}`;
    profileBio.textContent = user.bio || 'No bio written yet.';
    profileFollowersCount.textContent = user.followers_count;
    profileFollowingCount.textContent = user.following_count;
    
    // Action Buttons Area
    const isMe = appState.currentUser && user.id === appState.currentUser.id;
    if (isMe) {
      profileActionButtons.innerHTML = `
        <button class="btn btn-secondary" id="btn-edit-profile-main">
          <span class="material-symbols-rounded">edit</span>
          <span>Edit Profile</span>
        </button>
      `;
      // Hook edit modal trigger
      document.getElementById('btn-edit-profile-main').addEventListener('click', openEditProfileModal);
    } else {
      profileActionButtons.innerHTML = `
        <button class="btn ${user.is_following ? 'btn-secondary following' : 'btn-primary'} btn-profile-follow" data-user-id="${user.id}">
          <span class="material-symbols-rounded">${user.is_following ? 'person_remove' : 'person_add'}</span>
          <span>${user.is_following ? 'Following' : 'Follow'}</span>
        </button>
      `;
    }

    // Load user's specific posts
    const userPosts = await apiRequest(`/api/users/${userId}/posts`);
    statPostsCount.textContent = userPosts.length;
    renderPostsList(userPosts, profilePostsList);
    
  } catch (err) {
    showToast('Failed to load profile details', 'error');
  }
}

// Edit profile form submit logic
formEditProfile.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const displayName = editDisplayName.value.trim();
  const bio = editBio.value.trim();
  const avatarUrl = editAvatarUrl.value.trim();

  if (!displayName) return;

  showLoading(true);
  try {
    const updatedUser = await apiRequest('/api/users/profile', {
      method: 'PUT',
      body: JSON.stringify({
        display_name: displayName,
        bio,
        avatar_url: avatarUrl
      })
    });

    handleAuthSuccess(appState.token, updatedUser); // Refresh storage with updated properties
    closeEditProfileModal();
    
    // Reload active view to render fresh avatar & details
    loadActiveView();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    showLoading(false);
  }
});

// Follow / Unfollow user logic
async function handleFollowUser(userId, followButton) {
  try {
    const data = await apiRequest(`/api/users/${userId}/follow`, { method: 'POST' });
    
    // Adjust button elements
    if (data.following) {
      followButton.classList.add('following');
      if (followButton.classList.contains('btn-follow')) {
        followButton.textContent = 'Following';
      } else {
        followButton.classList.replace('btn-primary', 'btn-secondary');
        followButton.querySelector('span:not(.material-symbols-rounded)').textContent = 'Following';
        followButton.querySelector('.material-symbols-rounded').textContent = 'person_remove';
      }
    } else {
      followButton.classList.remove('following');
      if (followButton.classList.contains('btn-follow')) {
        followButton.textContent = 'Follow';
      } else {
        followButton.classList.replace('btn-secondary', 'btn-primary');
        followButton.querySelector('span:not(.material-symbols-rounded)').textContent = 'Follow';
        followButton.querySelector('.material-symbols-rounded').textContent = 'person_add';
      }
    }

    // Refresh active profile stats count if currently looking at it
    if (appState.activeView === 'profile' && appState.activeProfileId === userId) {
      profileFollowersCount.textContent = data.followers_count;
    }
    
    // Update local profile stats if clicking follow/unfollow updates my following count
    if (appState.activeView === 'profile' && appState.activeProfileId === appState.currentUser.id) {
      profileFollowingCount.textContent = data.following_count;
    }

    loadSuggestions(); // Suggestions update dynamically
  } catch (err) {
    showToast('Failed to complete follow request', 'error');
  }
}

// ==========================================
// SUGGESTIONS LOGIC (Right Sidebar)
// ==========================================
async function loadSuggestions() {
  if (!appState.currentUser) return;

  try {
    const suggestions = await apiRequest('/api/users/suggestions');
    
    if (suggestions.length === 0) {
      followSuggestions.innerHTML = '<div style="font-size: 0.8rem; color: var(--color-text-muted); text-align: center;">You follow everyone!</div>';
      return;
    }

    followSuggestions.innerHTML = suggestions.map(user => `
      <div class="suggestion-item">
        <img class="user-avatar" src="${user.avatar_url}" alt="${user.display_name}" data-user-id="${user.id}">
        <div class="suggestion-info" data-user-id="${user.id}">
          <span class="suggestion-name">${user.display_name}</span>
          <span class="suggestion-handle">@${user.username}</span>
        </div>
        <button class="btn-follow" data-user-id="${user.id}">Follow</button>
      </div>
    `).join('');
  } catch (err) {
    followSuggestions.innerHTML = '<div style="font-size: 0.8rem; color: #ef4444; text-align: center;">Error loading suggestions</div>';
  }
}

// ==========================================
// DIALOG MODALS OPEN/CLOSE
// ==========================================
function openEditProfileModal() {
  modalEditProfile.classList.remove('hidden');
}

function closeEditProfileModal() {
  modalEditProfile.classList.add('hidden');
}

function openComposeModal() {
  modalComposePost.classList.remove('hidden');
  modalPostContentInput.focus();
}

function closeComposeModal() {
  modalComposePost.classList.add('hidden');
  formModalCreatePost.reset();
}

// Modals Trigger Binding
btnEditProfileMini.addEventListener('click', openEditProfileModal);
btnCancelEdit.addEventListener('click', closeEditProfileModal);
btnCloseEditModal.addEventListener('click', closeEditProfileModal);

btnComposePost.addEventListener('click', openComposeModal);
btnCancelCompose.addEventListener('click', closeComposeModal);
btnCloseComposeModal.addEventListener('click', closeComposeModal);

// Compose Post form within Modal
formModalCreatePost.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const content = modalPostContentInput.value.trim();
  const imageUrl = modalPostImageUrl.value.trim();
  
  if (!content) return;
  
  showLoading(true);
  try {
    await apiRequest('/api/posts', {
      method: 'POST',
      body: JSON.stringify({
        content,
        image_url: imageUrl || null
      })
    });
    
    showToast('Post created successfully!', 'success');
    closeComposeModal();
    loadFeed();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    showLoading(false);
  }
});

// Close modals when clicking overlays
window.addEventListener('click', (e) => {
  if (e.target === modalEditProfile) closeEditProfileModal();
  if (e.target === modalComposePost) closeComposeModal();
});

// ==========================================
// DYNAMIC EVENT DELEGATION
// ==========================================

// Global delegate listener on the whole body to capture actions of dynamically injected elements
document.body.addEventListener('click', (e) => {
  // 1. Profile Clicks (Avatar, display name, handle click)
  const profileClickTarget = e.target.closest('[data-user-id]:not(.btn-follow):not(.btn-profile-follow)');
  if (profileClickTarget && !profileClickTarget.classList.contains('comment-avatar')) {
    const userId = parseInt(profileClickTarget.getAttribute('data-user-id'));
    if (userId) {
      switchView('profile', userId);
    }
    return;
  }

  // 2. Follow Button Toggles
  const followBtn = e.target.closest('.btn-follow, .btn-profile-follow');
  if (followBtn) {
    const userId = parseInt(followBtn.getAttribute('data-user-id'));
    if (userId) {
      handleFollowUser(userId, followBtn);
    }
    return;
  }

  // 3. Post Likes Toggles
  const likeBtn = e.target.closest('.btn-like');
  if (likeBtn) {
    const postCard = likeBtn.closest('.post-card');
    if (postCard) {
      handleLikeToggle(postCard, likeBtn);
    }
    return;
  }

  // 4. Post Comments Expansion Drawer
  const commentBtn = e.target.closest('.btn-comment');
  if (commentBtn) {
    const postCard = commentBtn.closest('.post-card');
    if (postCard) {
      toggleComments(postCard);
    }
    return;
  }

  // 5. Post Deletion Trigger
  const deleteBtn = e.target.closest('.post-delete-btn');
  if (deleteBtn) {
    const postCard = deleteBtn.closest('.post-card');
    if (postCard) {
      handleDeletePost(postCard);
    }
    return;
  }
});

// Delegate submit events for comment forms
document.body.addEventListener('submit', (e) => {
  const commentForm = e.target.closest('.comment-form');
  if (commentForm) {
    e.preventDefault();
    const postCard = commentForm.closest('.post-card');
    if (postCard) {
      handleCommentSubmit(postCard, commentForm);
    }
  }
});

// ==========================================
// INTERVIEWER DEV ACCOUNT SWITCHER
// ==========================================
if (devUserSelect) {
  devUserSelect.addEventListener('change', async (e) => {
    const username = e.target.value;
    if (!username) return;
    
    showLoading(true);
    try {
      const response = await fetch('/api/auth/dev-switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username })
      });
      const data = await response.json();
      
      if (response.ok) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        appState.token = data.token;
        appState.currentUser = data.user;
        
        showToast(`Swapped to @${data.user.username}'s session!`, 'success');
        setupAuthUI();
        
        // Reset navigation to feed
        switchView('feed');
      } else {
        showToast(data.error || 'Failed to switch accounts', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Network error while switching account', 'error');
    } finally {
      showLoading(false);
      devUserSelect.value = ''; // Reset dropdown selection
    }
  });
}

// ==========================================
// AUTHENTICATION SCREEN FORMS HANDLERS
// ==========================================

// Swap Form views
tabLoginBtn.addEventListener('click', () => {
  tabLoginBtn.classList.add('active');
  tabRegisterBtn.classList.remove('active');
  formLogin.classList.remove('hidden');
  formRegister.classList.add('hidden');
});

tabRegisterBtn.addEventListener('click', () => {
  tabRegisterBtn.classList.add('active');
  tabLoginBtn.classList.remove('active');
  formRegister.classList.remove('hidden');
  formLogin.classList.add('hidden');
});

// Submit Log In Form
formLogin.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;

  if (!username || !password) return;

  showLoading(true);
  try {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
    
    handleAuthSuccess(data.token, data.user);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    showLoading(false);
  }
});

// Submit Registration Form
formRegister.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const username = document.getElementById('reg-username').value.trim();
  const displayName = document.getElementById('reg-display-name').value.trim();
  const password = document.getElementById('reg-password').value;
  const bio = document.getElementById('reg-bio').value.trim();
  const avatarUrl = document.getElementById('reg-avatar').value.trim();

  if (!username || !displayName || !password) return;

  showLoading(true);
  try {
    const data = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        username,
        display_name: displayName,
        password,
        bio,
        avatar_url: avatarUrl || null
      })
    });
    
    handleAuthSuccess(data.token, data.user);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    showLoading(false);
  }
});

// Log out button trigger
btnLogout.addEventListener('click', () => {
  logout();
  showToast('Logged out successfully', 'info');
});

// HTML escaping helper for rendering
function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}

// View switcher trigger buttons (sidebar nav links)
document.querySelectorAll('.nav-menu .nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    const view = btn.getAttribute('data-view');
    if (view && view !== 'profile') {
      switchView(view);
    } else if (view === 'profile') {
      switchView('profile', appState.currentUser ? appState.currentUser.id : null);
    }
  });
});

// ==========================================
// CORE INITIALIZER
// ==========================================
window.addEventListener('DOMContentLoaded', () => {
  initTheme();
  verifyAuthSession();
});
