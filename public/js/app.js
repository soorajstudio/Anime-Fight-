const state = {
  videos: [],
  polls: [],
  activeVideoId: null,
  durations: {},
  likedVideos: new Set(JSON.parse(localStorage.getItem('ac_liked_videos') || '[]')),
  votedPolls: new Set(JSON.parse(localStorage.getItem('ac_voted_polls') || '[]')),
  likedComments: new Set(JSON.parse(localStorage.getItem('ac_liked_comments') || '[]')),
  userHasInteracted: false,
  searchQuery: '',
  hideControlsTimer: null
};

// DOM Elements
const navArena = document.getElementById('navArena');
const navVote = document.getElementById('navVote');
const arenaView = document.getElementById('arenaView');
const voteView = document.getElementById('voteView');
const brandHome = document.getElementById('brandHome');
const voteCtaBtn = document.getElementById('voteCtaBtn');
const sidebarVoteBtn = document.getElementById('sidebarVoteBtn');
const searchInput = document.getElementById('searchInput');

const videoCountBadge = document.getElementById('videoCountBadge');
const pollCountBadge = document.getElementById('pollCountBadge');
const sidebarCount = document.getElementById('sidebarCount');

// Player Elements
const playerWrapper = document.getElementById('playerWrapper');
const mainVideo = document.getElementById('mainVideo');
const unmuteBanner = document.getElementById('unmuteBanner');
const centerOverlay = document.getElementById('centerOverlay');
const centerIcon = document.getElementById('centerIcon');
const playPauseBtn = document.getElementById('playPauseBtn');
const playIcon = document.getElementById('playIcon');
const pauseIcon = document.getElementById('pauseIcon');
const nextVideoBtn = document.getElementById('nextVideoBtn');
const muteBtn = document.getElementById('muteBtn');
const volHighIcon = document.getElementById('volHighIcon');
const volLowIcon = document.getElementById('volLowIcon');
const volMuteIcon = document.getElementById('volMuteIcon');
const volumeSlider = document.getElementById('volumeSlider');
const currentTimeEl = document.getElementById('currentTimeEl');
const durationEl = document.getElementById('durationEl');
const progressContainer = document.getElementById('progressContainer');
const progressBuffer = document.getElementById('progressBuffer');
const progressFill = document.getElementById('progressFill');
const progressHoverTime = document.getElementById('progressHoverTime');
const autoplayNextToggle = document.getElementById('autoplayNextToggle');
const fullscreenBtn = document.getElementById('fullscreenBtn');

// Details & Comments Elements
const activeTagBadge = document.getElementById('activeTagBadge');
const activeCreator = document.getElementById('activeCreator');
const activeTitle = document.getElementById('activeTitle');
const fighterAChip = document.getElementById('fighterAChip');
const fighterBChip = document.getElementById('fighterBChip');
const activeDescription = document.getElementById('activeDescription');
const likeBtn = document.getElementById('likeBtn');
const likeCount = document.getElementById('likeCount');

const commentCount = document.getElementById('commentCount');
const commentForm = document.getElementById('commentForm');
const commentAuthor = document.getElementById('commentAuthor');
const commentText = document.getElementById('commentText');
const cancelCommentBtn = document.getElementById('cancelCommentBtn');
const userAvatarInitial = document.getElementById('userAvatarInitial');
const commentList = document.getElementById('commentList');
const playlistList = document.getElementById('playlistList');

// Vote Elements
const pollsGrid = document.getElementById('pollsGrid');
const suggestPollForm = document.getElementById('suggestPollForm');

// Helpers
function formatTime(seconds) {
  if (!isFinite(seconds) || seconds < 0) return '0:00';
  const totalSec = Math.floor(seconds);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const paddedSecs = secs < 10 ? `0${secs}` : `${secs}`;
  if (hrs > 0) {
    const paddedMins = mins < 10 ? `0${mins}` : `${mins}`;
    return `${hrs}:${paddedMins}:${paddedSecs}`;
  }
  return `${mins}:${paddedSecs}`;
}

function formatNumber(n) {
  return Number(n || 0).toLocaleString();
}

function formatRelativeTime(iso) {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function getInitials(name) {
  const clean = (name || 'AF').trim();
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// View Switching
function switchView(viewName) {
  const isVote = viewName === 'vote';
  arenaView.classList.toggle('active', !isVote);
  voteView.classList.toggle('active', isVote);
  navArena.classList.toggle('active', !isVote);
  navVote.classList.toggle('active', isVote);
  window.location.hash = isVote ? '#vote' : '#arena';
  if (isVote && !mainVideo.paused) {
    mainVideo.pause();
  }
}

navArena.addEventListener('click', () => switchView('arena'));
navVote.addEventListener('click', () => switchView('vote'));
brandHome.addEventListener('click', (e) => {
  e.preventDefault();
  switchView('arena');
});
voteCtaBtn.addEventListener('click', () => switchView('vote'));
sidebarVoteBtn.addEventListener('click', () => switchView('vote'));

// Load Initial Data
async function init() {
  const savedAuthor = localStorage.getItem('ac_author') || '';
  if (savedAuthor) {
    commentAuthor.value = savedAuthor;
    userAvatarInitial.textContent = getInitials(savedAuthor);
  }

  const [videosRes, pollsRes] = await Promise.all([
    fetch('/api/videos').then((r) => r.json()),
    fetch('/api/polls').then((r) => r.json())
  ]);

  state.videos = videosRes.videos || [];
  state.polls = pollsRes.polls || [];

  videoCountBadge.textContent = state.videos.length;
  sidebarCount.textContent = `${state.videos.length} AI Battles`;
  pollCountBadge.textContent = state.polls.length;

  renderPlaylist();
  renderPolls();

  if (state.videos.length > 0) {
    selectVideo(state.videos[0].id, true);
  }

  if (window.location.hash === '#vote') {
    switchView('vote');
  }
}

// Video Selection & Player Logic
function selectVideo(videoId, isInitial = false) {
  const video = state.videos.find((v) => v.id === videoId);
  if (!video) return;

  state.activeVideoId = video.id;
  mainVideo.src = video.url;

  // Autoplay: muted on initial load to satisfy browser policy, unmuted once user interacted
  if (isInitial && !state.userHasInteracted) {
    mainVideo.muted = true;
    unmuteBanner.classList.add('visible');
  } else {
    mainVideo.muted = volumeSlider.value === '0';
    unmuteBanner.classList.toggle('visible', mainVideo.muted);
  }

  mainVideo.volume = parseFloat(volumeSlider.value) || 0.8;
  mainVideo.play().catch(() => {
    mainVideo.muted = true;
    unmuteBanner.classList.add('visible');
    mainVideo.play().catch(() => {});
  });

  // Update metadata
  activeTagBadge.textContent = video.tag;
  activeCreator.textContent = `Creator: ${video.creator}`;
  activeTitle.textContent = video.title;
  fighterAChip.textContent = `${video.fighterA} (${video.universeA})`;
  fighterBChip.textContent = `${video.fighterB} (${video.universeB})`;
  activeDescription.textContent = video.description;

  updateLikeUI(video);
  renderComments(video);
  renderPlaylist();
  updateVolumeIcons();
}

function updateLikeUI(video) {
  const isLiked = state.likedVideos.has(video.id);
  likeBtn.classList.toggle('liked', isLiked);
  likeCount.textContent = formatNumber(video.likes);
}

// Player Controls
function togglePlayPause() {
  state.userHasInteracted = true;
  if (mainVideo.paused) {
    mainVideo.play();
    flashCenter('▶');
  } else {
    mainVideo.pause();
    flashCenter('❚❚');
  }
}

function flashCenter(symbol) {
  centerIcon.textContent = symbol;
  centerOverlay.classList.add('flash');
  setTimeout(() => centerOverlay.classList.remove('flash'), 320);
}

function updatePlayPauseIcons() {
  const paused = mainVideo.paused;
  playIcon.style.display = paused ? 'block' : 'none';
  pauseIcon.style.display = paused ? 'none' : 'block';
}

function updateVolumeIcons() {
  const muted = mainVideo.muted || mainVideo.volume === 0;
  const low = !muted && mainVideo.volume < 0.5;
  volMuteIcon.style.display = muted ? 'block' : 'none';
  volLowIcon.style.display = low ? 'block' : 'none';
  volHighIcon.style.display = !muted && !low ? 'block' : 'none';
}

function unmuteAudio() {
  state.userHasInteracted = true;
  mainVideo.muted = false;
  if (mainVideo.volume === 0) {
    mainVideo.volume = 0.8;
    volumeSlider.value = 0.8;
  }
  unmuteBanner.classList.remove('visible');
  updateVolumeIcons();
}

unmuteBanner.addEventListener('click', unmuteAudio);
mainVideo.addEventListener('click', togglePlayPause);
playPauseBtn.addEventListener('click', togglePlayPause);

muteBtn.addEventListener('click', () => {
  state.userHasInteracted = true;
  if (mainVideo.muted || mainVideo.volume === 0) {
    unmuteAudio();
  } else {
    mainVideo.muted = true;
    unmuteBanner.classList.add('visible');
    updateVolumeIcons();
  }
});

volumeSlider.addEventListener('input', (e) => {
  state.userHasInteracted = true;
  const val = parseFloat(e.target.value);
  mainVideo.volume = val;
  mainVideo.muted = val === 0;
  unmuteBanner.classList.toggle('visible', mainVideo.muted);
  updateVolumeIcons();
});

mainVideo.addEventListener('play', updatePlayPauseIcons);
mainVideo.addEventListener('pause', updatePlayPauseIcons);

mainVideo.addEventListener('loadedmetadata', () => {
  durationEl.textContent = formatTime(mainVideo.duration);
  if (state.activeVideoId && isFinite(mainVideo.duration)) {
    state.durations[state.activeVideoId] = mainVideo.duration;
    const badge = document.querySelector(`[data-duration-for="${state.activeVideoId}"]`);
    if (badge) badge.textContent = formatTime(mainVideo.duration);
  }
});

mainVideo.addEventListener('timeupdate', () => {
  currentTimeEl.textContent = formatTime(mainVideo.currentTime);
  if (mainVideo.duration > 0) {
    const pct = (mainVideo.currentTime / mainVideo.duration) * 100;
    progressFill.style.width = `${pct}%`;
  }
});

mainVideo.addEventListener('progress', () => {
  if (mainVideo.duration > 0 && mainVideo.buffered.length > 0) {
    const end = mainVideo.buffered.end(mainVideo.buffered.length - 1);
    progressBuffer.style.width = `${(end / mainVideo.duration) * 100}%`;
  }
});

mainVideo.addEventListener('ended', () => {
  if (autoplayNextToggle.checked) {
    playNextVideo();
  }
});

function playNextVideo() {
  if (state.videos.length === 0) return;
  const idx = state.videos.findIndex((v) => v.id === state.activeVideoId);
  const nextIdx = (idx + 1) % state.videos.length;
  state.userHasInteracted = true;
  selectVideo(state.videos[nextIdx].id);
}

nextVideoBtn.addEventListener('click', playNextVideo);

// Seekbar Scrubbing & Hover Timestamp
let isScrubbing = false;

function seekFromEvent(e) {
  const rect = progressContainer.getBoundingClientRect();
  const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
  if (mainVideo.duration > 0) {
    mainVideo.currentTime = ratio * mainVideo.duration;
  }
}

progressContainer.addEventListener('mousedown', (e) => {
  isScrubbing = true;
  seekFromEvent(e);
});

window.addEventListener('mousemove', (e) => {
  if (isScrubbing) seekFromEvent(e);
});

window.addEventListener('mouseup', () => {
  isScrubbing = false;
});

progressContainer.addEventListener('mousemove', (e) => {
  const rect = progressContainer.getBoundingClientRect();
  const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
  if (mainVideo.duration > 0) {
    progressHoverTime.textContent = formatTime(ratio * mainVideo.duration);
    progressHoverTime.style.left = `${ratio * 100}%`;
  }
});

fullscreenBtn.addEventListener('click', () => {
  if (!document.fullscreenElement) {
    playerWrapper.requestFullscreen().catch(() => {});
  } else {
    document.exitFullscreen().catch(() => {});
  }
});

// Auto-hide controls on idle
playerWrapper.addEventListener('mousemove', () => {
  playerWrapper.classList.remove('hide-controls');
  clearTimeout(state.hideControlsTimer);
  state.hideControlsTimer = setTimeout(() => {
    if (!mainVideo.paused) {
      playerWrapper.classList.add('hide-controls');
    }
  }, 2400);
});

playerWrapper.addEventListener('mouseleave', () => {
  if (!mainVideo.paused) {
    playerWrapper.classList.add('hide-controls');
  }
});

// Keyboard Shortcuts
document.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (!arenaView.classList.contains('active')) return;

  if (e.code === 'Space') {
    e.preventDefault();
    togglePlayPause();
  } else if (e.key.toLowerCase() === 'm') {
    muteBtn.click();
  } else if (e.key.toLowerCase() === 'f') {
    fullscreenBtn.click();
  } else if (e.code === 'ArrowRight' && mainVideo.duration) {
    mainVideo.currentTime = Math.min(mainVideo.duration, mainVideo.currentTime + 5);
  } else if (e.code === 'ArrowLeft' && mainVideo.duration) {
    mainVideo.currentTime = Math.max(0, mainVideo.currentTime - 5);
  }
});

// Like Video
likeBtn.addEventListener('click', async () => {
  const video = state.videos.find((v) => v.id === state.activeVideoId);
  if (!video) return;

  const alreadyLiked = state.likedVideos.has(video.id);
  const delta = alreadyLiked ? -1 : 1;

  if (alreadyLiked) {
    state.likedVideos.delete(video.id);
  } else {
    state.likedVideos.add(video.id);
  }
  localStorage.setItem('ac_liked_videos', JSON.stringify([...state.likedVideos]));

  const res = await fetch(`/api/videos/${encodeURIComponent(video.id)}/like`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ delta })
  }).then((r) => r.json());

  video.likes = res.likes;
  updateLikeUI(video);
  renderPlaylist();
});

// Comments
commentAuthor.addEventListener('input', () => {
  const val = commentAuthor.value.trim();
  userAvatarInitial.textContent = getInitials(val || 'AF');
  localStorage.setItem('ac_author', val);
});

cancelCommentBtn.addEventListener('click', () => {
  commentText.value = '';
});

commentForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const video = state.videos.find((v) => v.id === state.activeVideoId);
  if (!video) return;

  const text = commentText.value.trim();
  if (!text) return;
  const author = commentAuthor.value.trim() || 'AnimeFan';
  localStorage.setItem('ac_author', author);

  const res = await fetch(`/api/videos/${encodeURIComponent(video.id)}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ author, text })
  }).then((r) => r.json());

  if (res.comments) {
    video.comments = res.comments;
    commentText.value = '';
    renderComments(video);
  }
});

function renderComments(video) {
  const list = video.comments || [];
  commentCount.textContent = formatNumber(list.length);

  if (list.length === 0) {
    commentList.innerHTML = `<p style="color: var(--text-muted); font-size: 13px;">No comments yet. Start the battle debate!</p>`;
    return;
  }

  commentList.innerHTML = list
    .map((c) => {
      const liked = state.likedComments.has(c.id);
      return `
        <div class="comment-item">
          <div class="comment-avatar">${escapeHtml(getInitials(c.author))}</div>
          <div class="comment-body">
            <div class="comment-meta">
              <span class="comment-author">${escapeHtml(c.author)}</span>
              <span class="comment-time">${formatRelativeTime(c.createdAt)}</span>
            </div>
            <div class="comment-text">${escapeHtml(c.text)}</div>
            <button class="comment-like-btn" data-comment-id="${escapeHtml(c.id)}" type="button">
              <span>${liked ? '♥' : '♡'}</span>
              <span>${formatNumber(c.likes)}</span>
            </button>
          </div>
        </div>
      `;
    })
    .join('');

  commentList.querySelectorAll('.comment-like-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const cId = btn.dataset.commentId;
      if (state.likedComments.has(cId)) return;
      state.likedComments.add(cId);
      localStorage.setItem('ac_liked_comments', JSON.stringify([...state.likedComments]));

      const res = await fetch(`/api/videos/${encodeURIComponent(video.id)}/comments/${encodeURIComponent(cId)}/like`, {
        method: 'POST'
      }).then((r) => r.json());

      if (res.comment) {
        const target = video.comments.find((x) => x.id === cId);
        if (target) target.likes = res.comment.likes;
        renderComments(video);
      }
    });
  });
}

// Playlist Rendering with YouTube-style Duration Badges
function renderPlaylist() {
  const q = state.searchQuery.toLowerCase();
  const filtered = state.videos.filter((v) => {
    if (!q) return true;
    return (
      v.title.toLowerCase().includes(q) ||
      v.fighterA.toLowerCase().includes(q) ||
      v.fighterB.toLowerCase().includes(q) ||
      v.universeA.toLowerCase().includes(q) ||
      v.universeB.toLowerCase().includes(q)
    );
  });

  if (filtered.length === 0) {
    playlistList.innerHTML = `<p style="color: var(--text-muted); font-size: 13px; padding: 8px;">No fights match "${escapeHtml(state.searchQuery)}".</p>`;
    return;
  }

  playlistList.innerHTML = filtered
    .map((v) => {
      const isActive = v.id === state.activeVideoId;
      const dur = state.durations[v.id] ? formatTime(state.durations[v.id]) : '--:--';
      return `
        <button class="playlist-card ${isActive ? 'active' : ''}" data-video-id="${escapeHtml(v.id)}" type="button">
          <div class="thumb-box">
            <video class="thumb-video" src="${escapeHtml(v.url)}#t=3" muted preload="metadata" playsinline data-thumb-video="${escapeHtml(v.id)}"></video>
            ${isActive ? '<span class="now-playing-pill">PLAYING</span>' : ''}
            <span class="thumb-duration" data-duration-for="${escapeHtml(v.id)}">${dur}</span>
          </div>
          <div class="card-info">
            <div class="card-title">${escapeHtml(v.title)}</div>
            <div class="card-vs">${escapeHtml(v.fighterA)} VS ${escapeHtml(v.fighterB)}</div>
            <div class="card-stats">${formatNumber(v.likes)} likes • ${escapeHtml(v.creator)}</div>
          </div>
        </button>
      `;
    })
    .join('');

  playlistList.querySelectorAll('.playlist-card').forEach((card) => {
    card.addEventListener('click', () => {
      state.userHasInteracted = true;
      selectVideo(card.dataset.videoId);
    });
  });

  // Extract real durations from metadata for YouTube-style duration badges
  playlistList.querySelectorAll('[data-thumb-video]').forEach((vidEl) => {
    const id = vidEl.dataset.thumbVideo;
    if (state.durations[id]) return;
    vidEl.addEventListener('loadedmetadata', () => {
      if (isFinite(vidEl.duration)) {
        state.durations[id] = vidEl.duration;
        const badge = playlistList.querySelector(`[data-duration-for="${id}"]`);
        if (badge) badge.textContent = formatTime(vidEl.duration);
      }
    });
  });
}

searchInput.addEventListener('input', (e) => {
  state.searchQuery = e.target.value.trim();
  renderPlaylist();
});

// Next Fight Vote Polls
function renderPolls() {
  const totalVotes = state.polls.reduce((sum, p) => sum + (p.votes || 0), 0);
  pollCountBadge.textContent = state.polls.length;

  const sorted = [...state.polls].sort((a, b) => b.votes - a.votes);

  pollsGrid.innerHTML = sorted
    .map((p) => {
      const pct = totalVotes > 0 ? Math.round((p.votes / totalVotes) * 100) : 0;
      const isVoted = state.votedPolls.has(p.id);
      return `
        <div class="poll-card ${isVoted ? 'voted' : ''}">
          <div class="poll-fighters">
            <div class="poll-fighter">
              <span class="poll-fighter-name">${escapeHtml(p.fighterA)}</span>
              <span class="poll-universe">${escapeHtml(p.universeA)}</span>
            </div>
            <div class="poll-vs">VS</div>
            <div class="poll-fighter right">
              <span class="poll-fighter-name">${escapeHtml(p.fighterB)}</span>
              <span class="poll-universe">${escapeHtml(p.universeB)}</span>
            </div>
          </div>

          <p class="poll-tagline">${escapeHtml(p.tagline)}</p>

          <div class="poll-meter-wrap">
            <div class="poll-meter-bar">
              <div class="poll-meter-fill" style="width: ${pct}%; background: ${escapeHtml(p.accent || '#00e5ff')};"></div>
            </div>
            <div class="poll-stats-row">
              <span>${formatNumber(p.votes)} votes</span>
              <span>${pct}% of total</span>
            </div>
          </div>

          <button class="vote-btn" data-poll-id="${escapeHtml(p.id)}" type="button">
            ${isVoted ? '✓ Voted (Click to Remove)' : 'Vote for This Fight'}
          </button>
        </div>
      `;
    })
    .join('');

  pollsGrid.querySelectorAll('.vote-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const pollId = btn.dataset.pollId;
      const alreadyVoted = state.votedPolls.has(pollId);
      const delta = alreadyVoted ? -1 : 1;

      if (alreadyVoted) {
        state.votedPolls.delete(pollId);
      } else {
        state.votedPolls.add(pollId);
      }
      localStorage.setItem('ac_voted_polls', JSON.stringify([...state.votedPolls]));

      const res = await fetch(`/api/polls/${encodeURIComponent(pollId)}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delta })
      }).then((r) => r.json());

      if (res.polls) {
        state.polls = res.polls;
        renderPolls();
      }
    });
  });
}

suggestPollForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const fighterA = document.getElementById('suggestFighterA').value.trim();
  const universeA = document.getElementById('suggestUniverseA').value.trim();
  const fighterB = document.getElementById('suggestFighterB').value.trim();
  const universeB = document.getElementById('suggestUniverseB').value.trim();
  const tagline = document.getElementById('suggestTagline').value.trim();

  if (!fighterA || !fighterB) return;

  const res = await fetch('/api/polls', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fighterA, universeA, fighterB, universeB, tagline })
  }).then((r) => r.json());

  if (res.poll && res.polls) {
    state.votedPolls.add(res.poll.id);
    localStorage.setItem('ac_voted_polls', JSON.stringify([...state.votedPolls]));
    state.polls = res.polls;
    suggestPollForm.reset();
    renderPolls();
  }
});

init();
