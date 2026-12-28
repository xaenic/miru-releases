// WatchHentai (watchhentai.net), 18+. A WordPress site: search and series pages are plain HTML,
// each episode's player page names its MP4 in the page's VideoObject data.
var BASE = "https://watchhentai.net";
var PLAY_HEADERS = { "Referer": BASE + "/", "User-Agent": miru.browserUA };

function decodeHtml(s) {
  return s.replace(/&#8217;/g, "'").replace(/&#8211;/g, "-").replace(/&amp;/g, "&").replace(/&quot;/g, "\"")
    .replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

var source = {
  search: function (query) {
    var html = miru.get(BASE + "/?s=" + miru.encode(query).replace(/%20/g, "+"));
    var re = /<article id="post-\d+" class="item tvshows">[\s\S]*?data-src="([^"]+)"[^>]*\balt="([^"]*)"[\s\S]*?href="https:\/\/watchhentai\.net\/series\/([a-z0-9-]+)\/"/g;
    var seen = {}, out = [], m;
    while ((m = re.exec(html)) !== null) {
      if (seen[m[3]]) continue;
      seen[m[3]] = true;
      out.push({ id: m[3], title: decodeHtml(m[2]), image: m[1] });
    }
    return out;
  },

  episodes: function (showId) {
    if (!/^[a-z0-9-]+$/.test(showId)) return [];
    var html = miru.get(BASE + "/series/" + showId + "/");
    var re = /href='https:\/\/watchhentai\.net\/videos\/([a-z0-9-]+)\/' title='Episode (\d+)([^']*)'/g;
    var seen = {}, out = [], m;
    while ((m = re.exec(html)) !== null) {
      // Subbed only: dubbed copies sit next to them with "(Dubbed)" in the title.
      if (/dub/i.test(m[3])) continue;
      var n = parseInt(m[2], 10);
      if (seen[n]) continue;
      seen[n] = true;
      out.push({ id: m[1], number: n });
    }
    return out.sort(function (a, b) { return a.number - b.number; });
  },

  streams: function (showId, episode) {
    if (!/^[a-z0-9-]+$/.test(episode.id)) return [];
    var pageUrl = BASE + "/videos/" + episode.id + "/";
    var html = miru.get(pageUrl);
    var players = [];
    var re = /data-(?:primary|alternate)-player-url="(https:\/\/watchhentai\.net\/player[^"]+)"/g, m;
    while ((m = re.exec(html)) !== null) if (players.indexOf(m[1]) < 0) players.push(m[1]);
    var streams = [];
    for (var i = 0; i < players.length && streams.length === 0; i++) {
      try {
        var player = miru.get(players[i], { "Referer": pageUrl, "User-Agent": miru.browserUA });
        var file = (player.match(/"contentUrl"\s*:\s*"(https:[^"]+\.mp4)"/) || [])[1];
        if (file) streams.push({ server: "WatchHentai", url: file.replace(/\\\//g, "/"), isHls: false, headers: PLAY_HEADERS });
      } catch (e) { /* try the other player */ }
    }
    return streams;
  },
};
