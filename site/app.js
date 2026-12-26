(function () {
  var SLOTS = [
    ["01", "Operating system", "A desktop in one file"],
    ["02", "Voxel island", "Vice City, sign on the hill"],
    ["03", "F-22 on the pad", "Open bay, crew on the jet"],
    ["04", "Character creator", "Body, hair, and a dance"],
    ["05", "Drum machine", "Eight rows, three surprises"],
  ];

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function fact(text) {
    return text ? "<span>" + esc(text) + "</span>" : "";
  }

  function artifactSrc(meta, result) {
    if (!meta.id || !result.artifact) return "";
    return "../runs/" + encodeURIComponent(meta.id) + "/" + result.artifact.split("/").map(encodeURIComponent).join("/");
  }

  function renderHtml(runs) {
    if (!runs || !runs.length) {
      var slots = SLOTS.map(function (slot) {
        return "<div><strong>" + slot[0] + "  " + esc(slot[1]) + "</strong><span>" + esc(slot[2]) + "</span></div>";
      }).join("");
      return (
        '<section class="empty">' +
        "<div><h2>Nothing on<br>the <em>reel</em> yet.</h2>" +
        "<p>When a run finishes, each demo opens here in its own frame.</p></div>" +
        '<div class="slots">' + slots + "</div></section>"
      );
    }

    var list = runs.map(function (run, index) {
      var meta = run.meta || {};
      return (
        '<button type="button" data-index="' + index + '">' +
        "<strong>" + esc(meta.model_phrase || "model") + "</strong>" +
        "<span>" + esc(meta.harness || "harness") + " · " + esc(meta.thinking || "mode") + " · " + esc(meta.gpu_name || meta.gpu_query || "gpu") + "</span>" +
        "<span>" + esc(meta.started_at || meta.id || "") + "</span>" +
        '<span class="status ' + esc(meta.status || "") + '">' + esc(meta.status || "unknown") + "</span>" +
        "</button>"
      );
    }).join("");

    var panels = runs.map(function (run, index) {
      var meta = run.meta || {};
      var results = run.results || [];
      var tabs = results.map(function (result, demo) {
        return '<button type="button" data-demo="' + demo + '">' + esc(result.title || result.id) + "</button>";
      }).join("");
      var frames = results.map(function (result) {
        var src = artifactSrc(meta, result);
        if (!src) {
          return '<div class="frame"><div class="miss">' + esc(result.error || "No index.html for this demo.") + "</div></div>";
        }
        return (
          '<div class="frame">' +
          '<iframe data-src="' + esc(src) + '" title="' + esc(result.title || result.id) + '" sandbox="allow-scripts allow-same-origin allow-pointer-lock"></iframe>' +
          "</div>"
        );
      }).join("");
      var facts =
        fact(meta.harness) +
        fact(meta.gpu_name || meta.gpu_query) +
        fact(meta.geolocation) +
        (meta.inet_down_mbps ? fact(meta.inet_down_mbps + " Mb/s") : "") +
        (meta.dph_total != null ? fact("$" + meta.dph_total + "/hr") : "") +
        (meta.max_context ? fact(meta.max_context + " context") : "") +
        (meta.destroyed === false ? fact("instance still up") : "");
      var notes = results.map(function (result) {
        var bits = "";
        if (result.expects) bits += "<details><summary>" + esc(result.title || result.id) + " — what good looks like</summary><pre>" + esc(result.expects) + "</pre></details>";
        if (result.output) bits += "<details><summary>" + esc(result.title || result.id) + " — harness note</summary><pre>" + esc(result.output) + "</pre></details>";
        if (result.error) bits += '<p class="error">' + esc(result.title || result.id) + ": " + esc(result.error) + "</p>";
        return bits;
      }).join("");
      var runError = meta.error ? '<p class="error">' + esc(meta.error) + "</p>" : "";
      return (
        '<section class="run" data-run="' + index + '">' +
        '<div class="tabs">' + tabs + "</div>" +
        '<div class="screen">' + frames + "</div>" +
        '<div class="facts">' + facts + "</div>" +
        runError + notes +
        "</section>"
      );
    }).join("");

    return '<div class="layout"><nav>' + list + "</nav><div>" + panels + "</div></div>";
  }

  function activateDemo(panel, index) {
    var tabs = panel.querySelectorAll("[data-demo]");
    var frames = panel.querySelectorAll(".frame");
    for (var i = 0; i < frames.length; i++) {
      var on = i === index;
      if (tabs[i]) tabs[i].setAttribute("aria-pressed", on ? "true" : "false");
      frames[i].hidden = !on;
      var frame = frames[i].querySelector("iframe");
      if (on && frame && !frame.getAttribute("src")) frame.setAttribute("src", frame.getAttribute("data-src"));
    }
  }

  function show(root, index) {
    var buttons = root.querySelectorAll("nav button");
    var panels = root.querySelectorAll(".run");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute("aria-pressed", i === index ? "true" : "false");
      panels[i].hidden = i !== index;
    }
    if (panels[index]) activateDemo(panels[index], 0);
  }

  function mount(root, runs) {
    root.innerHTML = renderHtml(runs);
    if (!runs || !runs.length) return;
    show(root, 0);
    root.addEventListener("click", function (event) {
      var runButton = event.target.closest("nav button");
      if (runButton) {
        show(root, Number(runButton.getAttribute("data-index")));
        return;
      }
      var demo = event.target.closest("[data-demo]");
      if (!demo) return;
      activateDemo(demo.closest(".run"), Number(demo.getAttribute("data-demo")));
    });
  }

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", function () {
      mount(document.getElementById("app"), window.RUNS || []);
    });
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { renderHtml: renderHtml };
  }
})();
