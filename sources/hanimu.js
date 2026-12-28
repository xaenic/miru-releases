// hanimu (hanimu.tv), 18+. A public JSON API (/api/v1, open to crawlers in its robots.txt) for
// search, series and episodes. Streams are standard HLS with AES-128: the playlist names its key
// URL and the player fetches it itself, so nothing here touches the encryption.
var BASE = "https://hanimu.tv";
var API = BASE + "/api/v1";
var PLAY_HEADERS = { "Referer": BASE + "/", "Origin": BASE, "User-Agent": miru.browserUA };
var JSON_HEADERS = { "Accept": "application/json" };

function api(path) { return JSON.parse(miru.get(API + path, JSON_HEADERS)); }

var source = {
  search: function (query) {
    var data = api("/videos?q=" + miru.encode(query));
    var groups = {}, out = [];
    (data.items || []).forEach(function (v) {
      // Videos without a series are their own one-episode show ("v:" + slug).
      var id = v.series ? v.series.slug : "v:" + v.slug;
      if (groups[id]) { groups[id].count++; return; }
      var alt = [];
      if (v.titles && v.titles.english) alt.push(v.titles.english.replace(/\s+\d+$/, ""));
      groups[id] = {
        id: id,
        title: v.series ? v.series.name : v.title,
        altTitles: alt,
        image: v.images ? v.images.cover : null,
        count: 1,
      };
      out.push(groups[id]);
    });
    return out;
  },

  episodes: function (showId) {
    if (showId.indexOf("v:") === 0) return [{ id: showId.substring(2), number: 1 }];
    var series = api("/series/" + miru.encode(showId));
    return (series.items || []).map(function (v) {
      return { id: v.slug, number: v.series && v.series.episode ? v.series.episode : 1, title: v.title };
    }).sort(function (a, b) { return a.number - b.number; });
  },

  streams: function (showId, episode) {
    var v = api("/videos/" + miru.encode(episode.id));
    if (!v.video || !v.video.hls) return [];
    return [{ server: "hanimu", url: v.video.hls, isHls: true, headers: PLAY_HEADERS }];
  },
};
