const DATA_KEY = 'comedy_vault_shows';

const data = {
  getShows() {
    try {
      return JSON.parse(localStorage.getItem(DATA_KEY)) || [];
    } catch {
      return [];
    }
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
};
