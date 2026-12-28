// HentaiPlay (hentaiplay.net), 18+. WordPress search and episode pages; each episode page links
// its English-subbed MP4 on the site's file host.
var BASE = "https://hentaiplay.net";
var PLAY_HEADERS = { "Referer": BASE + "/", "User-Agent": miru.browserUA };

function decodeHtml(s) {
  return s.replace(/&#8217;/g, "'").replace(/&#8211;/g, "-").replace(/&amp;/g, "&").replace(/&quot;/g, "\"")
    .replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

/** Episode cards on a search page: [{ slug, base, number, title, image }]. */
function cards(query) {
  var html = miru.get(BASE + "/?s=" + miru.encode(query).replace(/%20/g, "+"));
  var re = /<a class="clip-link" data-id="\d+" title="([^"]*)" href="https:\/\/hentaiplay\.net\/(([a-z0-9-]+?)-episode-(\d+))\/">\s*<span class="clip">\s*<img src="([^"]+)"/g;
  var out = [], seen = {}, m;
  while ((m = re.exec(html)) !== null) {
    if (seen[m[2]]) continue;
    seen[m[2]] = true;
    out.push({ slug: m[2], base: m[3], number: parseInt(m[4], 10), image: m[5], title: decodeHtml(m[1]).replace(/\s+Episode\s+\d+.*$/i, "").trim() });
  }
  return out;
}

var source = {
  search: function (query) {
    var groups = {}, out = [];
    cards(query).forEach(function (c) {
      if (groups[c.base]) { groups[c.base].count++; return; }
      groups[c.base] = { id: c.base, title: c.title, image: c.image, count: 1 };
      out.push(groups[c.base]);
    });
    return out;
  },

  episodes: function (showId) {
    if (!/^[a-z0-9-]+$/.test(showId)) return [];
    var seen = {}, out = [];
    cards(showId.replace(/-/g, " ")).forEach(function (c) {
      if (c.base !== showId || seen[c.number]) return;
      seen[c.number] = true;
      out.push({ id: c.slug, number: c.number });
    });
    return out.sort(function (a, b) { return a.number - b.number; });
  },

  streams: function (showId, episode) {
    if (!/^[a-z0-9-]+$/.test(episode.id)) return [];
    var html = miru.get(BASE + "/" + episode.id + "/");
    var files = [], re = /(https:\/\/[a-z0-9.-]+\/[^"'\s<>]+\.mp4)/g, m;
    while ((m = re.exec(html)) !== null) {
      if (/preview|trailer|\/wp-content\//i.test(m[1]) || files.indexOf(m[1]) >= 0) continue;
      files.push(m[1]);
    }
    // Subbed copies first; RAW (untranslated) ones only when that's all there is.
    files.sort(function (a, b) { return (/raw/i.test(a) ? 1 : 0) - (/raw/i.test(b) ? 1 : 0); });
    return files.slice(0, 2).map(function (file, i) {
      return { server: "HentaiPlay" + (/raw/i.test(file) ? " (raw)" : "") + (i ? " " + (i + 1) : ""), url: file, isHls: false, headers: PLAY_HEADERS };
    });
  },
};
