// MangaKatana (mangakatana.com): plain HTML. A search with one match opens that manga's page.
var BASE = "https://mangakatana.com";

var source = {
  search: function (query) {
    var html = miru.get(BASE + "/?search=" + miru.encode(query) + "&search_by=book_name");
    var out = [];
    var parts = html.split('<div class="item" data-genre=');
    for (var i = 1; i < parts.length; i++) {
      var part = parts[i];
      var link = part.match(/<h3 class="title">\s*<a href="https:\/\/mangakatana\.com\/manga\/([^"\/]+)"[^>]*>([\s\S]*?)<\/a>/);
      if (!link) continue;
      var cover = part.match(/<img src="([^"]+)" alt="\[Cover\]"/);
      var status = part.match(/<div class="status [^"]*">(?:<i[^>]*><\/i>)?\s*([^<]+)<\/div>/);
      var latest = part.match(/<span> - Update ([^<]+)<\/span>/);
      out.push({
        id: link[1],
        title: miru.text(link[2]),
        altTitles: [],
        image: cover ? cover[1] : null,
        detail: [status && miru.text(status[1]), latest && latest[1]].filter(function (x) { return x; }).join(" · ") || null,
      });
    }
    if (out.length === 0) {
      // Exactly one match: the site went straight to the manga page.
      var url = html.match(/<meta property="og:url" content="https:\/\/mangakatana\.com\/manga\/([^"\/]+)"/);
      var title = html.match(/<h1 class="heading">([^<]+)/);
      var image = html.match(/<meta property="og:image" content="([^"]+)"/);
      if (url && title) out.push({ id: url[1], title: miru.text(title[1]), altTitles: [], image: image ? image[1].replace(/\.avif$/, ".jpg") : null, detail: null });
    }
    return out;
  },

  chapters: function (mangaId) {
    var html = miru.get(BASE + "/manga/" + mangaId);
    var out = [], seen = {};
    // Only this manga's chapters: the page's sidebar lists other series' latest chapters too.
    var slug = String(mangaId).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    var re = new RegExp('<div class="chapter"><a href="https://mangakatana\\.com/manga/' + slug + '/(c[^"]+)">([^<]+)</a>', "g"), m;
    while ((m = re.exec(html)) !== null) {
      var num = m[2].match(/Chapter\s*(\d+(?:\.\d+)?)/i) || m[1].match(/c(\d+(?:\.\d+)?)/);
      if (!num) continue;
      var n = parseFloat(num[1]);
      if (seen[n]) continue;
      seen[n] = true;
      out.push({ id: mangaId + "/" + m[1], number: n, title: miru.text(m[2]) });
    }
    return out.sort(function (a, b) { return b.number - a.number; });
  },

  pages: function (chapter) {
    var html = miru.get(BASE + "/manga/" + chapter.id);
    // The page lists several image arrays; the real one is the longest (the others are decoys).
    var best = [], re = /var\s+\w+\s*=\s*\[([^\]]*)\]/g, m;
    while ((m = re.exec(html)) !== null) {
      var urls = m[1].match(/'(https:\/\/[^']+)'/g) || [];
      if (urls.length > best.length) best = urls;
    }
    // A chapter that isn't out yet shows a single "coming soon" picture.
    return best.map(function (u) { return u.slice(1, -1); })
      .filter(function (u) { return !/coming_soon/.test(u); })
      .map(function (u) { return { url: u, headers: { "Referer": BASE + "/" } }; });
  },
};
