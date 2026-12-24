// Miruro: the site's SvelteKit pages also answer as `__data.json` (newline-delimited JSON in
// SvelteKit's "devalue" layout: each value is an index into one flat array). Plain JSON, no crypto.
var BASE = "https://miruro.cx";
var HEADERS = { "User-Agent": miru.browserUA, "Accept": "application/json" };
// Mirrors of one provider carry the same video; two are plenty to switch between.
var MIRRORS = 2;
// "hop" lists playlists whose segments answer 403 outside the site; "bun" only has iframe embeds.
var SKIP_PROVIDERS = { hop: true, bun: true };

// Rebuilds one devalue array into plain values (negative indexes are special constants).
function unflatten(flat) {
  var done = {};
  function value(index) {
    if (index < 0) return index === -3 ? NaN : index === -6 ? 0 : undefined;
    if (Object.prototype.hasOwnProperty.call(done, index)) return done[index];
    var raw = flat[index];
    if (raw === null || typeof raw !== "object") return (done[index] = raw);
    var out;
    if (Array.isArray(raw)) {
      if (typeof raw[0] === "string") return (done[index] = null); // Date, Map, Promise…: not needed
      out = done[index] = [];
      for (var i = 0; i < raw.length; i++) out.push(value(raw[i]));
      return out;
    }
    out = done[index] = {};
    for (var key in raw) out[key] = value(raw[key]);
    return out;
  }
  return value(0);
}

// Fetches a page's data: { nodes: [...], chunks: { id: value } }, following SvelteKit redirects.
function pageData(path) {
  for (var hop = 0; hop < 3; hop++) {
    var cut = path.indexOf("?");
    var url = BASE + (cut < 0 ? path + "/__data.json" : path.substring(0, cut) + "/__data.json" + path.substring(cut));
    var text = miru.get(url, HEADERS);
    var result = { nodes: [], chunks: {} }, redirect = null;
    text.split("\n").forEach(function (line) {
      if (!line.trim()) return;
      var part = JSON.parse(line);
      if (part.type === "redirect") redirect = part.location;
      else if (part.type === "data") result.nodes = (part.nodes || []).map(function (n) { return n && n.data ? unflatten(n.data) : null; });
      else if (part.type === "chunk") result.chunks[part.id] = unflatten(part.data);
    });
    if (!redirect) { result.path = path; return result; }
    path = redirect;
  }
  throw new Error("Miruro redirected too often.");
}

function findIn(data, test) {
  for (var i = data.nodes.length - 1; i >= 0; i--) if (data.nodes[i] && test(data.nodes[i])) return data.nodes[i];
  for (var id in data.chunks) if (data.chunks[id] && test(data.chunks[id])) return data.chunks[id];
  return null;
}

function validId(id) { return /^[A-Za-z0-9_-]{8,64}$/.test(id); }

// The watch page for one episode; the canonical slug is remembered to skip the redirect next time.
function watchData(showId, number) {
  var slug = miru.cacheGet("slug:" + showId) || "x";
  var data = pageData("/watch/" + showId + "/" + slug + "?ep=" + encodeURIComponent(number));
  var final = (data.path || "").match(/^\/watch\/[^\/]+\/([^\/?#]+)/);
  if (final && final[1] !== slug) miru.cacheSet("slug:" + showId, final[1]);
  return data;
}

function shortServer(provider, index) {
  return provider.charAt(0).toUpperCase() + provider.substring(1) + " " + (index + 1);
}

function skip(times, kind) {
  for (var i = 0; times && i < times.length; i++) {
    var t = times[i];
    if (t && t.kind === kind && typeof t.start === "number" && typeof t.end === "number" && t.end > t.start) return { start: t.start, end: t.end };
  }
  return null;
}

// English subtitles of one provider. Some hosts serve ASS behind a .jpeg name: a "#.ass" hint
// (never sent to the server) tells the player which parser to use.
function englishTracks(provider, headers, forcedOnly) {
  var list = (provider.subtitles || []).filter(function (s) {
    return s && s.file && /^en/i.test(s.language || s.label || "") && (!forcedOnly || /forced/i.test(s.label || ""));
  });
  if (!list.length) return [];
  var ass = false;
  if (!/\.(vtt|srt|ass|ssa)(\?|$)/i.test(list[0].file)) {
    try { ass = /^﻿?\s*\[Script Info\]/i.test(miru.get(list[0].file, headers).substring(0, 200)); } catch (e) {}
  }
  var hasDefault = list.some(function (s) { return s.default && !/forced/i.test(s.label || ""); });
  return list.slice(0, 6).map(function (s, i) {
    var forced = /forced/i.test(s.label || "");
    return {
      url: s.file + (ass ? "#.ass" : ""),
      label: s.label || "English",
      lang: "en",
      isDefault: !forced && (hasDefault ? !!s.default : i === 0),
    };
  });
}

var source = {
  search: function (query) {
    var data = pageData("/search?q=" + miru.encode(query));
    var page = findIn(data, function (v) { return Array.isArray(v.items); });
    if (!page) return [];
    return page.items.filter(function (item) { return item && validId(item.id); }).map(function (item) {
      var t = item.title || {};
      var anilist = item.external_ids && item.external_ids.anilist && Number(item.external_ids.anilist[0]);
      var counts = item.episode_counts || {};
      var alt = [t.romaji, t.native].filter(function (name) { return name && name !== (t.english || t.romaji); });
      return {
        id: item.id,
        title: t.english || t.romaji || t.native || "",
        altTitles: alt,
        image: item.cover_url || null,
        count: counts.sub || item.episode_count || null,
        anilistId: anilist || null,
        detail: [item.format, item.season_year].filter(Boolean).join(" · ") || null,
      };
    });
  },

  episodes: function (showId) {
    if (!validId(showId)) return [];
    var data = watchData(showId, 1);
    var list = findIn(data, function (v) { return Array.isArray(v.episodes) && "currentEpisode" in v; });
    var media = findIn(data, function (v) { return v.media && v.media.id === showId; });
    var counts = media && media.media.episodeCounts;
    var limit = counts && typeof counts.sub === "number" && counts.sub > 0 ? counts.sub : Infinity;
    var out = [], seen = {};
    (list ? list.episodes : []).forEach(function (ep) {
      var number = ep && Number(ep.number);
      if (!isFinite(number) || number <= 0 || number > limit || seen[number]) return;
      seen[number] = true;
      out.push({ id: String(ep.number), number: number, title: ep.title || null });
    });
    return out.sort(function (a, b) { return a.number - b.number; });
  },

  // Soft-subbed servers first, then hardsubbed ones; dubbed copies come last.
  streams: function (showId, episode) {
    if (!validId(showId) || !/^\d+(\.\d+)?$/.test(String(episode.id))) return [];
    var data = watchData(showId, episode.id);
    var page = findIn(data, function (v) { return Array.isArray(v.tracks); });
    if (!page) return [];
    var order = page.providerOrder || [];
    var byKind = {};
    page.tracks.forEach(function (t) { if (t && t.track) byKind[t.track] = t.providers || []; });
    var kinds = [["ssub", ""], ["sub", " · Hardsub"], ["dub", " · Dub"]];
    var out = [], subbed = 0;
    kinds.forEach(function (kind) {
      var providers = (byKind[kind[0]] || []).slice().sort(function (a, b) {
        var x = order.indexOf(a.provider), y = order.indexOf(b.provider);
        return (x < 0 ? 99 : x) - (y < 0 ? 99 : y);
      });
      providers.forEach(function (provider) {
        if (!provider || SKIP_PROVIDERS[provider.provider]) return;
        var tracks = null, n = 0;
        (provider.servers || []).forEach(function (server) {
          var stream = (server.streams || []).filter(function (s) { return s && /^https:\/\//.test(s.url || ""); })[0];
          if (!stream || n >= MIRRORS) return;
          var headers = { "User-Agent": miru.browserUA };
          var h = server.headers || {};
          if (h.Referer) headers.Referer = h.Referer;
          if (h.Origin) headers.Origin = h.Origin;
          if (tracks === null) tracks = englishTracks(provider, headers, kind[0] === "dub");
          out.push({
            server: shortServer(provider.provider, n++) + kind[1],
            url: stream.url,
            isHls: stream.format === "hls" || /\.m3u8(\?|$)/i.test(stream.url),
            headers: headers,
            tracks: kind[0] === "sub" ? [] : tracks,
            intro: skip(provider.skipTimes, "intro"),
            outro: skip(provider.skipTimes, "outro"),
          });
          if (kind[0] !== "dub") subbed++;
        });
      });
    });
    return subbed ? out : [];
  },
};
