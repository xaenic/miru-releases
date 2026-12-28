// HentaiStream (tube.hentaistream.com), 18+. WordPress search; each episode page frames one or
// two players that each name a subbed MP4.
var BASE = "https://tube.hentaistream.com";
var PLAY_HEADERS = { "Referer": BASE + "/", "User-Agent": miru.browserUA };

function decodeHtml(s) {
  return s.replace(/&#8217;/g, "'").replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

/** Episode cards on a search page: [{ slug, base, number, title, image }]. */
function cards(query) {
  var html = miru.get(BASE + "/?s=" + miru.encode(query).replace(/%20/g, "+"));
  // Desktop and phone layouts differ; both put the cover <img> (with its title) inside the link.
  var re = /<a(?: rev="searchDesc\d*")? href="https:\/\/tube\.hentaistream\.com\/(([a-z0-9-]+?)-episode-(\d+))"><img\b([^>]*)>/g;
  var out = [], seen = {}, m;
  while ((m = re.exec(html)) !== null) {
    if (seen[m[1]]) continue;
    seen[m[1]] = true;
    var image = (m[4].match(/\bsrc="([^"]+)"/) || [])[1];
    var title = (m[4].match(/\btitle="(?:Watch )?([^"]*)"/) || [])[1] || m[2].replace(/-/g, " ");
    out.push({ slug: m[1], base: m[2], number: parseInt(m[3], 10), image: image, title: decodeHtml(title).replace(/\s+Episode\s+\d+.*$/i, "").trim() });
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
    var pageUrl = BASE + "/" + episode.id;
    var html = miru.get(pageUrl);
    var re = /<iframe[^>]+src="(https:\/\/tube\.hentaistream\.com\/frames\/[^"]+\.html)"/g, frames = [], m;
    while ((m = re.exec(html)) !== null) if (frames.indexOf(m[1]) < 0) frames.push(m[1]);
    var out = [];
    frames.forEach(function (frame) {
      try {
        var player = miru.get(frame, { "Referer": pageUrl });
        var file = (player.match(/(https:\/\/[^"'\s]+\.mp4)/) || [])[1];
        if (file && !out.some(function (s) { return s.url === file; })) {
          out.push({ server: "HentaiStream " + (out.length + 1), url: file, isHls: false, headers: PLAY_HEADERS });
        }
      } catch (e) { /* this mirror is down */ }
    });
    return out;
  },
};
