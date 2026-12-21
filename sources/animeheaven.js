// AnimeHeaven: the episode link sets a selection cookie before opening the shared player page.
var BASE = "https://animeheaven.me/";
var PLAYER_HEADERS = { "Referer": BASE + "gate.php", "Origin": "https://animeheaven.me", "User-Agent": miru.browserUA };

var source = {
  search: function (query) {
    var html = miru.get(BASE + "search.php?s=" + miru.encode(query.replace(/[‘’]/g, "'")));
    var cards = /<a\s+href=['"]anime\.php\?([a-z0-9]+)['"]>\s*<img\b[^>]*\bsrc=['"](image\.php\?[a-z0-9]+)['"][^>]*\balt=['"]([^'"]+)['"]/gi;
    var out = [], card;
    while ((card = cards.exec(html)) !== null) {
      out.push({ id: card[1], title: miru.text(card[3]), image: BASE + card[2] });
    }
    return out;
  },

  episodes: function (showId) {
    if (!/^[a-z0-9]+$/i.test(showId)) return [];
    var html = miru.get(BASE + "anime.php?" + showId);
    var links = /<a\b[^>]*\bonclick='gatea\(\s*"([a-f0-9]{32})"\s*\)'[^>]*>/gi;
    var out = [], seen = {}, link;
    while ((link = links.exec(html)) !== null) {
      var end = html.indexOf("</a>", links.lastIndex);
      if (end < 0) break;
      var label = html.substring(links.lastIndex, end).match(/class\s*=\s*['"]\s*watch2(?:\s[^'"]*)?['"]\s*>\s*(\d+(?:\.\d+)?)\s*</i);
      if (!label) continue;
      var number = Number(label[1]);
      if (seen[number]) continue;
      seen[number] = true;
      out.push({ id: link[1], number: number });
    }
    return out.sort(function (a, b) { return a.number - b.number; });
  },

  streams: function (showId, episode) {
    if (!/^[a-z0-9]+$/i.test(showId) || !/^[a-f0-9]{32}$/i.test(episode.id)) return [];
    var html = miru.get(BASE + "gate.php", {
      "Referer": BASE + "anime.php?" + showId,
      "Cookie": "key=" + episode.id,
    });
    var player = html.match(/<video\b[^>]*\bid=['"]vid['"][^>]*>([\s\S]*?)<\/video>/i);
    if (!player) return [];
    var mp4 = player[1].match(/<source\b[^>]*\bsrc=['"](https:\/\/[a-z0-9]+\.animeheaven\.me\/video\.mp4\?[^'"]+)['"]/i);
    if (!mp4) return [];
    return [{ server: "AnimeHeaven", url: mp4[1].replace(/&amp;/g, "&"), isHls: false, headers: PLAYER_HEADERS }];
  },
};
