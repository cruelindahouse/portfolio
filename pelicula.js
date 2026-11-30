    (function () {
      "use strict";
      var film = document.getElementById("film");
      var track = document.getElementById("track");
      if (!film || !track) return;
      var chs = document.querySelectorAll(".ch");
      var poster = document.querySelector(".poster");
      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      var target = 0, shown = 0, dur = 0;

      if (reduce) {
        film.remove();
        chs.forEach(function (c) { c.setAttribute("data-on", "true"); });
        return;
      }

      function progress() {
        var r = track.getBoundingClientRect();
        var total = r.height - window.innerHeight;
        return total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0;
      }
      function chapters(p) {
        var edges = [0.15, 0.62, 0.85];
        var idx = 0;
        while (idx < edges.length && p >= edges[idx]) idx++;
        chs.forEach(function (c, i) {
          c.setAttribute("data-on", i === idx ? "true" : "false");
          c.setAttribute("aria-hidden", i === idx ? "false" : "true");
        });
      }
      // Preserve the base film engine: scroll seeks directly, with a light rAF smoothing pass.
      function seek(p) {
        if (!dur) return;
        var t = p * (dur - 0.05);
        if (Math.abs(film.currentTime - t) > 0.02) {
          try { film.currentTime = t; } catch (e) { /* Keep the poster if media is not ready. */ }
        }
      }
      function update() {
        target = progress();
        chapters(target);
        seek(target);
      }
      function smooth() {
        shown += (target - shown) * 0.25;
        if (Math.abs(target - shown) > 0.0005) seek(shown);
        requestAnimationFrame(smooth);
      }
      function ready() { dur = film.duration || 0; film.pause(); update(); }
      // Avoid a second, static house showing through the lightened film.
      function showFilm() { if (poster) poster.style.visibility = "hidden"; }
      film.addEventListener("loadeddata", showFilm, { once: true });
      film.addEventListener("error", function () {
        if (poster) poster.style.visibility = "visible";
        film.style.visibility = "hidden";
      });
      if (film.readyState >= 2) showFilm();
      if (film.readyState >= 1) ready();
      else film.addEventListener("loadedmetadata", ready, { once: true });
      // iOS Safari loads and paints nothing until the video has played once. The film is muted and has no
      // audio track, so WebKit (iOS 10+) lets play() run without a tap; play, then pause, then scroll seeks.
      // If play() is refused anyway, the first tap or click tries again.
      var primed = false;
      function prime() {
        if (primed) return;
        var p;
        try { p = film.play(); } catch (e) { return; }
        function done() { primed = true; film.pause(); if (!dur) ready(); else update(); }
        if (p && p.then) p.then(done).catch(function () { /* wait for a tap */ });
        else done();
      }
      window.addEventListener("touchend", prime, { passive: true });
      window.addEventListener("click", prime);
      window.addEventListener("scroll", update, { passive: true });
      window.addEventListener("resize", update);
      update();
      prime();
      requestAnimationFrame(smooth);
    })();

    (function () {
      "use strict";
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      var title = document.querySelector(".ch:first-child");
      if (title) {
        title.querySelectorAll(".word").forEach(function (word, i) {
          word.style.setProperty("--word-delay", (i * 70) + "ms");
        });
        title.style.setProperty("--subtitle-delay", "500ms");
        title.classList.add("title-motion");
      }
      if (!("IntersectionObserver" in window)) return;
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.25) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.25 });
      document.querySelectorAll(".proof-photo").forEach(function (photo) {
        photo.classList.add("reveal");
        observer.observe(photo);
      });
    })();
