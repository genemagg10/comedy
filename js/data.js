// ─────────────────────────────────────────────────────────────────────────────
// COMEDY VAULT — DATA LAYER
//
// Public visitors see entries from `entries.json` (read-only).
// Admin (logged in with the password below) edits a working copy in
// localStorage, then clicks "Export entries.json" to download a fresh JSON
// to commit to the repo. That commit is what publishes changes to the world.
// ─────────────────────────────────────────────────────────────────────────────

// CHANGE THIS to your own admin password. It's plain text in the source —
// anyone reading the page source can see it, so don't reuse a real password.
const ADMIN_PASSWORD = 'comedy';

const DATA_KEY  = 'comedy_vault_shows';
const ADMIN_KEY = 'comedy_vault_admin';

let publicShows = [];   // shows loaded from entries.json (source of truth)
let publicLoaded = false;

const data = {
  // ── Initial load ──────────────────────────────────────────────────────────
  async loadInitial() {
    try {
      const res = await fetch('entries.json', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        publicShows = Array.isArray(json.shows) ? json.shows : [];
      }
    } catch {
      publicShows = [];
    }
    publicLoaded = true;

    // First-time admin: seed working copy from entries.json so they don't
    // start with a blank vault.
    if (this.isAdmin() && !localStorage.getItem(DATA_KEY)) {
      localStorage.setItem(DATA_KEY, JSON.stringify(publicShows));
    }
  },

  // ── Admin auth ────────────────────────────────────────────────────────────
  isAdmin() {
    return localStorage.getItem(ADMIN_KEY) === '1';
  },

  login(password) {
    if (password === ADMIN_PASSWORD) {
      localStorage.setItem(ADMIN_KEY, '1');
      // Seed working copy from entries.json on first login if empty.
      if (!localStorage.getItem(DATA_KEY)) {
        localStorage.setItem(DATA_KEY, JSON.stringify(publicShows));
      }
      return true;
    }
    return false;
  },

  logout() {
    localStorage.removeItem(ADMIN_KEY);
  },

  // ── Show CRUD ─────────────────────────────────────────────────────────────
  // Admin sees their working copy (localStorage). Public sees entries.json.
  getShows() {
    if (this.isAdmin()) {
      try {
        const stored = localStorage.getItem(DATA_KEY);
        if (stored) return JSON.parse(stored);
      } catch {}
      return publicShows.slice();
    }
    return publicShows.slice();
  },

  saveShows(shows) {
    localStorage.setItem(DATA_KEY, JSON.stringify(shows));
  },

  addShow(show) {
    const shows = this.getShows();
    show.id = Date.now().toString(36) + Math.random().toString(36).slice(2);
    shows.push(show);
    this.saveShows(shows);
    return show;
  },

  updateShow(id, updates) {
    const shows = this.getShows().map(s =>
      s.id === id ? { ...s, ...updates } : s
    );
    this.saveShows(shows);
  },

  getShow(id) {
    return this.getShows().find(s => s.id === id);
  },

  deleteShow(id) {
    this.saveShows(this.getShows().filter(s => s.id !== id));
  },

  updateComedianHeadshot(name, url) {
    const shows = this.getShows().map(s =>
      s.comedian.trim().toLowerCase() === name.trim().toLowerCase()
        ? { ...s, headshot: url }
        : s
    );
    this.saveShows(shows);
  },

  // ── Aggregations ──────────────────────────────────────────────────────────
  getComedians() {
    const shows = this.getShows();
    const map = {};

    for (const show of shows) {
      const key = show.comedian.trim().toLowerCase();
      if (!map[key]) {
        map[key] = { name: show.comedian.trim(), headshot: '', shows: [], venues: new Set() };
      }
      map[key].shows.push(show);
      map[key].venues.add(show.venue.trim());
      if (show.headshot) map[key].headshot = show.headshot;
    }

    return Object.values(map).map(c => ({
      name: c.name,
      headshot: c.headshot,
      shows: c.shows.sort((a, b) => new Date(b.date) - new Date(a.date)),
      venues: [...c.venues],
      avgRating: c.shows.reduce((sum, s) => sum + s.rating, 0) / c.shows.length,
      lastSeen: c.shows.reduce((max, s) => s.date > max ? s.date : max, ''),
    }));
  },

  getStats() {
    const shows = this.getShows();
    return {
      totalShows: shows.length,
      totalComedians: new Set(shows.map(s => s.comedian.trim().toLowerCase())).size,
      totalVenues: new Set(shows.map(s => s.venue.trim().toLowerCase())).size,
    };
  },

  getComedianNames() {
    return [...new Set(this.getShows().map(s => s.comedian.trim()))];
  },

  // ── Export for publishing ─────────────────────────────────────────────────
  exportJson() {
    return JSON.stringify({ version: 1, shows: this.getShows() }, null, 2) + '\n';
  },

  // True when the admin's working copy differs from the published entries.json.
  hasUnpublishedChanges() {
    if (!this.isAdmin()) return false;
    const local = JSON.stringify(this.getShows());
    const remote = JSON.stringify(publicShows);
    return local !== remote;
  },
};
