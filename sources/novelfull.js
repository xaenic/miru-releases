// NovelFull (novelfull.com): light and web novels as plain HTML text.
var BASE = "https://novelfull.com";

function clean(html) {
  return miru.text(html.replace(/<br\s*\/?>/gi, "\n")).replace(/\u00a0/g, " ").trim();
}

var source = {
  search: function (query) {
    var html = miru.get(BASE + "/search?keyword=" + miru.encode(query));
    var out = [];
    var rows = html.split('<div class="row">');
    for (var i = 1; i < rows.length; i++) {
      var row = rows[i];
      var link = row.match(/<h3 class="truyen-title">[\s\S]*?<a\s+href="\/([^"]+)\.html" title="([^"]*)"/);
      if (!link) continue;
      var cover = row.match(/<img src="([^"]+)" class="cover"/);
      var author = row.match(/<span class="author">[\s\S]*?<\/span>\s*([^<]+)/);
      out.push({
        id: link[1],
        // "Overlord (LN)" / "Slime (WN)": the tag would spoil title matching.
        title: miru.text(link[2]).replace(/\s*\((?:LN|WN|Web Novel|Light Novel)\)\s*$/i, ""),
        altTitles: [],
        image: cover ? BASE + cover[1] : null,
        detail: author ? author[1].trim() : null,
      });
    }
    return out;
  },

  chapters: function (novelId) {
    var page = miru.get(BASE + "/" + novelId + ".html");
    var nid = page.match(/data-novel-id="(\d+)"/);
    if (!nid) return [];
    // The chapter picker lists every chapter, oldest first.
    var html = miru.get(BASE + "/ajax-chapter-option?novelId=" + nid[1]);
    var out = [], seen = {};
    var re = /<option value="\/([^"]+)\.html"[^>]*>([^<]*)/g, m, order = 0;
    while ((m = re.exec(html)) !== null) {
      order++;
      var name = miru.text(m[2]);
      var num = name.match(/Chapter\s*(\d+(?:\.\d+)?)/i);
      var n = num ? parseFloat(num[1]) : order;
      if (seen[n]) continue;
      seen[n] = true;
      var title = name.replace(/^Chapter\s*\d+(?:\.\d+)?\s*[-:–]?\s*/i, "");
      out.push({ id: m[1], number: n, title: title || null });
    }
    out.reverse(); // newest first, like the manga sources
    return out;
  },

  pages: function () { return []; },

  text: function (chapter) {
    var html = miru.get(BASE + "/" + chapter.id + ".html");
    var start = html.indexOf('id="chapter-content"');
    if (start < 0) return [];
    var body = html.substring(start);
    var end = body.indexOf('<hr class="chapter-end"');
    if (end > 0) body = body.substring(0, end);
    var out = [], re = /<p[^>]*>([\s\S]*?)<\/p>/g, m;
    while ((m = re.exec(body)) !== null) {
      var t = clean(m[1]);
      if (t && !/^Translator:|^Editor:|novelfull/i.test(t)) out.push(t);
    }
    return out;
  },
};
