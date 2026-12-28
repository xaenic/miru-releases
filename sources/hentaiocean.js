// Hentai Ocean (hentaiocean.com), 18+. Its documented public API answers search; the embed page
// (also documented) lists the video mirrors, plain MP4 files on its own servers.
var BASE = "https://hentaiocean.com";

function name(title) { return title.replace(/\s+\d+$/, "").trim(); }
function key(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }

function find(query) { return JSON.parse(miru.get(BASE + "/api?action=search&query=" + miru.encode(query), { "Accept": "application/json" })) || []; }

var source = {
  search: function (query) {
    var groups = {}, out = [];
    find(query).forEach(function (v) {
      var n = name(v.videoname), k = key(n);
      if (groups[k]) { groups[k].count++; return; }
      groups[k] = { id: n, title: n, image: v.coverimg ? BASE + "/assets/cover/" + v.coverimg : null, count: 1 };
      out.push(groups[k]);
    });
    return out;
  },

  episodes: function (showId) {
    var wanted = key(showId), seen = {}, out = [];
    find(showId).forEach(function (v) {
      if (key(name(v.videoname)) !== wanted) return;
      var n = parseInt((v.videoname.match(/(\d+)\s*$/) || [0, 1])[1], 10);
      if (seen[n]) return;
      seen[n] = true;
      out.push({ id: v.urlname, number: n, title: v.videoname });
    });
    return out.sort(function (a, b) { return a.number - b.number; });
  },

  streams: function (showId, episode) {
    if (!/^[a-z0-9-]+$/.test(episode.id)) return [];
    var html = miru.get(BASE + "/embed/" + episode.id);
    var re = /"mirrorurl":"(https:\\?\/\\?\/(w\d)\.hentaiocean\.com\\?\/(?:play|universal)\?vid=([^"]+))"/g;
    var out = [], m;
    while ((m = re.exec(html)) !== null) {
      var host = "https://" + m[2] + ".hentaiocean.com";
      var file = JSON.parse('"' + m[3] + '"');
      out.push({
        server: "Hentai Ocean " + (out.length + 1),
        url: host + "/video/" + encodeURIComponent(file),
        isHls: false,
        headers: { "Referer": host + "/", "User-Agent": miru.browserUA },
      });
    }
    return out;
  },
};
