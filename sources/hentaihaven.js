// Hentai Haven (hentaihaven.xxx), 18+. Its catalogue API answers search; each episode page names
// its HLS playlist in the page's VideoObject data (subtitles ride inside the playlist).
var BASE = "https://hentaihaven.xxx";
var PLAY_HEADERS = { "Referer": BASE + "/", "Origin": BASE, "User-Agent": miru.browserUA };

function decodeHtml(s) {
  return s.replace(/&#8217;/g, "'").replace(/&#8211;/g, "-").replace(/&amp;/g, "&").replace(/&quot;/g, "\"")
    .replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

var source = {
  search: function (query) {
    var data = JSON.parse(miru.get(BASE + "/api/manga/?search=" + miru.encode(query), { "Accept": "application/json" }));
    return (data.data || []).map(function (item) {
      var thumb = item.meta && item.meta.vraven_remote_thumbnail;
      return {
        id: item.slug,
        title: decodeHtml((item.title && item.title.rendered) || item.slug),
        image: thumb ? "https://img.hentaihaven.xxx/" + thumb : null,
      };
    });
  },

  episodes: function (showId) {
    if (!/^[a-z0-9-]+$/.test(showId)) return [];
    var html = miru.get(BASE + "/watch/" + showId + "/");
    var re = new RegExp("/watch/" + showId + "/episode-(\\d+)", "g");
    var seen = {}, out = [], m;
    while ((m = re.exec(html)) !== null) {
      var n = parseInt(m[1], 10);
      if (seen[n]) continue;
      seen[n] = true;
      out.push({ id: showId + "/episode-" + n, number: n });
    }
    return out.sort(function (a, b) { return a.number - b.number; });
  },

  streams: function (showId, episode) {
    if (!/^[a-z0-9-]+\/episode-\d+$/.test(episode.id)) return [];
    var html = miru.get(BASE + "/watch/" + episode.id + "/");
    var url = (html.match(/"contentUrl":"(https:\/\/[^"]+\.m3u8)"/) || [])[1];
    return url ? [{ server: "Hentai Haven", url: url, isHls: true, headers: PLAY_HEADERS }] : [];
  },
};
