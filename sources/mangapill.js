// MangaPill (mangapill.com): plain HTML. Images need MangaPill as the Referer.
var BASE = "https://mangapill.com";
var REFERER = { "Referer": BASE + "/" };

var source = {
  search: function (query) {
    var html = miru.get(BASE + "/search?q=" + miru.encode(query));
    var out = [];
    var re = /<a href="\/manga\/(\d+\/[^"]+)" class="relative block">[\s\S]*?data-src="([^"]+)"[\s\S]*?<div class="mt-3 font-black[^"]*">([\s\S]*?)<\/div>([\s\S]*?)<\/a>([\s\S]*?)(?=<a href="\/manga\/\d+\/[^"]+" class="relative block">|<\/main>|$)/g;
    var m;
    while ((m = re.exec(html)) !== null) {
      var alt = m[4].match(/<div class="text-xs text-secondary[^"]*">([\s\S]*?)<\/div>/);
      var labels = [], lre = /<div class="text-xs leading-5[^"]*">([\s\S]*?)<\/div>/g, l;
      while ((l = lre.exec(m[5])) !== null) labels.push(miru.text(l[1]));
      var detail = labels.slice(0, 3).join(" · ");
      if (/novel/i.test(detail)) continue;
      out.push({
        id: m[1],
        title: miru.text(m[3]),
        altTitles: alt && miru.text(alt[1]) ? [miru.text(alt[1])] : [],
        image: m[2],
        detail: detail || null,
      });
    }
    return out;
  },

  chapters: function (mangaId) {
    var html = miru.get(BASE + "/manga/" + mangaId);
    var seen = {}, out = [], re = /href="\/chapters\/([^"]+)"[^>]*>([^<]+)<\/a>/g, m;
    while ((m = re.exec(html)) !== null) {
      var num = miru.text(m[2]).match(/(\d+(?:\.\d+)?)/);
      if (!num) continue;
      var n = parseFloat(num[1]);
      if (seen[n]) continue;
      seen[n] = true;
      out.push({ id: m[1], number: n });
    }
    return out.sort(function (a, b) { return b.number - a.number; });
  },

  pages: function (chapter) {
    var html = miru.get(BASE + "/chapters/" + chapter.id);
    var out = [], re = /<img class="js-page" data-src="([^"]+)"/g, m;
    while ((m = re.exec(html)) !== null) out.push({ url: m[1], headers: REFERER });
    return out;
  },
};
