// AnimeGG (animegg.org): plain HTML. Its own player (/embed/<id>) lists MP4 files; /play/…
// redirects to the video host, which wants AnimeGG as the Referer.
var BASE = "https://www.animegg.org";
var REFERER = { "Referer": BASE + "/" };

function first(re, text) { var m = text.match(re); return m ? m[1] : null; }
function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

var source = {
  search: function (query) {
    var html = miru.get(BASE + "/search/?q=" + miru.encode(query));
    var out = [], re = /<a href="\/series\/([^"\/?#]+)" class="mse">([\s\S]*?)<\/a>/g, m;
    while ((m = re.exec(html)) !== null) {
      var slug = m[1], body = m[2];
      var alt = first(/Alt Titles\s*:\s*([\s\S]*?)<\/div>/, body);
      var title = first(/<h2>([\s\S]*?)<\/h2>/, body);
      var count = first(/Episodes:\s*(\d+)/, body);
      out.push({
        id: slug,
        title: title ? miru.text(title) : slug.replace(/-/g, " "),
        altTitles: alt ? miru.text(alt).split(";").map(function (s) { return s.trim(); }).filter(Boolean) : [],
        image: first(/<img src="([^"]+)"/, body),
        count: count ? parseInt(count, 10) : null,
      });
    }
    return out;
  },

  episodes: function (showId) {
    var html = miru.get(BASE + "/series/" + miru.encode(showId));
    var seen = {}, out = [], re = /href="\/([a-z0-9][a-z0-9-]*-episode-(\d+))"/g, m;
    while ((m = re.exec(html)) !== null) {
      var n = parseInt(m[2], 10);
      if (seen[n]) continue;
      seen[n] = true;
      out.push({ id: m[1], number: n });
    }
    return out.sort(function (a, b) { return a.number - b.number; });
  },

  streams: function (showId, episode) {
    var html = miru.get(BASE + "/" + episode.id);
    var embeds = [], re = /<a href="#((subbed|dubbed|raw)-[^"]+)"[^>]*data-id='(\d+)'/g, m;
    while ((m = re.exec(html)) !== null) {
      if (m[2] !== "subbed") continue;
      // Only AnimeGG's own player has direct files; other mirrors are third-party embeds.
      var own = new RegExp('id="' + escapeRe(m[1]) + '"[^>]*>\\s*<iframe src="(/embed/[^"]+)"');
      if (own.test(html) && embeds.indexOf(m[3]) < 0) embeds.push(m[3]);
    }
    var streams = [];
    embeds.forEach(function (embed) {
      var embedUrl = BASE + "/embed/" + embed;
      var player = miru.get(embedUrl, REFERER);
      var files = [], fre = /\{\s*file:\s*"([^"]+)"\s*,\s*label:\s*"([^"]*)"/g, f;
      while ((f = fre.exec(player)) !== null) files.push({ file: f[1], label: f[2], q: parseFloat((f[2].match(/\d+/) || ["0"])[0]) });
      files.sort(function (a, b) { return b.q - a.q; });
      files.slice(0, 2).forEach(function (q) {
        var play = q.file.indexOf("http") === 0 ? q.file : BASE + q.file;
        try {
          // Keep the final address on the video host.
          var final = miru.finalUrl(play, { "Referer": embedUrl });
          streams.push({ server: "AnimeGG " + q.label, url: final, isHls: false, headers: REFERER });
        } catch (e) { /* this quality is down; try the next */ }
      });
    });
    return streams;
  },
};
