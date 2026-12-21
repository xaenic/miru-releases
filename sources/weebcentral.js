// Weeb Central (weebcentral.com): plain server-rendered HTML, big library including official rips.
var BASE = "https://weebcentral.com";

function seriesSearch(query) {
  return BASE + "/search/data?text=" + miru.encode(query) +
    "&sort=Best%20Match&order=Descending&official=Any&anime=Any&adult=False&display_mode=Full%20Display";
}

var source = {
  search: function (query) {
    var html = miru.get(seriesSearch(query));
    var out = [], seen = {};
    var re = /href="https:\/\/weebcentral\.com\/series\/([A-Z0-9]+\/[^"]*)"[\s\S]*?<img src="([^"]+)" alt="([^"]*?) cover"/g, m;
    while ((m = re.exec(html)) !== null) {
      var key = m[1].split("/")[0];
      if (seen[key]) continue;
      seen[key] = true;
      out.push({ id: m[1], title: miru.text(m[3]), altTitles: [], image: m[2], detail: null });
    }
    return out;
  },

  chapters: function (seriesId) {
    var key = seriesId.split("/")[0];
    var html = miru.get(BASE + "/series/" + key + "/full-chapter-list");
    var out = [], seen = {};
    var re = /href="\/chapters\/([A-Z0-9]+)"[\s\S]*?<span class="">([^<]+)<\/span>/g, m;
    while ((m = re.exec(html)) !== null) {
      var num = m[2].match(/(\d+(?:\.\d+)?)/);
      if (!num) continue;
      var n = parseFloat(num[1]);
      if (seen[n]) continue;
      seen[n] = true;
      out.push({ id: m[1], number: n });
    }
    return out.sort(function (a, b) { return b.number - a.number; });
  },

  pages: function (chapter) {
    var html = miru.get(BASE + "/chapters/" + chapter.id + "/images?is_prev=False&current_page=1&reading_style=long_strip",
      { "Referer": BASE + "/chapters/" + chapter.id });
    var out = [], re = /<img\s+src="([^"]+)"[^>]*?alt="Page \d+"/g, m;
    while ((m = re.exec(html)) !== null) out.push({ url: m[1], headers: { "Referer": BASE + "/" } });
    return out;
  },
};
