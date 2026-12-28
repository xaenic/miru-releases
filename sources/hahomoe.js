// haho.moe, 18+. Plain HTML: search list, a page per show with numbered episodes, and an embed
// page whose <video> lists MP4 files by quality.
var BASE = "https://haho.moe";

function decodeHtml(s) {
  return s.replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

var source = {
  search: function (query) {
    var html = miru.get(BASE + "/anime?q=" + miru.encode(query));
    var re = /<a href="https:\/\/haho\.moe\/anime\/([a-z0-9]+)" data-toggle="popover" title="([^"]*)"[\s\S]*?<\/span>\s*(?:<small>([\s\S]*?)<\/small>)?/g;
    var seen = {}, out = [], m;
    while ((m = re.exec(html)) !== null) {
      if (seen[m[1]]) continue;
      seen[m[1]] = true;
      out.push({
        id: m[1],
        title: decodeHtml(m[2]),
        altTitles: m[3] ? decodeHtml(miru.text(m[3])).split(/\s*,\s*/).filter(Boolean) : [],
      });
    }
    return out;
  },

  episodes: function (showId) {
    if (!/^[a-z0-9]+$/.test(showId)) return [];
    var html = miru.get(BASE + "/anime/" + showId);
    var re = new RegExp('href="https://haho\\.moe/anime/' + showId + '/(\\d+)"', "g");
    var seen = {}, out = [], m;
    while ((m = re.exec(html)) !== null) {
      var n = parseInt(m[1], 10);
      if (seen[n]) continue;
      seen[n] = true;
      out.push({ id: showId + "/" + n, number: n });
    }
    return out.sort(function (a, b) { return a.number - b.number; });
  },

  streams: function (showId, episode) {
    if (!/^[a-z0-9]+\/\d+$/.test(episode.id)) return [];
    var pageUrl = BASE + "/anime/" + episode.id;
    var page = miru.get(pageUrl);
    var embed = (page.match(/<iframe src="(https:\/\/haho\.moe\/embed\?v=[a-z0-9]+)"/) || [])[1];
    if (!embed) return [];
    var player = miru.get(embed, { "Referer": pageUrl });
    var re = /<source src="([^"]+)" title="(\d+)p" type="video\/mp4"/g, files = [], m;
    while ((m = re.exec(player)) !== null) files.push({ url: decodeHtml(m[1]), q: parseInt(m[2], 10) });
    files.sort(function (a, b) { return b.q - a.q; });
    return files.map(function (f) {
      return { server: "haho " + f.q + "p", url: f.url, isHls: false, headers: { "Referer": BASE + "/", "User-Agent": miru.browserUA } };
    });
  },
};
