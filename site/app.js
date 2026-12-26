(function () {
  var SLOTS = [
    ["01", "Operating system", "A desktop in one file"],
    ["02", "Voxel island", "Vice City, sign on the hill"],
    ["03", "F-22 on the pad", "Open bay, crew on the jet"],
    ["04", "Character creator", "Body, hair, and a dance"],
    ["05", "Drum machine", "Eight rows, three surprises"],
  ];
  var MODE_ORDER = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];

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

  function modelKey(meta) {
    return String((meta && (meta.model_id || meta.model_phrase)) || "unknown");
  }

  function modelLabel(meta) {
    return String((meta && (meta.model_phrase || meta.model_id)) || "model");
  }

  function modeName(meta) {
    return String((meta && meta.thinking) || "mode");
  }

  function modeRank(mode) {
    var index = MODE_ORDER.indexOf(mode);
    return index === -1 ? MODE_ORDER.length : index;
  }

  function runTime(meta) {
    return String((meta && (meta.started_at || meta.id)) || "");
  }

  function newerFirst(a, b) {
    return runTime(b.meta).localeCompare(runTime(a.meta));
  }

  function passedCount(results) {
    var passed = 0;
    (results || []).forEach(function (result) {
      if (!result.error && result.artifact) passed += 1;
    });
    return passed;
  }

  function tokenCount(results) {
    var total = 0;
    (results || []).forEach(function (result) {
      var usage = result.usage || {};
      total += Number(usage.total_tokens || 0);
    });
    return total;
  }

  function durationMs(run) {
    var meta = run.meta || {};
    var start = Date.parse(meta.started_at || "");
    var end = Date.parse(meta.ended_at || "");
    if (!isNaN(start) && !isNaN(end) && end >= start) return end - start;
    var sum = 0;
    (run.results || []).forEach(function (result) {
      sum += Number(result.latency_ms || 0);
    });
    return sum;
  }

  function formatDuration(ms) {
    var seconds = Math.round(Number(ms || 0) / 1000);
    if (seconds < 60) return seconds + "s";
    var minutes = Math.floor(seconds / 60);
    var rest = seconds % 60;
    return minutes + "m " + rest + "s";
  }

  function formatTokens(value) {
    var n = Number(value || 0);
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, "") + "M tok";
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k tok";
    return n + " tok";
  }

  function summarize(run) {
    var results = run.results || [];
    return {
      passed: passedCount(results),
      total: results.length,
      tokens: tokenCount(results),
      timeMs: durationMs(run),
    };
  }

  function groupRuns(runs) {
    var models = [];
    var byKey = {};
    (runs || []).forEach(function (run) {
      var meta = run.meta || {};
      var key = modelKey(meta);
      if (!byKey[key]) {
        byKey[key] = {
          key: key,
          label: modelLabel(meta),
          modelId: meta.model_id || "",
          modes: [],
          modeMap: {},
        };
        models.push(byKey[key]);
      }
      var mode = modeName(meta);
      if (!byKey[key].modeMap[mode]) {
        byKey[key].modeMap[mode] = { mode: mode, runs: [] };
        byKey[key].modes.push(byKey[key].modeMap[mode]);
      }
      byKey[key].modeMap[mode].runs.push(run);
    });
    models.forEach(function (model) {
      model.modes.sort(function (a, b) {
        var rank = modeRank(a.mode) - modeRank(b.mode);
        return rank || a.mode.localeCompare(b.mode);
      });
      model.modes.forEach(function (entry) {
        entry.runs.sort(newerFirst);
      });
    });
    models.sort(function (a, b) {
      return a.label.localeCompare(b.label) || a.key.localeCompare(b.key);
    });
    return models;
  }

  function findModel(models, key) {
    for (var i = 0; i < models.length; i++) {
      if (models[i].key === key) return models[i];
    }
    return models[0] || null;
  }

  function findMode(model, mode) {
    if (!model) return null;
    for (var i = 0; i < model.modes.length; i++) {
      if (model.modes[i].mode === mode) return model.modes[i];
    }
    return model.modes[0] || null;
  }

  function findRun(modeEntry, runId) {
    if (!modeEntry) return null;
    for (var i = 0; i < modeEntry.runs.length; i++) {
      if ((modeEntry.runs[i].meta || {}).id === runId) return modeEntry.runs[i];
    }
    return modeEntry.runs[0] || null;
  }

  function renderRun(run) {
    var meta = run.meta || {};
    var results = run.results || [];
    var summary = summarize(run);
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
      fact(summary.passed + "/" + summary.total + " passed") +
      fact(formatDuration(summary.timeMs)) +
      fact(formatTokens(summary.tokens)) +
      fact(meta.harness) +
      fact(meta.thinking) +
      fact(meta.gpu_name || meta.gpu_query) +
      fact(meta.geolocation) +
      (meta.inet_down_mbps ? fact(meta.inet_down_mbps + " Mb/s") : "") +
      (meta.dph_total != null ? fact("$" + Number(meta.dph_total).toFixed(2) + "/hr") : "") +
      (meta.max_context ? fact(meta.max_context + " context") : "") +
      (meta.max_tokens ? fact(meta.max_tokens + " max tokens") : "") +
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
      '<section class="run">' +
      '<div class="tabs">' + tabs + "</div>" +
      '<div class="screen">' + frames + "</div>" +
      '<div class="facts">' + facts + "</div>" +
      runError + notes +
      "</section>"
    );
  }

  function renderHtml(runs, selection) {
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

    var models = groupRuns(runs);
    var chosen = selection || {};
    var model = findModel(models, chosen.modelKey);
    var modeEntry = findMode(model, chosen.mode);
    var run = findRun(modeEntry, chosen.runId);
    var modelButtons = models.map(function (item) {
      var on = model && item.key === model.key;
      var modes = item.modes.map(function (entry) { return entry.mode; }).join(", ");
      return (
        '<button type="button" data-model="' + esc(item.key) + '" aria-pressed="' + (on ? "true" : "false") + '">' +
        "<strong>" + esc(item.label) + "</strong>" +
        "<span>" + esc(item.modelId || item.key) + "</span>" +
        "<span>" + item.modes.length + " mode" + (item.modes.length === 1 ? "" : "s") + " · " + esc(modes) + "</span>" +
        "</button>"
      );
    }).join("");

    var modeButtons = (model ? model.modes : []).map(function (entry) {
      var newest = entry.runs[0];
      var meta = newest.meta || {};
      var summary = summarize(newest);
      var on = modeEntry && entry.mode === modeEntry.mode;
      return (
        '<button type="button" class="mode" data-mode="' + esc(entry.mode) + '" aria-pressed="' + (on ? "true" : "false") + '">' +
        "<strong>" + esc(entry.mode) + "</strong>" +
        '<span class="status ' + esc(meta.status || "") + '">' + esc(meta.status || "unknown") + "</span>" +
        "<span>" + summary.passed + "/" + summary.total + " passed · " + esc(formatDuration(summary.timeMs)) + " · " + esc(formatTokens(summary.tokens)) + "</span>" +
        "<span>" + esc(meta.harness || "harness") + " · " + esc(meta.gpu_name || meta.gpu_query || "gpu") + "</span>" +
        (entry.runs.length > 1 ? "<span>" + entry.runs.length + " runs</span>" : "") +
        "</button>"
      );
    }).join("");

    var older = "";
    if (modeEntry && modeEntry.runs.length > 1) {
      older =
        '<label class="older">Older runs for this mode ' +
        '<select data-run>' +
        modeEntry.runs.map(function (item) {
          var meta = item.meta || {};
          var selected = run && meta.id === (run.meta || {}).id ? " selected" : "";
          return '<option value="' + esc(meta.id) + '"' + selected + ">" + esc(runTime(meta) + " · " + (meta.status || "unknown")) + "</option>";
        }).join("") +
        "</select></label>";
    }

    return (
      '<div class="layout">' +
      '<nav class="models" aria-label="Models">' + modelButtons + "</nav>" +
      '<div class="stage">' +
      '<div class="modes" aria-label="Thinking modes">' + modeButtons + "</div>" +
      older +
      (run ? renderRun(run) : "") +
      "</div></div>"
    );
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

  function mount(root, runs) {
    var state = { modelKey: "", mode: "", runId: "" };

    function paint() {
      root.innerHTML = renderHtml(runs, state);
      var panel = root.querySelector(".run");
      if (panel) activateDemo(panel, 0);
    }

    if (!runs || !runs.length) {
      root.innerHTML = renderHtml(runs);
      return;
    }

    var models = groupRuns(runs);
    state.modelKey = models[0].key;
    state.mode = models[0].modes[0].mode;
    state.runId = (models[0].modes[0].runs[0].meta || {}).id || "";
    paint();

    root.addEventListener("click", function (event) {
      var modelButton = event.target.closest("[data-model]");
      if (modelButton) {
        var model = findModel(models, modelButton.getAttribute("data-model"));
        state.modelKey = model.key;
        state.mode = model.modes[0].mode;
        state.runId = (model.modes[0].runs[0].meta || {}).id || "";
        paint();
        return;
      }
      var modeButton = event.target.closest("[data-mode]");
      if (modeButton) {
        var current = findModel(models, state.modelKey);
        var modeEntry = findMode(current, modeButton.getAttribute("data-mode"));
        state.mode = modeEntry.mode;
        state.runId = (modeEntry.runs[0].meta || {}).id || "";
        paint();
        return;
      }
      var demo = event.target.closest("[data-demo]");
      if (!demo) return;
      activateDemo(demo.closest(".run"), Number(demo.getAttribute("data-demo")));
    });

    root.addEventListener("change", function (event) {
      var select = event.target.closest("[data-run]");
      if (!select) return;
      state.runId = select.value;
      paint();
    });
  }

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", function () {
      mount(document.getElementById("app"), window.RUNS || []);
    });
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { renderHtml: renderHtml, groupRuns: groupRuns, summarize: summarize };
  }
})();
