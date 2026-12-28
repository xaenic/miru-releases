// Hentaverse (hentaverse.com), 18+. Its public content API answers search; series pages list
// the episodes and each episode page names its MP4 (og:video), with smaller renditions beside it.
var BASE = "https://hentaverse.com";
var API = "https://apiv2.hentaverse.com/api/v1/content";
var CDN = "https://cdn.hentaverse.com/";
var PLAY_HEADERS = { "Referer": BASE + "/", "User-Agent": miru.browserUA };

var source = {
  search: function (query) {
    var data = JSON.parse(miru.get(API + "/search?q=" + miru.encode(query), { "Accept": "application/json", "Referer": BASE + "/" }));
    var results = (data.data && data.data.results) || {};
    return (results.series || []).map(function (s) {
      return {
        id: s.slug,
        title: s.name,
        altTitles: s.alternativeNames ? String(s.alternativeNames).split(/\s*[,;]\s*/) : [],
        image: s.image ? CDN + s.image : null,
        count: s.videoCount || null,
      };
    });
  },

  episodes: function (showId) {
    if (!/^[a-z0-9-]+$/.test(showId)) return [];
    var html = miru.get(BASE + "/hentai/" + showId);
    var re = new RegExp('href=\\\\?"/video/(' + showId + '-episode-(\\d+))', "g");
    var seen = {}, out = [], m;
    while ((m = re.exec(html)) !== null) {
      var n = parseInt(m[2], 10);
      if (seen[n]) continue;
      seen[n] = true;
      out.push({ id: m[1], number: n });
    }
    return out.sort(function (a, b) { return a.number - b.number; });
  },

  streams: function (showId, episode) {
    if (!/^[a-z0-9-]+$/.test(episode.id)) return [];
    var html = miru.get(BASE + "/video/" + episode.id);
    var url = (html.match(/property="og:video" content="(https:\/\/[^"]+\.mp4)"/) || [])[1];
    if (!url) return [];
    var out = [{ server: "Hentaverse", url: url, isHls: false, headers: PLAY_HEADERS }];
    // The same folder keeps a 720p copy: a lighter choice when 1080p stalls.
    if (/\/1080p\.mp4$/.test(url)) out.push({ server: "Hentaverse 720p", url: url.replace(/1080p\.mp4$/, "720p.mp4"), isHls: false, headers: PLAY_HEADERS });
    return out;
  },
};
