// HenVids (henvids.com), 18+. Server-rendered pages: search cards, a series page per show, and
// each episode page names its HLS playlist (og:video).
var BASE = "https://henvids.com";
var PLAY_HEADERS = { "Referer": BASE + "/", "Origin": BASE, "User-Agent": miru.browserUA };

function decodeHtml(s) {
  return s.replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

/** "kanojo-face-2" → "kanojo-face"; "Kanojo Face 2" → "Kanojo Face". */
function base(slug) { return slug.replace(/-\d+$/, ""); }
function name(title) { return title.replace(/\s+\d+$/, "").trim(); }

var source = {
  search: function (query) {
    var html = miru.get(BASE + "/search?q=" + miru.encode(query));
    var re = /<h2 class="card-title[^"]*"><a href="\/hentai\/([a-z0-9-]+)" title="([^"]*)"/g;
    var groups = {}, out = [], m;
    while ((m = re.exec(html)) !== null) {
      var id = base(m[1]);
      if (groups[id]) { groups[id].count++; continue; }
      groups[id] = { id: id, title: name(decodeHtml(m[2])), image: "https://cdn.henvids.com/hentai/" + m[1] + "/picture.avif", count: 1 };
      out.push(groups[id]);
    }
    return out;
  },

  episodes: function (showId) {
    if (!/^[a-z0-9-]+$/.test(showId)) return [];
    var html;
    try { html = miru.get(BASE + "/series/" + showId); } catch (e) { html = ""; }
    var re = new RegExp('href="/hentai/(' + showId + '(?:-(\\d+))?)"', "g");
    var seen = {}, out = [], m;
    while ((m = re.exec(html)) !== null) {
      var n = m[2] ? parseInt(m[2], 10) : 1;
      if (seen[n]) continue;
      seen[n] = true;
      out.push({ id: m[1], number: n });
    }
    // A one-off with no series page.
    if (!out.length) out.push({ id: showId, number: 1 });
    return out.sort(function (a, b) { return a.number - b.number; });
  },

  streams: function (showId, episode) {
    if (!/^[a-z0-9-]+$/.test(episode.id)) return [];
    var html = miru.get(BASE + "/hentai/" + episode.id);
    var url = (html.match(/property="og:video" content="(https:\/\/[^"]+\.m3u8)"/) || [])[1];
    return url ? [{ server: "HenVids", url: url, isHls: true, headers: PLAY_HEADERS }] : [];
  },
};
