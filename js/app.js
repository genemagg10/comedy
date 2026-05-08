let currentSort = 'rating';
let searchQuery = '';
let selectedRating = 0;

// ── Helpers ──────────────────────────────────────────────────────────────────

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function escapeAttr(str) {
  return String(str).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr + 'T12:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function getInitials(name) {
  return name.split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?';
}

function nameToColor(name) {
  const palettes = [
    ['#8b1a0e', '#3a0a06'],
    ['#6b2d8b', '#2d0f3a'],
    ['#1a4a6b', '#0a1f2d'],
    ['#8b5e1a', '#3a270a'],
    ['#1a6b4a', '#0a2d1f'],
    ['#6b1a3a', '#2d0a18'],
  ];
  let h = 0;
  for (const c of name) h = Math.imul(h, 31) + c.charCodeAt(0) | 0;
  const [a, b] = palettes[Math.abs(h) % palettes.length];
  return `linear-gradient(150deg, ${a}, ${b})`;
}

function renderStarsHtml(rating, size = 'md') {
  const full = Math.floor(rating);
  const half = rating % 1 >= 0.5;
  const empty = 5 - full - (half ? 1 : 0);
  const cls = `stars stars--${size}`;
  return `<span class="${cls}">${'★'.repeat(full)}${half ? '<span class="star-half">★</span>' : ''}${'★'.repeat(empty).split('').map(() => '<span class="star-empty">★</span>').join('')}</span>`;
}

// ── Render grid ───────────────────────────────────────────────────────────────

function sortComedians(comedians) {
  const copy = [...comedians];
  switch (currentSort) {
    case 'rating':  return copy.sort((a, b) => b.avgRating - a.avgRating);
    case 'name':    return copy.sort((a, b) => a.name.localeCompare(b.name));
    case 'shows':   return copy.sort((a, b) => b.shows.length - a.shows.length);
    case 'recent':  return copy.sort((a, b) => b.lastSeen.localeCompare(a.lastSeen));
    default:        return copy;
  }
}

function renderGrid() {
  const grid = document.getElementById('comedianGrid');
  const empty = document.getElementById('emptyState');
  const emptySub = document.getElementById('emptySub');

  let comedians = data.getComedians();
  if (searchQuery) {
    comedians = comedians.filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase()));
  }
  comedians = sortComedians(comedians);

  if (comedians.length === 0) {
    grid.style.display = 'none';
    empty.style.display = 'flex';
    emptySub.textContent = data.isAdmin()
      ? "Start logging the comedy shows you've been to"
      : "No shows have been logged yet";
    return;
  }

  grid.style.display = 'grid';
  empty.style.display = 'none';

  grid.innerHTML = comedians.map(renderCard).join('');

  grid.querySelectorAll('.comedian-card').forEach(card => {
    card.addEventListener('click', () => openComedianModal(card.dataset.comedian));
  });
}

function renderCard(comedian) {
  const venueText = comedian.venues.slice(0, 2).join(', ') + (comedian.venues.length > 2 ? ' +more' : '');
  const showWord = comedian.shows.length === 1 ? 'show' : 'shows';

  const imgHtml = comedian.headshot
    ? `<img src="${escapeAttr(comedian.headshot)}" alt="${escapeAttr(comedian.name)}" class="card-photo" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">`
    : '';
  const avatarStyle = comedian.headshot ? 'display:none' : '';
  const avatarHtml = `<div class="card-avatar" style="${avatarStyle};background:${nameToColor(comedian.name)}">${getInitials(comedian.name)}</div>`;

  return `
    <div class="comedian-card" data-comedian="${escapeAttr(comedian.name)}">
      <div class="card-media">
        ${imgHtml}
        ${avatarHtml}
        <div class="card-vignette"></div>
        <div class="card-badge">${comedian.avgRating.toFixed(1)} ★</div>
      </div>
      <div class="card-body">
        <h3 class="card-name">${escapeHtml(comedian.name)}</h3>
        ${renderStarsHtml(comedian.avgRating, 'sm')}
        <div class="card-meta">
          <span>${comedian.shows.length} ${showWord}</span>
          <span class="sep">·</span>
          <span class="card-venue">${escapeHtml(venueText)}</span>
        </div>
      </div>
    </div>`;
}

// ── Stats ─────────────────────────────────────────────────────────────────────

function updateStats() {
  const s = data.getStats();
  animateCount('totalShows', s.totalShows);
  animateCount('totalComedians', s.totalComedians);
  animateCount('totalVenues', s.totalVenues);
}

function animateCount(id, target) {
  const el = document.getElementById(id);
  const current = parseInt(el.textContent) || 0;
  if (current === target) return;
  const steps = Math.min(Math.abs(target - current), 20);
  if (steps === 0) { el.textContent = target; return; }
  const increment = (target - current) / steps;
  let val = current;
  let count = 0;
  const iv = setInterval(() => {
    count++;
    val += increment;
    el.textContent = Math.round(count < steps ? val : target);
    if (count >= steps) clearInterval(iv);
  }, 30);
}

// ── Add / Edit Show Modal ─────────────────────────────────────────────────────

function openAddShowModal(prefillName = '') {
  const modal = document.getElementById('addShowModal');
  document.getElementById('addShowForm').reset();
  document.getElementById('editingShowId').value = '';
  document.getElementById('addShowTitle').textContent = 'Add a Show';
  document.getElementById('addShowSubmit').textContent = 'Save Show';
  resetStars();
  document.getElementById('showDate').value = new Date().toISOString().split('T')[0];
  if (prefillName) {
    document.getElementById('comedianName').value = prefillName;
    const existing = data.getComedians().find(c => c.name.toLowerCase() === prefillName.toLowerCase());
    if (existing && existing.headshot) document.getElementById('headshotUrl').value = existing.headshot;
  }
  modal.classList.add('active');
  setTimeout(() => document.getElementById('comedianName').focus(), 100);
}

function openEditShowModal(id) {
  const show = data.getShow(id);
  if (!show) return;
  const modal = document.getElementById('addShowModal');
  document.getElementById('addShowForm').reset();
  document.getElementById('editingShowId').value = id;
  document.getElementById('addShowTitle').textContent = 'Edit Show';
  document.getElementById('addShowSubmit').textContent = 'Save Changes';

  document.getElementById('comedianName').value = show.comedian || '';
  document.getElementById('venueName').value = show.venue || '';
  document.getElementById('showDate').value = show.date || '';
  document.getElementById('headshotUrl').value = show.headshot || '';
  document.getElementById('showNotes').value = show.notes || '';

  selectedRating = show.rating || 0;
  document.getElementById('ratingValue').value = selectedRating;
  document.querySelectorAll('#starPicker .star').forEach(s => {
    s.classList.toggle('selected', +s.dataset.value <= selectedRating);
    s.classList.remove('hover');
  });

  modal.classList.add('active');
  setTimeout(() => document.getElementById('comedianName').focus(), 100);
}

function closeAddShowModal() {
  document.getElementById('addShowModal').classList.remove('active');
}

function resetStars() {
  selectedRating = 0;
  document.getElementById('ratingValue').value = 0;
  document.querySelectorAll('#starPicker .star').forEach(s => s.classList.remove('selected', 'hover'));
}

function handleAddShow(e) {
  e.preventDefault();
  if (!data.isAdmin()) return;

  const rating = parseInt(document.getElementById('ratingValue').value);
  if (!rating) {
    showFormError('Please select a star rating.');
    return;
  }

  const payload = {
    comedian: document.getElementById('comedianName').value.trim(),
    venue:    document.getElementById('venueName').value.trim(),
    date:     document.getElementById('showDate').value,
    rating,
    headshot: document.getElementById('headshotUrl').value.trim(),
    notes:    document.getElementById('showNotes').value.trim(),
  };

  const editingId = document.getElementById('editingShowId').value;
  if (editingId) {
    data.updateShow(editingId, payload);
  } else {
    data.addShow(payload);
  }

  closeAddShowModal();
  renderGrid();
  updateStats();
  refreshAdminUi();
}

function showFormError(msg) {
  let err = document.getElementById('formError');
  if (!err) {
    err = document.createElement('p');
    err.id = 'formError';
    err.className = 'form-error';
    document.getElementById('addShowForm').prepend(err);
  }
  err.textContent = msg;
  err.style.display = 'block';
  setTimeout(() => { err.style.display = 'none'; }, 3000);
}

// ── Comedian Detail Modal ─────────────────────────────────────────────────────

function openComedianModal(name) {
  const comedian = data.getComedians().find(c => c.name === name);
  if (!comedian) return;

  const imgHtml = comedian.headshot
    ? `<img src="${escapeAttr(comedian.headshot)}" alt="${escapeAttr(comedian.name)}" class="detail-photo" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">`
    : '';
  const avatarStyle = comedian.headshot ? 'style="display:none"' : '';
  const avatarHtml = `<div class="detail-avatar" ${avatarStyle} style="${comedian.headshot ? 'display:none;' : ''}background:${nameToColor(comedian.name)}">${getInitials(comedian.name)}</div>`;

  const isAdmin = data.isAdmin();
  const adminColHeader = isAdmin ? '<th></th>' : '';

  const rowsHtml = comedian.shows.map(show => {
    const adminCell = isAdmin
      ? `<td class="row-actions">
           <button class="row-action-btn edit-show-btn" data-id="${show.id}" title="Edit show" aria-label="Edit show">✎</button>
           <button class="row-action-btn delete-show-btn" data-id="${show.id}" title="Delete show" aria-label="Delete show">✕</button>
         </td>`
      : '';
    return `
    <tr>
      <td data-label="Date">${formatDate(show.date)}</td>
      <td data-label="Venue">${escapeHtml(show.venue)}</td>
      <td data-label="Rating">${renderStarsHtml(show.rating, 'sm')}</td>
      <td data-label="Notes" class="notes-cell">${escapeHtml(show.notes || '—')}</td>
      ${adminCell}
    </tr>`;
  }).join('');

  const addAnotherBtn = isAdmin
    ? `<button class="btn-secondary add-another-btn" data-comedian="${escapeAttr(comedian.name)}">+ Add Another Show</button>`
    : '';

  document.getElementById('comedianModalContent').innerHTML = `
    <div class="detail-hero">
      ${imgHtml}
      ${avatarHtml}
      <div class="detail-hero-overlay"></div>
      <div class="detail-hero-info">
        <h2 class="detail-name">${escapeHtml(comedian.name)}</h2>
        <div class="detail-rating-row">
          ${renderStarsHtml(comedian.avgRating)}
          <span class="detail-avg">${comedian.avgRating.toFixed(1)}</span>
        </div>
        <div class="detail-sub">
          ${comedian.shows.length} ${comedian.shows.length === 1 ? 'show' : 'shows'} &nbsp;·&nbsp; ${comedian.venues.join(', ')}
        </div>
      </div>
    </div>
    <div class="detail-actions">${addAnotherBtn}</div>
    <div class="shows-table-wrap">
      <table class="shows-table">
        <thead><tr><th>Date</th><th>Venue</th><th>Rating</th><th>Notes</th>${adminColHeader}</tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>`;

  if (isAdmin) {
    document.querySelectorAll('.delete-show-btn').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        if (!confirm('Delete this show entry?')) return;
        data.deleteShow(btn.dataset.id);
        const remaining = data.getComedians().find(c => c.name === name);
        if (remaining) openComedianModal(name);
        else closeComedianModal();
        renderGrid();
        updateStats();
        refreshAdminUi();
      });
    });

    document.querySelectorAll('.edit-show-btn').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        closeComedianModal();
        openEditShowModal(btn.dataset.id);
      });
    });

    document.querySelectorAll('.add-another-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        closeComedianModal();
        openAddShowModal(btn.dataset.comedian);
      });
    });
  }

  document.getElementById('comedianModal').classList.add('active');
}

function closeComedianModal() {
  document.getElementById('comedianModal').classList.remove('active');
}

// ── Autocomplete ──────────────────────────────────────────────────────────────

function initAutocomplete() {
  const input = document.getElementById('comedianName');
  const dropdown = document.getElementById('autocompleteDropdown');

  input.addEventListener('input', () => {
    const val = input.value.trim().toLowerCase();
    if (!val) { dropdown.hidden = true; return; }
    const names = data.getComedianNames().filter(n => n.toLowerCase().includes(val));
    if (!names.length) { dropdown.hidden = true; return; }
    dropdown.innerHTML = names.map(n => `<div class="ac-item" tabindex="-1">${escapeHtml(n)}</div>`).join('');
    dropdown.hidden = false;
    dropdown.querySelectorAll('.ac-item').forEach(item => {
      item.addEventListener('mousedown', e => {
        e.preventDefault();
        input.value = item.textContent;
        dropdown.hidden = true;
        const existing = data.getComedians().find(c => c.name.toLowerCase() === item.textContent.toLowerCase());
        if (existing && existing.headshot) document.getElementById('headshotUrl').value = existing.headshot;
      });
    });
  });

  input.addEventListener('blur', () => setTimeout(() => { dropdown.hidden = true; }, 150));
}

// ── Star picker ───────────────────────────────────────────────────────────────

function initStarPicker() {
  const stars = document.querySelectorAll('#starPicker .star');

  stars.forEach(star => {
    star.addEventListener('mouseover', () => {
      const v = +star.dataset.value;
      stars.forEach(s => s.classList.toggle('hover', +s.dataset.value <= v));
    });
    star.addEventListener('mouseout', () => {
      stars.forEach(s => {
        s.classList.remove('hover');
        s.classList.toggle('selected', +s.dataset.value <= selectedRating);
      });
    });
    star.addEventListener('click', () => {
      selectedRating = +star.dataset.value;
      document.getElementById('ratingValue').value = selectedRating;
      stars.forEach(s => s.classList.toggle('selected', +s.dataset.value <= selectedRating));
    });
  });
}

// ── Admin UI ──────────────────────────────────────────────────────────────────

function refreshAdminUi() {
  const isAdmin = data.isAdmin();
  document.body.classList.toggle('is-admin', isAdmin);

  const banner = document.getElementById('adminBanner');
  banner.hidden = !isAdmin;

  const lockBtn = document.getElementById('adminToggle');
  lockBtn.textContent = isAdmin ? '🔓' : '🔒';
  lockBtn.title = isAdmin ? 'Admin mode — click to manage' : 'Admin login';

  if (isAdmin) {
    const status = document.getElementById('adminChangeStatus');
    if (data.hasUnpublishedChanges()) {
      status.textContent = 'unpublished changes — export to publish';
      status.classList.add('has-changes');
    } else {
      status.textContent = 'in sync with entries.json';
      status.classList.remove('has-changes');
    }
  }
}

function openAdminModal() {
  document.getElementById('adminError').style.display = 'none';
  document.getElementById('adminPassword').value = '';
  document.getElementById('adminModal').classList.add('active');
  setTimeout(() => document.getElementById('adminPassword').focus(), 100);
}

function closeAdminModal() {
  document.getElementById('adminModal').classList.remove('active');
}

function handleAdminLogin(e) {
  e.preventDefault();
  const pwd = document.getElementById('adminPassword').value;
  if (data.login(pwd)) {
    closeAdminModal();
    refreshAdminUi();
    renderGrid();
    updateStats();
  } else {
    const err = document.getElementById('adminError');
    err.style.display = 'block';
  }
}

function handleLogout() {
  data.logout();
  refreshAdminUi();
  renderGrid();
  updateStats();
}

function handleExportEntries() {
  const json = data.exportJson();
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'entries.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ── Marquee ───────────────────────────────────────────────────────────────────
// Ensure track width is at least 2× viewport so the -50% loop has no gap on
// wide screens. Speed stays roughly constant by scaling animation duration
// with the duplicated track width.

function initMarquee() {
  const track = document.getElementById('marqueeTrack');
  if (!track) return;
  const baseHtml = track.innerHTML;
  const PIXELS_PER_SECOND = 60;

  const fill = () => {
    // Always add pairs so the two halves of the track match for the -50% loop.
    track.innerHTML = baseHtml.repeat(2);
    let copies = 2;
    while (track.scrollWidth < window.innerWidth * 2.2 && copies < 24) {
      track.innerHTML += baseHtml.repeat(2);
      copies += 2;
    }
    const halfWidth = track.scrollWidth / 2;
    const duration = Math.max(12, halfWidth / PIXELS_PER_SECOND);
    track.style.animationDuration = duration + 's';
  };

  fill();

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(fill, 200);
  });
}

// ── Event listeners ───────────────────────────────────────────────────────────

function setupListeners() {
  // Sort nav
  document.querySelectorAll('.nav-btn[data-sort]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn[data-sort]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentSort = btn.dataset.sort;
      renderGrid();
    });
  });

  // Open add show
  document.getElementById('openAddShow').addEventListener('click', () => openAddShowModal());
  document.getElementById('openAddShowEmpty').addEventListener('click', () => openAddShowModal());

  // Close modals
  document.getElementById('closeAddShow').addEventListener('click', closeAddShowModal);
  document.getElementById('closeComedianModal').addEventListener('click', closeComedianModal);
  document.getElementById('closeAdminModal').addEventListener('click', closeAdminModal);

  // Overlay click to close
  document.getElementById('addShowModal').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeAddShowModal();
  });
  document.getElementById('comedianModal').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeComedianModal();
  });
  document.getElementById('adminModal').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeAdminModal();
  });

  // Escape key
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeAddShowModal();
      closeComedianModal();
      closeAdminModal();
    }
  });

  // Form submit
  document.getElementById('addShowForm').addEventListener('submit', handleAddShow);

  // Search
  document.getElementById('searchInput').addEventListener('input', e => {
    searchQuery = e.target.value;
    renderGrid();
  });

  // Admin
  document.getElementById('adminToggle').addEventListener('click', () => {
    if (data.isAdmin()) {
      // already logged in — open admin actions menu (just confirm logout for now)
      if (confirm('You are in admin mode.\n\nClick OK to log out, Cancel to stay.')) {
        handleLogout();
      }
    } else {
      openAdminModal();
    }
  });
  document.getElementById('adminLoginForm').addEventListener('submit', handleAdminLogin);
  document.getElementById('logoutBtn').addEventListener('click', handleLogout);
  document.getElementById('exportEntriesBtn').addEventListener('click', handleExportEntries);
}

// ── Init ──────────────────────────────────────────────────────────────────────

async function init() {
  setupListeners();
  initStarPicker();
  initAutocomplete();
  initMarquee();
  await data.loadInitial();
  refreshAdminUi();
  renderGrid();
  updateStats();
}

document.addEventListener('DOMContentLoaded', init);
