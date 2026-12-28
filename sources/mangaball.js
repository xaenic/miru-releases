// MangaBall (mangaball.net): manga, manhwa and manhua from many scan groups, through its JSON API.
// Chapters come per scan group; we keep one per chapter number (the most recent upload).
var SITE = "https://mangaball.net";
var API = "https://api.mangaball.net/api/v1";
var HEADERS = { "Content-Type": "application/json", "Origin": SITE, "Referer": SITE + "/", "User-Agent": miru.browserUA };
var COVERS = "https://bulbasaur.poke-black-and-white.net/covers/";

function post(path, body) {
  var data = JSON.parse(miru.post(API + path, JSON.stringify(body), HEADERS));
  return data && data.data;
}

function adultOn() { return typeof miru.adult === "function" && miru.adult(); }

function cover(image) {
  if (!image) return null;
  if (image.cover && image.cover.path) return COVERS + image.cover.path;
  return image.cdn_mangadex || image.cdn_mangaupdate || null;
}

function kind(lang) {
  return lang === "ko" ? "Manhwa" : lang === "zh" || lang === "zh-hk" ? "Manhua" : lang === "ja" ? "Manga" : null;
}

function text(value) {
  if (!value) return null;
  if (typeof value === "string") return value;
  if (value.length !== undefined) return value.length ? String(value[0]) : null;
  return value.en || null;
}

var source = {
  search: function (query) {
    var list = post("/title/search/", { keyword: String(query), limit: 20 }) || [];
    var out = [];
    list.forEach(function (t) {
      if (!t || !t.id || (t.is18plus && !adultOn())) return;
      var langs = t.availableTranslatedLanguages || [];
      if (langs.length && langs.indexOf("en") < 0) return;
      var bits = [kind(t.originalLanguage), t.status ? t.status.charAt(0).toUpperCase() + t.status.slice(1) : null];
      var latest = (t.recent_chapters || []).filter(function (c) { return c.lang === "en"; })[0];
      if (latest) bits.push("Ch. " + (latest.chapter_number || latest.number));
      out.push({
        id: t.id,
        title: t.name,
        altTitles: (t.alternateName || []).filter(function (n) { return /^[\x00-\x7FÀ-ɏ\s\W]+$/.test(n); }).slice(0, 6),
        image: cover(t.image),
        detail: bits.filter(function (b) { return b; }).join(" · ") || null,
      });
    });
    return out;
  },

  details: function (titleId) {
    var t = post("/title/detail", { title_id: String(titleId) });
    if (!t) return null;
    return {
      description: text(t.description),
      genres: (t.tags || []).filter(function (g) { return g.group === "genre"; }).map(function (g) { return g.name; }),
      status: t.status === "completed" ? "FINISHED" : t.status === "ongoing" ? "RELEASING" : t.status === "hiatus" ? "HIATUS" : null,
      image: cover(t.image),
    };
  },

  chapters: function (titleId) {
    var list = post("/chapter/chapter-listing-by-title-id", { title_id: String(titleId), lang: "en" }) || [];
    var best = {};
    list.forEach(function (c) {
      if (!c || c.lang !== "en" || c.status !== "published") return;
      var n = Number(c.chapter_number != null ? c.chapter_number : c.number);
      if (isNaN(n)) return;
      var key = String(n);
      var old = best[key];
      if (!old || String(c.updated_at || c.created_at) > String(old.updated_at || old.created_at)) best[key] = c;
    });
    var out = [];
    for (var key in best) {
      var c = best[key];
      var n = Number(key);
      var name = c.name && !/^chapter\s*[\d.]+$/i.test(c.name) ? c.name : null;
      out.push({ id: c.id, number: n, title: name, group: c.group_name || (c.group && c.group.name) || null });
    }
    return out.sort(function (a, b) { return b.number - a.number; });
  },

  pages: function (chapter) {
    var html = miru.get(SITE + "/chapter-detail/" + chapter.id, { "User-Agent": miru.browserUA, "Referer": SITE + "/" });
    var re = new RegExp("https?://[^\"'\\\\\\s]+/" + chapter.id + "-(\\d+)\\.(?:webp|jpe?g|png|gif|avif)", "g");
    var seen = {}, pages = [], m;
    while ((m = re.exec(html)) !== null) {
      if (seen[m[0]]) continue;
      seen[m[0]] = true;
      pages.push({ n: parseInt(m[1], 10), url: m[0] });
    }
    pages.sort(function (a, b) { return a.n - b.n; });
    var byNumber = {};
    return pages.filter(function (p) {
      if (byNumber[p.n]) return false;
      byNumber[p.n] = true;
      return true;
    }).map(function (p) { return { url: p.url, headers: { "Referer": SITE + "/" } }; });
  },
};
