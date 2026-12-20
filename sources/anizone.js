// AniZone (anizone.to): server-rendered pages with the data in JSON.parse('…') literals.
// One HLS video per episode carries every audio language (the app picks Japanese) and real
// English subtitle files. Refuses data-centre servers, so it only works from the device.
var BASE = "https://anizone.to";
var HEADERS = { "Referer": BASE + "/" };

// The '…' string literals following each match of `opener`. indexOf, not a big regex:
// alternations inside * blow the stack on long pages.
function literals(html, opener) {
  var out = [], re = new RegExp(opener, "g"), m;
  while ((m = re.exec(html)) !== null) {
    var start = re.lastIndex, j = start;
    while (true) {
      j = html.indexOf("'", j);
      if (j < 0) break;
      var k = j - 1, slashes = 0;
      while (html.charAt(k) === "\\") { slashes++; k--; }
      if (slashes % 2 === 0) { out.push(html.substring(start, j)); break; }
      j++;
    }
  }
  return out;
}

function unescapeHtml(t) {
  return t.replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

// Body of a JS JSON.parse('…') literal -> value.
function decode(literal) {
  var raw = unescapeHtml(literal).replace(/\\'/g, "'");
  return JSON.parse(JSON.parse('"' + raw.replace(/"/g, '\\"') + '"'));
}

function items(html) {
  var found = literals(html, "items:\\s*JSON\\.parse\\('");
  if (!found.length) return [];
  var data = decode(found[0]);
  return Array.isArray(data) ? data : [];
}

function titles(item) {
  var list = item.title_list || {}, out = [];
  for (var key in list) if (list[key]) out.push(String(list[key]).replace(/`/g, "'"));
  return out;
}

function seconds(h, m, s, ms) { return +h * 3600 + +m * 60 + +s + +ms / 1000; }

function chapters(url) {
  if (!url) return {};
  var text;
  try { text = miru.get(url, HEADERS).replace(/\r/g, ""); } catch (e) { return {}; }
  var found = {}, re = /(\d{2}):(\d{2}):(\d{2})\.(\d{3})\s+-->\s+(\d{2}):(\d{2}):(\d{2})\.(\d{3})\s*\n([^\n]+)/g, m;
  while ((m = re.exec(text)) !== null) {
    var name = m[9].trim().toLowerCase();
    if (!found[name]) found[name] = { start: seconds(m[1], m[2], m[3], m[4]), end: seconds(m[5], m[6], m[7], m[8]) };
  }
  function first(names) { for (var i = 0; i < names.length; i++) if (found[names[i]]) return found[names[i]]; return null; }
  return {
    intro: first(["op", "opening", "opening song", "intro"]),
    outro: first(["ed", "ending", "ending song", "outro", "credits"]),
  };
}

var source = {
  search: function (query) {
    var html = miru.get(BASE + "/anime?search=" + miru.encode(query), HEADERS);
    return items(html).filter(function (item) { return item.slug; }).map(function (item) {
      var names = titles(item);
      return {
        id: String(item.slug),
        title: item.main_title || names[0] || String(item.slug),
        altTitles: names,
        image: item.cover || null,
        count: item.episode_count || null,
        detail: [item.type, item.start_year].filter(Boolean).join(" · ") || null,
      };
    });
  },

  episodes: function (showId) {
    var html = miru.get(BASE + "/anime/" + showId, HEADERS);
    var listed = {}, max = 0;
    items(html).forEach(function (item) {
      var n = parseInt(item.slug, 10);
      if (!(n > 0) || String(n) !== String(item.slug)) return;
      var english = item.title_list && item.title_list["1"];
      listed[n] = { id: showId + "/" + n, number: n, title: english ? String(english).replace(/`/g, "'") : null };
      if (n > max) max = n;
    });
    // The page lists the first episodes only; the rest follow the same /anime/<id>/<n> pattern.
    var total = html.match(/>\s*(\d+)\s+Episodes?\s*</);
    total = Math.max(total ? parseInt(total[1], 10) : 0, max);
    var out = [];
    for (var n = 1; n <= total; n++) out.push(listed[n] || { id: showId + "/" + n, number: n });
    return out;
  },

  streams: function (showId, episode) {
    var html = miru.get(BASE + "/anime/" + episode.id, HEADERS);
    return literals(html, "vidstackPlayer\\(JSON\\.parse\\('").map(decode).map(function (player, index) {
      if (!player || !player.src) return null;
      var subs = (player.subtitles || []).filter(function (s) { return s.file && String(s.language || "").indexOf("en") === 0; });
      var tracks = subs.map(function (s) {
        return { url: s.file, label: s.title || "English", lang: "en", isDefault: s.default === true || s.default === "true" };
      });
      if (tracks.length && !tracks.some(function (t) { return t.isDefault; })) tracks[0].isDefault = true;
      var skip = chapters(player.chapter);
      return {
        server: index === 0 ? "AniZone" : "AniZone " + (index + 1),
        url: player.src,
        isHls: true,
        headers: HEADERS,
        tracks: tracks,
        intro: skip.intro || null,
        outro: skip.outro || null,
      };
    }).filter(Boolean);
  },
};
