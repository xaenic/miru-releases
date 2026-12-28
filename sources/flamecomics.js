// Flame Comics (flamecomics.xyz): manhwa. A small catalog: search filters the full series list;
// title and chapter pages carry their data as Next.js JSON.
var SITE = "https://flamecomics.xyz";
var CDN = "https://cdn.flamecomics.xyz/uploads/images/series/";
var HEADERS = { "Referer": SITE + "/", "User-Agent": miru.browserUA };

function pageData(path) {
  var html = miru.get(SITE + path, HEADERS);
  var m = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (!m) throw new Error("Flame Comics changed its pages");
  return JSON.parse(m[1]).props.pageProps;
}

function words(text) {
  return String(text || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
}

function list(value) {
  if (!value) return [];
  if (typeof value === "string") { try { value = JSON.parse(value); } catch (e) { return [value]; } }
  return value.map ? value.map(function (v) { return String(v).trim(); }) : [];
}

var source = {
  search: function (query) {
    var all = JSON.parse(miru.get(SITE + "/api/series", HEADERS));
    var q = words(query), parts = q.split(" ");
    return all.filter(function (s) {
      var t = words(s.label);
      return t.indexOf(q) >= 0 || parts.every(function (p) { return t.indexOf(p) >= 0; });
    }).map(function (s) {
      return {
        id: String(s.id),
        title: s.label,
        altTitles: [],
        image: s.image ? CDN + s.id + "/" + s.image : null,
        detail: ["Manhwa", s.status, s.chapter_count ? "Ch. " + s.chapter_count : null].filter(function (b) { return b; }).join(" · "),
      };
    });
  },

  details: function (id) {
    var s = pageData("/series/" + id).series;
    if (!s) return null;
    return {
      description: s.description ? miru.text(String(s.description)) : null,
      genres: list(s.tags),
      status: /complete/i.test(s.status) ? "FINISHED" : /ongoing/i.test(s.status) ? "RELEASING" : /hiatus/i.test(s.status) ? "HIATUS" : null,
      image: s.cover ? CDN + id + "/" + s.cover : null,
    };
  },

  chapters: function (id) {
    var chapters = pageData("/series/" + id).chapters || [];
    var seen = {}, out = [];
    chapters.forEach(function (c) {
      var n = Number(c.chapter);
      if (isNaN(n) || seen[n] || String(c.draft) === "1" || String(c.hidden) === "1") return;
      seen[n] = true;
      out.push({ id: id + "/" + c.token, number: n, title: c.title || null });
    });
    return out.sort(function (a, b) { return b.number - a.number; });
  },

  pages: function (chapter) {
    var parts = String(chapter.id).split("/");
    var c = pageData("/series/" + parts[0] + "/" + parts[1]).chapter || {};
    var images = c.images || {};
    var keys = Object.keys(images).sort(function (a, b) { return Number(a) - Number(b); });
    return keys.map(function (k) {
      var img = images[k];
      return { url: CDN + parts[0] + "/" + parts[1] + "/" + img.name, headers: { "Referer": SITE + "/" } };
    });
  },
};
