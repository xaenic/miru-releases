// MangaDex: the official public API. It asks apps to send their own name, not a browser's.
var API = "https://api.mangadex.org";
var HEADERS = { "User-Agent": miru.appUA, "Accept": "application/json" };
var IMAGE_HEADERS = { "User-Agent": miru.appUA };
// 18+ titles only when the user turned them on (miru.adult is missing in older apps: safe only).
function ratings() {
    var all = "contentRating[]=safe&contentRating[]=suggestive";
    if (typeof miru.adult === "function" && miru.adult()) all += "&contentRating[]=erotica&contentRating[]=pornographic";
    return all;
}

function api(path) { return JSON.parse(miru.get(API + path, HEADERS)); }

function localized(map) {
  if (!map) return null;
  if (map.en) return map.en;
  if (map["ja-ro"]) return map["ja-ro"];
  if (map["ko-ro"]) return map["ko-ro"];
  for (var k in map) if (map[k]) return map[k];
  return null;
}

function related(item, type) {
  return (item.relationships || []).filter(function (r) { return r.type === type; })[0];
}

var source = {
  search: function (query) {
    var data = api("/manga?title=" + miru.encode(query) + "&limit=20&includes[]=cover_art&" + ratings() + "&order[relevance]=desc");
    return (data.data || []).map(function (manga) {
      var a = manga.attributes;
      if (!manga.id || !a) return null;
      var alt = (a.altTitles || []).map(localized).filter(Boolean);
      var cover = related(manga, "cover_art");
      var file = cover && cover.attributes && cover.attributes.fileName;
      var last = parseFloat(a.lastChapter);
      var al = a.links && a.links.al ? parseInt(a.links.al, 10) : NaN;
      return {
        id: manga.id,
        title: localized(a.title) || alt[0] || "Untitled",
        altTitles: alt,
        image: file ? "https://uploads.mangadex.org/covers/" + manga.id + "/" + file + ".256.jpg" : null,
        count: isNaN(last) ? null : Math.floor(last),
        anilistId: isNaN(al) ? null : al,
        detail: a.year ? String(a.year) : null,
      };
    }).filter(Boolean);
  },

  chapters: function (mangaId) {
    var all = [], offset = 0;
    while (offset < 5000) {
      var data = api("/manga/" + mangaId + "/feed?translatedLanguage[]=en&limit=500&offset=" + offset +
        "&order[chapter]=desc&includes[]=scanlation_group&includeExternalUrl=0&includeEmptyPages=0&" + ratings());
      var list = data.data || [];
      list.forEach(function (c) {
        var a = c.attributes || {};
        var group = related(c, "scanlation_group");
        var n = parseFloat(a.chapter);
        all.push({ id: c.id, number: isNaN(n) ? 0 : n, title: a.title || null, group: (group && group.attributes && group.attributes.name) || null });
      });
      offset += 500;
      if (!list.length || offset >= (data.total || 0)) break;
    }
    // Several groups may translate the same chapter: keep one of each.
    var seen = {};
    return all.filter(function (c) { if (seen[c.number]) return false; seen[c.number] = true; return true; })
      .sort(function (a, b) { return b.number - a.number; });
  },

  pages: function (chapter) {
    var data = api("/at-home/server/" + chapter.id);
    if (!data.baseUrl || !data.chapter) return [];
    return (data.chapter.data || []).map(function (file) {
      return { url: data.baseUrl + "/data/" + data.chapter.hash + "/" + file, headers: IMAGE_HEADERS };
    });
  },
};
