    (function () {
      "use strict";
      var demo = document.getElementById("demo");
      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      var sample = [
        { item: "Dinner plates, set of 8", room: "Kitchen", qty: 1, note: "Packed in box K-1", by: "RULE", decision: "Packed in a box", reason: "Box rule: the box is the line." },
        { item: "Coffee maker", room: "Kitchen", qty: 1, note: "Smoke odor, cleaned and tested", by: "RULE", decision: "Clean", reason: "A dedicated cleaning line exists." },
        { item: "Sofa, 3-seat", room: "Living room", qty: 1, note: "Moved to storage", by: "RULE", decision: "Move and store", reason: "Furniture rule." },
        { item: "Books, about 40", room: "Living room", qty: 1, note: "Packed in box L-2", by: "RULE", decision: "Packed in a box", reason: "Box rule: the box is the line." },
        { item: "Table lamp", room: "Bedroom", qty: 1, note: "Wrapped, packed in box B-1", by: "RULE", decision: "Packed in a box", reason: "Box rule: the box is the line." },
        { item: "Framed photo, 16x20", room: "Living room", qty: 1, note: "Glass cracked by heat", by: "MODEL", decision: "Replace", reason: "Cracked glass does not clean. Confidence: medium." },
        { item: "Wool rug, 5x8", room: "Living room", qty: 1, note: "Soot on one edge", by: "MODEL", decision: "Clean", reason: "Soot on one edge, wool cleans. Confidence: medium." },
        { item: "Electric guitar", room: "Bedroom", qty: 1, note: "In its case, case smells of smoke", by: "MODEL", decision: "Waiting for a person", reason: "The case was never opened. Confidence: low." },
        { item: "Toy bin", room: "Bedroom", qty: 1, note: "Mixed plastic and plush", by: "MODEL", decision: "Waiting for a person", reason: "Plastic and plush in one bin. Confidence: low." },
        { item: "Packing labor", room: "All rooms", qty: 2, unit: "HR", note: "Packing crew, 2 h", by: "RULE", decision: "2.00 HR", reason: "Hours come from the note." }
      ];
      var rows = Array.from(demo.querySelectorAll(".demo-row"));
      var controls = demo.querySelector(".demo-controls");
      var gateTitle = demo.querySelector(".demo-gate-title");
      var outcomes = Array.from(controls.querySelectorAll("strong"));
      var status = demo.querySelector(".demo-status");
      var result = demo.querySelector(".demo-gate-result");
      var message = demo.querySelector(".demo-gate-message");
      var reasons = demo.querySelector(".demo-gate-reasons");
      var runButton = demo.querySelector(".demo-run");
      var breaks = Array.from(demo.querySelectorAll("[data-demo-break]"));
      // Every low-confidence line waits for a person before the gate runs.
      var people = [
        { line: 7, yes: ["Clean the case", "The person checked: it plays."], no: ["Replace", "The person checked: it does not play."] },
        { line: 8, yes: ["Clean the plastic, replace the plush", "The person checked: the plush smells."], no: ["Clean all of it", "The person checked: no smell."] }
      ];
      people.forEach(function (p) { p.box = rows[p.line].querySelector(".demo-person"); });
      var lines, started = false, running = false, answers = {}, activeBreak = null;
      var timer = null, nextTimer = null;
      var order = [0, 1, 2, 3, 4, 9, 5, 6, 7, 8];

      function makeLines() {
        return sample.map(function (line, i) {
          return Object.assign({}, line, { number: i + 1, coverage: "Contents", resolved: false });
        });
      }
      function waiting() {
        return people.filter(function (p) { return answers[p.line] === undefined; });
      }
      function lineList(list) {
        var n = list.map(function (p) { return p.line + 1; });
        return (n.length > 1 ? "lines " : "line ") + n.join(" and ");
      }
      function show(el, block) {
        el.scrollIntoView({ block: block, behavior: reduce ? "auto" : "smooth" });
      }
      function goNext() {
        var left = waiting();
        if (left.length) { show(left[0].box, "center"); left[0].box.querySelector("[data-demo-answer]").focus({ preventScroll: true }); }
        else { show(demo.querySelector(".demo-gate"), "start"); result.focus({ preventScroll: true }); }
      }
      function render() {
        rows.forEach(function (row, i) {
          var line = lines[i];
          row.querySelector(".demo-number").textContent = line.number;
          row.querySelector(".demo-detail").hidden = !line.resolved;
          row.querySelector(".demo-decider").textContent = line.by;
          row.querySelector(".demo-decision").textContent = line.unit === "HR" ? line.qty.toFixed(2) + " HR" : line.decision;
          row.querySelector(".demo-reason").textContent = line.reason;
          var coverage = row.querySelector(".demo-coverage");
          coverage.hidden = line.coverage === "Contents";
          coverage.textContent = coverage.hidden ? "" : line.coverage;
          row.classList.toggle("is-broken", !line.note || line.qty !== sample[i].qty || line.number !== i + 1 || line.coverage !== "Contents");
        });
        people.forEach(function (p) {
          p.box.hidden = !started || running || answers[p.line] !== undefined;
        });
        breaks.forEach(function (button) {
          button.setAttribute("aria-pressed", String(button.dataset.demoBreak === activeBreak));
        });
      }
      function gate() {
        controls.hidden = true;
        gateTitle.hidden = true;
        result.classList.remove("is-stopped");
        reasons.replaceChildren();
        if (!started) { message.textContent = ""; return; }
        if (running) { message.textContent = ""; return; }
        var left = waiting();
        if (left.length) {
          message.textContent = "Gate: waiting for a person on " + lineList(left) + ".";
          return;
        }
        var checks = [
          lines.every(function (line) { return line.note.trim().length > 0; }),
          lines.every(function (line) {
            if (line.unit !== "HR") return true;
            var hours = line.note.match(/(\d+(?:\.\d+)?)\s*h\b/i);
            return hours !== null && line.qty === Number(hours[1]);
          }),
          lines.every(function (line, i) { return line.number === i + 1; }),
          lines.every(function (line) { return line.coverage === "Contents"; })
        ];
        var failures = [
          "Line 2, Coffee maker, has no note. Every line carries its reason.",
          "Line 10 bills 3.00 HR but its note says 2 h.",
          "Lines go 1 to 9, then 11. Line 10 is missing.",
          "Line 3, Sofa, sits under Dwelling, not Contents."
        ];
        controls.hidden = false;
        gateTitle.hidden = false;
        checks.forEach(function (pass, i) {
          outcomes[i].textContent = pass ? "PASS" : "STOP";
          if (!pass) {
            var reason = document.createElement("p");
            reason.textContent = failures[i];
            reasons.appendChild(reason);
          }
        });
        var passed = checks.every(function (pass) { return pass; });
        result.classList.toggle("is-stopped", !passed);
        message.textContent = passed ? "Gate: passed. The estimate can leave." : "Gate: stopped. Nothing leaves.";
      }
      function run() {
        if (started) { if (!running) goNext(); return; }
        started = true;
        running = true;
        status.textContent = "Running.";
        var next = 0;
        function resolveNext() {
          if (reduce) {
            lines.forEach(function (line) { line.resolved = true; });
            next = order.length;
          } else {
            lines[order[next]].resolved = true;
            next += 1;
          }
          if (next === order.length) {
            running = false;
            timer = null;
            people.forEach(function (p) { lines[p.line].by = "PERSON"; });
            status.textContent = "Waiting for a person on " + lineList(waiting()) + ".";
          }
          render();
          gate();
          if (next === order.length) goNext();
          if (running) timer = window.setTimeout(resolveNext, 120);
        }
        resolveNext();
      }
      runButton.addEventListener("click", run);
      people.forEach(function (p) {
        p.box.querySelectorAll("[data-demo-answer]").forEach(function (button) {
          button.addEventListener("click", function () {
            if (!started || running || answers[p.line] !== undefined) return;
            var yes = button.dataset.demoAnswer === "yes";
            answers[p.line] = yes;
            lines[p.line].decision = (yes ? p.yes : p.no)[0];
            lines[p.line].reason = (yes ? p.yes : p.no)[1];
            var left = waiting();
            status.textContent = left.length ? "Waiting for a person on " + lineList(left) + "." : "All lines resolved.";
            render();
            gate();
            // Mark the answered line. After the last answer, keep that line on screen with the gate under it,
            // so the visitor sees what the answer changed before reading the verdict.
            var row = rows[p.line];
            row.classList.add("is-just-answered");
            window.clearTimeout(nextTimer);
            nextTimer = window.setTimeout(function () { row.classList.remove("is-just-answered"); }, 1600);
            if (left.length) { goNext(); }
            else { show(row, "start"); result.focus({ preventScroll: true }); }
          });
        });
      });
      breaks.forEach(function (button) {
        button.addEventListener("click", function () {
          if (!started) run();
          activeBreak = activeBreak === button.dataset.demoBreak ? null : button.dataset.demoBreak;
          lines.forEach(function (line, i) {
            line.note = sample[i].note;
            line.qty = sample[i].qty;
            line.number = i + 1;
            line.coverage = "Contents";
          });
          if (activeBreak === "note") lines[1].note = "";
          if (activeBreak === "hours") lines[9].qty = 3;
          if (activeBreak === "number") lines[9].number = 11;
          if (activeBreak === "coverage") lines[2].coverage = "Dwelling";
          render();
          gate();
        });
      });
      demo.querySelector(".demo-reset").addEventListener("click", function () {
        window.clearTimeout(timer);
        window.clearTimeout(nextTimer);
        timer = null;
        nextTimer = null;
        rows.forEach(function (row) { row.classList.remove("is-just-answered"); });
        started = false;
        running = false;
        answers = {};
        activeBreak = null;
        lines = makeLines();
        status.textContent = "Not run yet.";
        outcomes.forEach(function (outcome) { outcome.textContent = ""; });
        render();
        gate();
      });
      lines = makeLines();
    })();
