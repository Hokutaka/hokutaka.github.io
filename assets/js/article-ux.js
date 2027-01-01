/* ==========================================================================
   Article Reading UX (Blog / Notes / Bookshelf)
   - Quiet 1-click Copy button on every code block
   - Collapsible Table of Contents when an article has 3+ headings
   - Subtle reading-time estimate appended to .post__meta
   ========================================================================== */
(function () {
  function initCodeCopy(body) {
    var pres = body.querySelectorAll("pre");
    pres.forEach(function (pre) {
      if (pre.parentElement && pre.parentElement.classList.contains("code-block")) return;
      var wrap = document.createElement("div");
      wrap.className = "code-block";
      pre.parentNode.insertBefore(wrap, pre);
      wrap.appendChild(pre);

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "code-copy-btn";
      btn.textContent = "Copy";
      btn.setAttribute("aria-label", "コードをコピー");

      var timer = null;
      btn.addEventListener("click", function () {
        var code = pre.querySelector("code");
        var text = (code ? code.innerText : pre.innerText) || "";
        var onSuccess = function () {
          btn.textContent = "Copied ✓";
          btn.classList.add("is-copied");
          clearTimeout(timer);
          timer = setTimeout(function () {
            btn.textContent = "Copy";
            btn.classList.remove("is-copied");
          }, 1600);
        };
        var fallbackCopy = function () {
          try {
            var ta = document.createElement("textarea");
            ta.value = text;
            ta.style.position = "fixed";
            ta.style.opacity = "0";
            document.body.appendChild(ta);
            ta.select();
            document.execCommand("copy");
            ta.remove();
            onSuccess();
          } catch (_) {}
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(onSuccess).catch(fallbackCopy);
        } else {
          fallbackCopy();
        }
      });

      wrap.appendChild(btn);
    });
  }

  function initToc(body) {
    var headings = Array.prototype.slice.call(body.querySelectorAll("h2, h3"));
    if (headings.length < 3) return;

    var usedIds = {};
    headings.forEach(function (h, i) {
      if (!h.id) {
        var base = "sec-" + (i + 1);
        var id = base;
        var n = 2;
        while (usedIds[id] || document.getElementById(id)) {
          id = base + "-" + n++;
        }
        h.id = id;
      }
      usedIds[h.id] = true;
    });

    var details = document.createElement("details");
    details.className = "post__toc";
    var summary = document.createElement("summary");
    summary.className = "post__toc-sum";
    summary.textContent = "目次 · " + headings.length + "項目";
    details.appendChild(summary);

    var list = document.createElement("ol");
    list.className = "post__toc-list";
    headings.forEach(function (h) {
      var li = document.createElement("li");
      if (h.tagName === "H3") li.className = "is-sub";
      var a = document.createElement("a");
      a.href = "#" + h.id;
      a.textContent = h.textContent.trim();
      li.appendChild(a);
      list.appendChild(li);
    });
    details.appendChild(list);

    var notice = body.querySelector(".post__notice");
    if (notice && notice.parentNode === body) {
      notice.insertAdjacentElement("afterend", details);
    } else {
      body.insertBefore(details, body.firstChild);
    }
  }

  function initReadingTime(body) {
    var meta = document.querySelector(".post__meta");
    if (!meta || meta.getAttribute("data-rt-done")) return;
    var text = (body.textContent || "").replace(/\s+/g, "");
    if (text.length < 180) return;
    var mins = Math.max(1, Math.round(text.length / 550));
    meta.setAttribute("data-rt-done", "1");
    var span = document.createElement("span");
    span.className = "post__rt";
    span.textContent = " · 約" + mins + "分";
    meta.appendChild(span);
  }

  document.addEventListener("DOMContentLoaded", function () {
    var body = document.querySelector(".post__body");
    if (!body) return;
    initCodeCopy(body);
    initToc(body);
    initReadingTime(body);
  });
})();
