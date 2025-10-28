// Simple client-side auth and small feed using localStorage for demo purposes
// Keys used in localStorage:
//  - mm_users : array of user objects {username,email,password}
//  - mm_currentUser : current logged-in user object
//  - mm_posts : array of post objects {username, text, time}

function _getUsers(){
  return JSON.parse(localStorage.getItem('mm_users') || '[]');
}
function _saveUsers(u){
  localStorage.setItem('mm_users', JSON.stringify(u));
}
function _getPosts(){
  return JSON.parse(localStorage.getItem('mm_posts') || '[]');
}
function _savePosts(p){
  localStorage.setItem('mm_posts', JSON.stringify(p));
}

function registerSubmit(evt){
  evt.preventDefault();
  const form = evt.target;
  const username = form.username.value.trim();
  const email = form.email.value.trim();
  const password = form.password.value;
  if(!username || !email || !password){ alert('请完整填写所有字段'); return; }
  const users = _getUsers();
  if(users.find(u=>u.username===username)){ alert('用户名已存在'); return; }
  if(users.find(u=>u.email===email)){ alert('邮箱已被注册'); return; }
  users.push({username,email,password});
  _saveUsers(users);
  alert('注册成功，请登录');
  window.location.href = 'login.html';
}

function loginSubmit(evt){
  evt.preventDefault();
  const form = evt.target;
  const who = form.who.value.trim();
  const password = form.password.value;
  if(!who || !password){ alert('请输入用户名或邮箱与密码'); return; }
  const users = _getUsers();
  const user = users.find(u=> (u.username===who || u.email===who) && u.password===password );
  if(!user){ alert('用户名/邮箱或密码错误'); return; }
  localStorage.setItem('mm_currentUser', JSON.stringify(user));
  // redirect to profile (include ?user= so profile page can be opened directly)
  window.location.href = 'profile.html?user=' + encodeURIComponent(user.username);
}

function logout(){
  localStorage.removeItem('mm_currentUser');
  window.location.href = 'index.html';
}

function getCurrentUser(){
  return JSON.parse(localStorage.getItem('mm_currentUser') || 'null');
}

function requireAuth(){
  const u = getCurrentUser();
  if(!u){ window.location.href = 'login.html'; return null; }
  return u;
}

// Profile page helpers
function renderProfile(){
  // renderProfile can be called with an optional username to view someone else's profile
  const target = arguments.length>0 ? arguments[0] : null;
  let user = null;
  if(target){
    // find user by username
    const users = _getUsers();
    user = users.find(u=>u.username === target);
    if(!user){
      // user not found -> show basic message and return
      const elName = document.getElementById('profile-name'); if(elName) elName.textContent = target + '（用户未注册或不存在）';
      // clear composer & feed
      const composeForm = document.getElementById('compose-form'); if(composeForm) composeForm.style.display = 'none';
      renderFeed(target);
      return;
    }
  } else {
    user = requireAuth();
    if(!user) return;
  }

  const elName = document.getElementById('profile-name');
  if(elName) elName.textContent = user.username;

  const displayEl = document.getElementById('profile-display-name'); if(displayEl) displayEl.textContent = user.displayName || user.username;
  const bioEl = document.getElementById('profile-bio-display'); if(bioEl) bioEl.textContent = user.bio || '（未填写个人简介）';
  const avatarImg = document.getElementById('profile-avatar'); if(avatarImg) avatarImg.src = user.avatar || avatarImg.src;

  const isOwn = !target || (getCurrentUser() && getCurrentUser().username === user.username);

  const composeForm = document.getElementById('compose-form');
  if(composeForm){
    // show composer only when viewing own profile
    composeForm.style.display = isOwn ? 'block' : 'none';
    if(isOwn){
      // ensure submit handler set once
      if(!composeForm.__wired){
        composeForm.addEventListener('submit', function(e){
          e.preventDefault();
          const t = document.getElementById('compose-text');
          const text = t.value.trim();
          if(!text){ return; }
          const posts = _getPosts();
          posts.unshift({username:user.username, text, time: new Date().toISOString()});
          _savePosts(posts);
          t.value = '';
          renderFeed(user.username);
        });
        composeForm.__wired = true;
      }
    }
  }

  // render feed only for this user when on profile
  renderFeed(user.username);
}

function renderFeed(filterAuthor){
  const posts = _getPosts();
  const feed = document.getElementById('feed');
  if(!feed) return;
  feed.innerHTML = '';
  const users = _getUsers();
  const list = filterAuthor ? posts.filter(p=>p.username===filterAuthor) : posts;
  list.forEach(p=>{
    const item = document.createElement('div');
    item.className = 'post';
    const time = new Date(p.time).toLocaleString();
    // try to use the author's avatar if available
    const author = users.find(u=>u.username===p.username);
    const avatarSrc = (author && author.avatar) ? author.avatar : 'imgs/kurosawa.jpg';
    item.innerHTML = `
      <div class="post-left"><img src="${avatarSrc}" alt="avatar" class="avatar"></div>
      <div class="post-body">
        <div class="post-meta"><strong><a href="profile.html?user=${encodeURIComponent(p.username)}">${escapeHtml(p.username)}</a></strong> · <span class="time">${time}</span></div>
        <div class="post-text">${escapeHtml(p.text)}</div>
      </div>
      <div style="clear:both"></div>
    `;
    feed.appendChild(item);
  });
}

// Profile editing: save profile fields (displayName, bio, avatar (dataURL))
function saveProfileChanges(changes){
  const cur = getCurrentUser();
  if(!cur) return;
  const users = _getUsers();
  const idx = users.findIndex(u=>u.username===cur.username);
  if(idx===-1) return;
  // apply changes onto user record
  const user = Object.assign({}, users[idx], changes);
  users[idx] = user;
  _saveUsers(users);
  // update currentUser stored session
  localStorage.setItem('mm_currentUser', JSON.stringify(user));
  // re-render header/profile UI if present
  renderHeader();
  const nameEl = document.getElementById('profile-name'); if(nameEl) nameEl.textContent = user.username;
  const avatarEl = document.getElementById('profile-avatar'); if(avatarEl && user.avatar) avatarEl.src = user.avatar;
  const displayEl = document.getElementById('profile-display-name'); if(displayEl) displayEl.textContent = user.displayName || user.username;
  const bioEl = document.getElementById('profile-bio-display'); if(bioEl) bioEl.textContent = user.bio || '（未填写个人简介）';
}

// Helper to wire profile edit form behavior on profile page
function wireProfileEditor(){
  const editBtn = document.getElementById('edit-profile-btn');
  const form = document.getElementById('profile-edit-form');
  if(!form) return;
  // populate current values
  const cur = getCurrentUser();
  if(cur){
    const display = document.getElementById('profile-display');
    const bio = document.getElementById('profile-bio');
    const avatarImg = document.getElementById('profile-avatar');
    if(display) display.value = cur.displayName || cur.username || '';
    if(bio) bio.value = cur.bio || '';
    if(avatarImg && cur.avatar) avatarImg.src = cur.avatar;
  }

  form.addEventListener('submit', function(e){
    e.preventDefault();
    const display = document.getElementById('profile-display').value.trim();
    const bio = document.getElementById('profile-bio').value.trim();
    const fileInput = document.getElementById('profile-avatar-file');
    if(fileInput && fileInput.files && fileInput.files[0]){
      const f = fileInput.files[0];
      const reader = new FileReader();
      reader.onload = function(ev){
        const dataUrl = ev.target.result;
        saveProfileChanges({ displayName: display, bio: bio, avatar: dataUrl });
        alert('资料已保存');
      };
      reader.readAsDataURL(f);
    } else {
      saveProfileChanges({ displayName: display, bio: bio });
      alert('资料已保存');
    }
  });

  if(editBtn) editBtn.addEventListener('click', function(){
    const box = document.getElementById('profile-edit-box');
    if(box) box.style.display = box.style.display==='none' ? 'block' : 'none';
  });
}

// (wireProfileEditor will be exported later as part of siteAuth)

function escapeHtml(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

// Small helper to populate sample posts if none exist
function ensureSamplePosts(){
  const posts = _getPosts();
  if(posts.length===0){
    const sample = [
      {username:'林朝夕', text:'二见钟情 While You Were Sleeping (1995) — 推荐理由：节奏轻快，表演出色。', time: new Date().toISOString()},
      {username:'影评人A', text:'IT 狂人 第二季 The IT Crowd Season 2 — 喜欢这种荒诞喜剧。', time: new Date(Date.now()-3600*1000).toISOString()}
    ];
    _savePosts(sample);
  }
}

// Expose for inline use
window.siteAuth = {
  registerSubmit, loginSubmit, logout, getCurrentUser, requireAuth, renderProfile, ensureSamplePosts, wireProfileEditor
};

// Render header user area: show login/register when not logged, else avatar + name + logout
function renderHeader(){
  const container = document.getElementById('header-user');
  if(!container) return;
  const user = getCurrentUser();
  if(user){
    const avatarSrc = user.avatar ? user.avatar : 'imgs/kurosawa.jpg';
    const display = user.displayName ? user.displayName : user.username;
    // link to own profile with ?user=... so that profile page can show that user's public view
    container.innerHTML = `<div class="header-logged"><a href="profile.html?user=${encodeURIComponent(user.username)}"><img src="${avatarSrc}" alt="avatar" class="header-avatar"></a> <a href="profile.html?user=${encodeURIComponent(user.username)}" class="header-username">${escapeHtml(display)}</a> <a href="#" id="header-logout">登出</a></div>`;
    const out = document.getElementById('header-logout');
    if(out) out.addEventListener('click', function(e){ e.preventDefault(); logout(); });
  } else {
    container.innerHTML = `<a href="login.html" class="menu-item">登录</a> <a href="register.html" class="menu-item btn">注册</a>`;
  }
}

window.siteAuth.renderHeader = renderHeader;
