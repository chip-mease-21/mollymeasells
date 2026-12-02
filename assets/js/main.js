/* Molly Measells — site behaviour */

(function () {
  "use strict";

  /* ---------- Markdown ----------
     Small self-contained renderer so field notes work even on slow
     connections with no CDN available. Handles headings, bold, italic,
     links, images, lists, quotes, code, rules, and paragraphs. */
  function escapeHtml(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function inline(s) {
    return s
      .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g,
        '<img src="$2" alt="$1" loading="lazy">')
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,
        '<a href="$2" target="_blank" rel="noopener">$1</a>')
      .replace(/\x60([^\x60]+)\x60/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>")
      .replace(/(^|[^_])_([^_\n]+)_/g, "$1<em>$2</em>");
  }

  function mdToHtml(src) {
    if (!src) { return ""; }
    var lines = escapeHtml(String(src).replace(/\r\n?/g, "\n")).split("\n");
    var out = [];
    var para = [];
    var list = null;
    var quote = [];

    function flushPara() {
      if (para.length) {
        out.push("<p>" + inline(para.join(" ")) + "</p>");
        para = [];
      }
    }
    function flushList() {
      if (list) { out.push("</" + list + ">"); list = null; }
    }
    function flushQuote() {
      if (quote.length) {
        out.push("<blockquote>" + inline(quote.join(" ")) + "</blockquote>");
        quote = [];
      }
    }
    function flushAll() { flushPara(); flushList(); flushQuote(); }

    lines.forEach(function (raw) {
      var line = raw.trim();

      if (!line) { flushAll(); return; }

      var h = line.match(/^(#{1,4})\s+(.*)$/);
      if (h) {
        flushAll();
        var lvl = Math.min(h[1].length + 2, 6);
        out.push("<h" + lvl + ">" + inline(h[2]) + "</h" + lvl + ">");
        return;
      }

      if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
        flushAll();
        out.push("<hr>");
        return;
      }

      var q = line.match(/^&gt;\s?(.*)$/);
      if (q) { flushPara(); flushList(); quote.push(q[1]); return; }

      var ul = line.match(/^[-*+]\s+(.*)$/);
      if (ul) {
        flushPara(); flushQuote();
        if (list !== "ul") { flushList(); out.push("<ul>"); list = "ul"; }
        out.push("<li>" + inline(ul[1]) + "</li>");
        return;
      }

      var ol = line.match(/^\d+[.)]\s+(.*)$/);
      if (ol) {
        flushPara(); flushQuote();
        if (list !== "ol") { flushList(); out.push("<ol>"); list = "ol"; }
        out.push("<li>" + inline(ol[1]) + "</li>");
        return;
      }

      flushList(); flushQuote();
      para.push(line);
    });

    flushAll();
    return out.join("");
  }

  /* ---------- Sticky nav border ---------- */
  var nav = document.querySelector(".nav");
  if (nav) {
    var onScroll = function () {
      nav.classList.toggle("is-stuck", window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ---------- Mobile menu ---------- */
  var toggle = document.querySelector(".nav__toggle");
  var links = document.querySelector(".nav__links");
  if (toggle && links) {
    toggle.addEventListener("click", function () {
      var open = links.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  /* ---------- Reveal on scroll ---------- */
  var risers = document.querySelectorAll(".rise");
  if (risers.length) {
    if (!("IntersectionObserver" in window)) {
      risers.forEach(function (el) { el.classList.add("is-in"); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        });
      }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
      risers.forEach(function (el) { io.observe(el); });
    }
  }

  /* ---------- The Passage ---------- */
  var passage = document.querySelector(".passage__rail");
  if (passage) {
    var fill = passage.querySelector(".passage__fill");
    var stops = passage.querySelectorAll(".passage__stop");
    var vertical = window.matchMedia("(max-width: 680px)").matches;

    var run = function () {
      window.setTimeout(function () {
        if (fill) {
          if (vertical) { fill.style.height = "71%"; }
          else { fill.style.width = "71%"; }
        }
        stops.forEach(function (s, i) {
          window.setTimeout(function () {
            if (i < 3) { s.classList.add("is-on"); }
          }, 500 + i * 700);
        });
      }, 350);
    };

    if ("IntersectionObserver" in window) {
      var pio = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { run(); pio.disconnect(); }
        });
      }, { threshold: 0.3 });
      pio.observe(passage);
    } else { run(); }
  }

  /* ---------- Tide (giving progress) ---------- */
  function paintTide(raised, goal) {
    var tide = document.querySelector(".tide");
    if (!tide) { return; }
    var pct = Math.max(0, Math.min(100, (raised / goal) * 100));

    var numEl = tide.querySelector("[data-tide-raised]");
    var metaEl = tide.querySelector("[data-tide-meta]");
    var water = tide.querySelector(".tide__water");

    if (numEl) {
      numEl.innerHTML =
        "$" + raised.toLocaleString() +
        " <span>of $" + goal.toLocaleString() + "</span>";
    }
    if (metaEl) {
      metaEl.textContent =
        Math.round(pct) + "% raised toward the full goal";
    }
    if (water) {
      window.setTimeout(function () {
        water.style.height = Math.max(pct, 4) + "%";
      }, 400);
    }
  }

  /* ---------- Load site content ---------- */
  fetch("/content/site.json", { cache: "no-store" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d) { return; }

      if (typeof d.raised === "number" && typeof d.goal === "number") {
        paintTide(d.raised, d.goal);
      }

      document.querySelectorAll("[data-substack]").forEach(function (a) {
        if (d.substack) { a.href = d.substack; }
      });
      document.querySelectorAll("[data-give]").forEach(function (a) {
        if (d.give) { a.href = d.give; }
      });
      document.querySelectorAll("[data-email]").forEach(function (a) {
        if (d.email) {
          a.href = "mailto:" + d.email;
          if (a.dataset.email === "text") { a.textContent = d.email; }
        }
      });
    })
    .catch(function () { /* fall back to markup defaults */ });

  /* ---------- Field notes ---------- */
  var notesHost = document.querySelector("[data-notes]");
  if (notesHost) {
    fetch("/content/notes.json", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var items = (d && d.notes) || [];
        if (!items.length) { return; }
        notesHost.innerHTML = "";
        // Newest first. A number in data-notes caps how many show (home page).
        var limit = parseInt(notesHost.getAttribute("data-notes"), 10);
        var list = items.slice().reverse();
        if (limit > 0) { list = list.slice(0, limit); }
        list.forEach(function (n) {
          var el = document.createElement("article");
          el.className = "note";
          var date = document.createElement("p");
          date.className = "note__date";
          date.textContent = n.date || "";
          var wrap = document.createElement("div");
          var t = document.createElement("h3");
          t.className = "note__t";
          t.textContent = n.title || "";
          var b = document.createElement("div");
          b.className = "note__b";
          b.innerHTML = mdToHtml(n.body || "");
          wrap.appendChild(t);
          wrap.appendChild(b);
          el.appendChild(date);
          el.appendChild(wrap);
          notesHost.appendChild(el);
        });
      })
      .catch(function () {});
  }

  /* ---------- Gallery ---------- */
  var galHost = document.querySelector("[data-gallery]");
  if (galHost) {
    fetch("/content/gallery.json", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var items = (d && d.photos) || [];
        if (!items.length) { return; }
        galHost.innerHTML = "";
        galHost.classList.add("gal");
        items.forEach(function (p) {
          if (!p.image) { return; }
          var fig = document.createElement("figure");
          fig.className = "gal__item";
          var img = document.createElement("img");
          img.src = p.image;
          img.alt = p.caption || "Photo from Molly's journey";
          img.loading = "lazy";
          fig.appendChild(img);
          if (p.caption) {
            var cap = document.createElement("figcaption");
            cap.className = "gal__cap";
            cap.textContent = p.caption;
            fig.appendChild(cap);
          }
          galHost.appendChild(fig);
        });
      })
      .catch(function () {});
  }

  /* ---------- Year ---------- */
  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });
})();
