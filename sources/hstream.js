// hstream (hstream.moe), 18+. Plain HTML pages; the player asks /player/api for the stream folder.
// That call is an ordinary Laravel form post: it wants the session cookie and XSRF token the
// episode page sets, so streams() reads the page with miru.request (host API 2) and sends them back.
var BASE = "https://hstream.moe";
var PLAY_HEADERS = { "Referer": BASE + "/", "Origin": BASE, "User-Agent": miru.browserUA };

function decodeHtml(s) {
  return s.replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

/** "Title - 3" → "Title". */
function seriesName(alt) { return decodeHtml(alt).replace(/\s+-\s+\d+\s*$/, "").trim(); }

/** Cookie header and XSRF token from a response's Set-Cookie lines. */
function session(response) {
  var lines = (response.headers["set-cookie"] || "").split("\n"), jar = [], xsrf = null;
  lines.forEach(function (line) {
    var pair = line.split(";")[0].trim();
    if (!pair || pair.indexOf("=") < 0) return;
    jar.push(pair);
    if (pair.indexOf("XSRF-TOKEN=") === 0) xsrf = decodeURIComponent(pair.substring(11));
  });
  return { cookie: jar.join("; "), xsrf: xsrf };
}

var source = {
  search: function (query) {
    var html = miru.get(BASE + "/search?search=" + miru.encode(query));
    var re = /href="https:\/\/hstream\.moe\/hentai\/([a-z0-9-]+?)-(\d+)"[\s\S]*?<img\s+src="([^"]+)"\s+alt="([^"]*)"/g;
    var bySlug = {}, out = [], m;
    while ((m = re.exec(html)) !== null) {
      var slug = m[1];
      if (bySlug[slug]) { bySlug[slug].count++; continue; }
      var item = { id: slug, title: seriesName(m[4]), image: m[3].indexOf("http") === 0 ? m[3] : BASE + m[3], count: 1 };
      bySlug[slug] = item;
      out.push(item);
    }
    return out;
  },

  episodes: function (showId) {
    if (!/^[a-z0-9-]+$/.test(showId)) return [];
    var html = miru.get(BASE + "/hentai/" + showId);
    var re = new RegExp('href="https://hstream\\.moe/hentai/(' + showId + '-(\\d+))"', "g");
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
    var pageUrl = BASE + "/hentai/" + episode.id;
    var page = miru.request(pageUrl, { headers: { "User-Agent": miru.browserUA } });
    if (page.status !== 200) return [];
    var id = (page.body.match(/id="e_id"\s+type="hidden"\s+value="(\d+)"/) || [])[1];
    var s = session(page);
    if (!id || !s.xsrf) return [];
    var api = miru.request(BASE + "/player/api", {
      method: "POST",
      body: JSON.stringify({ episode_id: id }),
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "X-Requested-With": "XMLHttpRequest",
        "X-XSRF-TOKEN": s.xsrf,
        "Cookie": s.cookie,
        "Referer": pageUrl,
        "Origin": BASE,
        "User-Agent": miru.browserUA,
      },
    });
    if (api.status !== 200) return [];
    var data = JSON.parse(api.body);
    if (!data.stream_url || !data.stream_domains) return [];
    // Every mirror holds the same files; offer a few so a slow one can be skipped.
    return data.stream_domains.slice(0, 3).map(function (domain, i) {
      var folder = domain + "/" + data.stream_url + "/";
      return {
        server: "hstream " + (i + 1),
        url: folder + "x264.720p.mp4",
        isHls: false,
        headers: PLAY_HEADERS,
        tracks: [{ url: folder + "eng.vtt", label: "English", lang: "en", isDefault: true }],
      };
    });
  },
};
