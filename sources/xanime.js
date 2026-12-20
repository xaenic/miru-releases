// xanime (xanime.me): Qwik pages. Their embedded state (<script type="qwik/json">) holds
// search results, episode lists and, on an episode page, the default HLS source with
// subtitles and intro/outro times. Each page lists ~50 episodes; later ones are found by
// stepping from page to page.
var BASE = "https://xanime.me";
var LANGUAGES = { eng: "en", por: "pt", spa: "es", ara: "ar", fre: "fr", ger: "de", ita: "it", rus: "ru",
  ind: "id", may: "ms", vie: "vi", tha: "th", chi: "zh", jpn: "ja" };

function page(url) { return miru.get(url, { "Accept": "text/html,*/*" }); }

function objects(html) {
  var m = html.match(/<script type="qwik\/json">([\s\S]*?)<\/script>/);
  if (!m) throw new Error("xanime page has no data.");
  var state = JSON.parse(m[1]);
  return state.objs || [];
}

// Qwik stores each field as a base-36 index into the objects table.
function resolve(objs, value, depth) {
  if (depth > 12) return null;
  if (Array.isArray(value)) return value.map(function (v) { return deref(objs, v, depth + 1); });
  if (value && typeof value === "object") {
    var out = {};
    for (var k in value) out[k] = deref(objs, value[k], depth + 1);
    return out;
  }
  return value;
}

function deref(objs, ref, depth) {
  if (typeof ref !== "string") return ref;
  var key = ref.split(" ")[0].replace(/^[\u0001\u0012]+/, "");
  if (!/^[0-9a-z]+$/.test(key)) return ref;
  var index = parseInt(key, 36);
  if (isNaN(index) || index >= objs.length) return ref;
  return resolve(objs, objs[index], depth);
}

function records(objs, keys) {
  var out = [];
  for (var i = 0; i < objs.length; i++) {
    var item = objs[i];
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    var ok = true;
    for (var j = 0; j < keys.length; j++) if (!(keys[j] in item)) { ok = false; break; }
    if (ok) out.push(resolve(objs, item, 0));
  }
  return out;
}

function str(v) { return v === null || v === undefined || v === "" || v === "null" ? null : String(v); }
function int(v) { var n = parseInt(v, 10); return isNaN(n) ? null : n; }

// Episode number -> page path, remembered between calls.
function paths(showId) { var saved = miru.cacheGet("paths:" + showId); return saved ? JSON.parse(saved) : {}; }

function learn(showId, objs) {
  var known = paths(showId);
  records(objs, ["epPath", "ep_index"]).forEach(function (r) {
    var n = int(r.ep_index);
    if (n !== null && str(r.ani_id) === showId && r.epPath && !known[n]) known[n] = r.epPath;
  });
  miru.cacheSet("paths:" + showId, JSON.stringify(known));
  return known;
}

function episodeUrl(showId, number) {
  var known = paths(showId);
  if (!Object.keys(known).length) known = learn(showId, objects(page(BASE + "/title/" + showId)));
  var visited = {};
  for (var step = 0; step < 30; step++) {
    if (known[number]) return BASE + known[number];
    var nearest = null;
    Object.keys(known).forEach(function (k) {
      if (visited[k]) return;
      if (nearest === null || Math.abs(k - number) < Math.abs(nearest - number)) nearest = k;
    });
    if (nearest === null) break;
    visited[nearest] = true;
    var before = Object.keys(known).length;
    known = learn(showId, objects(page(BASE + known[nearest])));
    if (Object.keys(known).length === before && Object.keys(visited).length > 3) break;
  }
  throw new Error("xanime has no episode " + number + ".");
}

function skip(range) {
  if (!range || typeof range !== "object") return null;
  var start = parseFloat(range.start), end = parseFloat(range.end);
  return !isNaN(start) && !isNaN(end) && end > start ? { start: start, end: end } : null;
}

// Each language comes as .ass and .vtt; keep the .vtt (or the .ass when it's alone).
function subtitles(list) {
  var raw = (list || []).map(function (t) {
    if (!t || !t.trackPath) return null;
    var local = String(t.local || "");
    if (t.kind === "thumbnails" || local.indexOf("thumbnails") >= 0) return null;
    var base = local.replace(/\.[^.]*$/, "");
    var parts = base.split("-");
    var stem = parts.length > 2 ? parts.slice(2).join("-") : parts[parts.length - 1];
    var tag = base.substring(base.lastIndexOf("_") + 1);
    return { path: t.trackPath, label: str(t.label) || stem, lang: LANGUAGES[tag] || (tag.length === 2 ? tag : null),
      isDefault: t["default"] === true, stem: stem, ass: /\.ass$/.test(local) };
  }).filter(Boolean);
  var plain = {}, labels = {}, defaultStem = null;
  raw.forEach(function (r) { if (!r.ass) plain[r.stem] = true; else labels[r.stem] = r.label; if (r.isDefault && defaultStem === null) defaultStem = r.stem; });
  return raw.filter(function (r) { return !(r.ass && plain[r.stem]); }).map(function (r) {
    return { url: r.path, label: labels[r.stem] || r.label, lang: r.lang, isDefault: r.stem === defaultStem };
  });
}

var source = {
  search: function (query) {
    var objs = objects(page(BASE + "/search?word=" + miru.encode(query)));
    var found = records(objs, ["reqWord", "items"])[0];
    if (!found || !Array.isArray(found.items)) return [];
    return found.items.map(function (item) {
      var r = (item && item.data) || item;
      if (!r || !str(r.ani_id) || r.is_hentai === true) return null;
      var cover = str(r.urlCover600) || str(r.urlCoverOri);
      return {
        id: str(r.ani_id),
        title: str(r.info_title) || "Unknown",
        image: cover ? (cover.charAt(0) === "/" ? BASE + cover : cover) : null,
        count: int(r.ep_total) || int(r.ep_up_index),
        anilistId: int(r.al_id),
        detail: str(r.info_meta_year),
      };
    }).filter(Boolean);
  },

  episodes: function (showId) {
    var objs = objects(page(BASE + "/title/" + showId));
    var known = learn(showId, objs);
    var show = records(objs, ["aniPath", "ani_id"]).filter(function (r) { return str(r.ani_id) === showId; })[0];
    var max = 0;
    Object.keys(known).forEach(function (k) { if (+k > max) max = +k; });
    var total = Math.max((show && int(show.ep_up_index)) || 0, max);
    var out = [];
    for (var n = 1; n <= total; n++) out.push({ id: showId + "-" + n, number: n });
    return out;
  },

  streams: function (showId, episode) {
    var objs = objects(page(episodeUrl(showId, Math.round(episode.number))));
    var src = records(objs, ["souPath", "src_type"]).filter(function (r) { return r.souPath; })[0];
    // Only the page's default source comes as plain data; dub-only episodes don't count.
    if (!src || (src.src_type !== "sub" && src.src_type !== "uncs")) return [];
    var skips = records(objs, ["intro", "outro"]).filter(function (r) { return r.intro && typeof r.intro === "object"; })[0];
    return [{
      server: str(src.src_name) || "xanime",
      url: src.souPath,
      isHls: true,
      tracks: subtitles(src.track),
      intro: skip(skips && skips.intro),
      outro: skip(skips && skips.outro),
    }];
  },
};
