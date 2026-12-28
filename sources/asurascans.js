// Asura Scans (asurascans.com): manhwa, through the site's JSON API (its HTML pages sit behind Cloudflare).
// Chapters still in paid early access are left out until they're free.
var SITE = "https://asurascans.com";
var HEADERS = { "Accept": "application/json", "Referer": SITE + "/", "User-Agent": miru.browserUA };

function api(path) { return JSON.parse(miru.get(SITE + "/api" + path, HEADERS)); }

function plain(html) { return html ? miru.text(String(html)) : null; }

function locked(c) {
  if (c.is_premium === true || c.is_locked === true) return true;
  var until = c.early_access_until ? Date.parse(c.early_access_until) : NaN;
  return !isNaN(until) && until > new Date().getTime();
}

var source = {
  search: function (query) {
    var data = api("/search?q=" + miru.encode(query)).data || [];
    return data.map(function (s) {
      var bits = [s.type ? s.type.charAt(0).toUpperCase() + s.type.slice(1) : null,
        s.status ? s.status.charAt(0).toUpperCase() + s.status.slice(1) : null,
        s.chapter_count ? "Ch. " + s.chapter_count : null];
      return {
        id: s.slug,
        title: s.title,
        altTitles: (s.alt_titles || []).filter(function (n) { return /^[\x00-\x7FÀ-ɏ]+$/.test(n); }).slice(0, 6),
        image: s.cover || null,
        detail: bits.filter(function (b) { return b; }).join(" · ") || null,
      };
    });
  },

  details: function (slug) {
    var t = api("/series/" + slug).series;
    if (!t) return null;
    return {
      description: plain(t.description),
      genres: (t.genres || []).map(function (g) { return g.name; }),
      status: t.status === "completed" ? "FINISHED" : t.status === "ongoing" ? "RELEASING" : t.status === "hiatus" ? "HIATUS" : null,
      image: t.cover || null,
    };
  },

  chapters: function (slug) {
    var list = api("/series/" + slug + "/chapters").data || [];
    var seen = {}, out = [];
    list.forEach(function (c) {
      var n = Number(c.number);
      if (isNaN(n) || seen[n] || locked(c)) return;
      seen[n] = true;
      out.push({ id: slug + "/" + (c.slug || ("chapter-" + n)), number: n, title: c.title || null });
    });
    return out.sort(function (a, b) { return b.number - a.number; });
  },

  pages: function (chapter) {
    var parts = String(chapter.id).split("/");
    var data = api("/series/" + parts[0] + "/chapters/" + parts[1]).data || {};
    var pages = (data.chapter && data.chapter.pages) || data.pages || [];
    return pages.map(function (p) { return { url: typeof p === "string" ? p : p.url, headers: { "Referer": SITE + "/" } }; })
      .filter(function (p) { return p.url; });
  },
};
