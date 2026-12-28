// hentai.sh, 18+. One page per episode; Miru groups them into series by title. Each episode
// page carries its HLS playlist address in the page data.
var BASE = "https://hentai.sh";
var PLAY_HEADERS = { "Referer": BASE + "/", "Origin": BASE, "User-Agent": miru.browserUA };

function decodeHtml(s) {
  return s.replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

/** "Name Episode 2", "Name Episodes 1-8" → { name, number }. */
function split(title) {
  var m = title.match(/^(.*?)\s+Episodes?\s+(\d+)(?:\s*-\s*\d+)?\b.*$/i);
  if (!m) return { name: title.trim(), number: 1 };
  return { name: m[1].replace(/[\s:–-]+$/, "").trim(), number: parseInt(m[2], 10) };
}

function key(name) { return name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }

/** Episode cards on a browse page: [{ slug, title, image }]. */
function cards(query) {
  var html = miru.get(BASE + "/browse?q=" + miru.encode(query));
  var re = /<a class="video-card-link" href="\/video\/([a-z0-9-]+)"><div class="video-thumb"><img src="([^"]+)"[\s\S]*?<h3>([\s\S]*?)<\/h3>/g;
  var out = [], m;
  while ((m = re.exec(html)) !== null) out.push({ slug: m[1], image: decodeHtml(m[2]), title: decodeHtml(miru.text(m[3])) });
  return out;
}

var source = {
  search: function (query) {
    var groups = {}, out = [];
    cards(query).forEach(function (card) {
      var parts = split(card.title), k = key(parts.name);
      if (!k) return;
      if (groups[k]) { groups[k].count++; return; }
      // The id is the series name: episodes() looks it up again and keeps the same series.
      groups[k] = { id: parts.name, title: parts.name, image: card.image, count: 1 };
      out.push(groups[k]);
    });
    return out;
  },

  episodes: function (showId) {
    var wanted = key(showId), seen = {}, out = [];
    cards(showId).forEach(function (card) {
      var parts = split(card.title);
      if (key(parts.name) !== wanted || seen[parts.number]) return;
      seen[parts.number] = true;
      out.push({ id: card.slug, number: parts.number, title: card.title });
    });
    return out.sort(function (a, b) { return a.number - b.number; });
  },

  streams: function (showId, episode) {
    if (!/^[a-z0-9-]+$/.test(episode.id)) return [];
    var html = miru.get(BASE + "/video/" + episode.id, { "User-Agent": miru.browserUA });
    var url = (html.match(/\\?"videoUrl\\?":\\?"(https:\/\/[^"\\]+\.m3u8[^"\\]*)/) || [])[1];
    if (!url) return [];
    var stream = { server: "hentai.sh", url: url, isHls: true, headers: PLAY_HEADERS };
    var sub = (html.match(/\\?"subtitleUrl\\?":\\?"(https:\/\/[^"\\]+)/) || [])[1];
    if (sub) stream.tracks = [{ url: sub, label: "English", lang: "en", isDefault: true }];
    return [stream];
  },
};
