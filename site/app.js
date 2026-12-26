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

  function modelInfo(item) {
    var catalog = (typeof window !== "undefined" && window.MODELS) || {};
    if (!item) return null;
    return catalog[item.modelId] || catalog[item.key] || null;
  }

  function modelCardHtml(item, on, servedContext) {
    var info = modelInfo(item) || {};
    var name = info.name || item.label;
    var bits = [];
    if (info.architecture) bits.push("<span>" + esc(info.architecture) + "</span>");
    if (info.parameters) bits.push("<span>" + esc(info.parameters) + "</span>");
    if (info.activeParameters) bits.push("<span>" + esc(info.activeParameters) + " active</span>");
    if (info.format) bits.push("<span>" + esc(info.format) + "</span>");
    if (info.note) bits.push("<span>" + esc(info.note) + "</span>");
    if (servedContext) bits.push("<span>" + esc(servedContext) + " context served</span>");
    if (info.nativeContext) bits.push("<span>" + esc(info.nativeContext) + " native context</span>");
    if (info.pack) bits.push('<span class="pack">' + esc(info.pack) + "</span>");
    var title = info.hf
      ? '<a class="model-name" href="https://huggingface.co/' + esc(info.hf) + '" target="_blank" rel="noopener noreferrer">' + esc(name) + "</a>"
      : "<strong>" + esc(name) + "</strong>";
    return (
      '<div class="model-card" data-model="' + esc(item.key) + '">' +
      title +
      '<button type="button" data-model="' + esc(item.key) + '" aria-pressed="' + (on ? "true" : "false") + '">' +
      bits.join("") +
      "</button>" +
      "</div>"
    );
  }

  function modelHashValue(meta) {
    if (meta && meta.served_model) return String(meta.served_model);
    var phrase = String((meta && meta.model_phrase) || "").trim().split(/\s+/)[0];
    return phrase || modelKey(meta);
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

  function tokenParts(results) {
    var prompt = 0;
    var completion = 0;
    var total = 0;
    var seen = false;
    (results || []).forEach(function (result) {
      var usage = result.usage || {};
      if (usage.prompt_tokens == null && usage.completion_tokens == null && usage.total_tokens == null) return;
      seen = true;
      prompt += Number(usage.prompt_tokens || 0);
      completion += Number(usage.completion_tokens || 0);
      total += Number(usage.total_tokens || 0);
    });
    if (!seen) return { prompt: null, completion: null, total: null };
    return { prompt: prompt, completion: completion, total: total };
  }

  function durationMs(run) {
    var meta = run.meta || {};
    var start = Date.parse(meta.started_at || "");
    var end = Date.parse(meta.ended_at || "");
    if (!isNaN(start) && !isNaN(end) && end >= start) return end - start;
    var sum = 0;
    var seen = false;
    (run.results || []).forEach(function (result) {
      if (result.latency_ms == null || result.latency_ms === "") return;
      seen = true;
      sum += Number(result.latency_ms || 0);
    });
    return seen ? sum : null;
  }

  function formatDuration(ms) {
    if (ms == null || ms === "" || !isFinite(Number(ms))) return "";
    var seconds = Math.round(Number(ms) / 1000);
    if (seconds < 60) return seconds + "s";
    var minutes = Math.floor(seconds / 60);
    var rest = seconds % 60;
    return minutes + "m " + rest + "s";
  }

  function formatCount(value) {
    if (value == null || value === "" || !isFinite(Number(value))) return "";
    var n = Number(value);
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
    return String(n);
  }

  function completionLabel(value) {
    var count = formatCount(value);
    return count ? count + " completion" : "";
  }

  function promptCompletionLabel(parts) {
    var prompt = formatCount(parts && parts.prompt);
    var completion = formatCount(parts && parts.completion);
    if (!prompt && !completion) return "";
    return (prompt || "—") + " prompt · " + (completion || "—") + " completion";
  }

  function summarize(run) {
    var results = run.results || [];
    var tokens = tokenParts(results);
    return {
      passed: passedCount(results),
      total: results.length,
      tokens: tokens,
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
          hashValue: modelHashValue(meta),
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

  function findModel(models, value) {
    if (!models || !models.length) return null;
    if (!value) return models[0];
    var needle = String(value).toLowerCase();
    var i;
    var item;
    var label;
    for (i = 0; i < models.length; i++) {
      item = models[i];
      if (String(item.key).toLowerCase() === needle) return item;
      if (String(item.hashValue || "").toLowerCase() === needle) return item;
      if (String(item.modelId || "").toLowerCase() === needle) return item;
      if (String(item.label || "").toLowerCase() === needle) return item;
    }
    for (i = 0; i < models.length; i++) {
      item = models[i];
      label = String(item.label || "").toLowerCase();
      if (label.indexOf(needle) === 0 || String(item.key).toLowerCase().indexOf(needle) === 0) return item;
      if (label.split(/\s+/)[0] === needle) return item;
    }
    return models[0];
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

  function findTestIndex(results, testId) {
    if (!testId) return -1;
    for (var i = 0; i < (results || []).length; i++) {
      if (results[i].id === testId) return i;
    }
    return -1;
  }

  function resolveTest(run, wanted) {
    var results = (run && run.results) || [];
    var index = findTestIndex(results, wanted);
    if (index !== -1) return { testId: results[index].id, index: index, note: "" };
    var first = results[0];
    var note = "";
    if (wanted && first) {
      note = wanted + " is not in this run. Showing " + (first.id || first.title || "the first test") + ".";
    }
    return {
      testId: first ? first.id : "",
      index: 0,
      note: note,
    };
  }

  function readHash() {
    var raw = "";
    if (typeof location !== "undefined") raw = String(location.hash || "").replace(/^#/, "");
    var params = new URLSearchParams(raw);
    return {
      model: params.get("model") || "",
      mode: params.get("mode") || "",
      test: params.get("test") || "",
    };
  }

  function hashString(model, mode, testId) {
    return (
      "model=" + encodeURIComponent(model && model.hashValue ? model.hashValue : "") +
      "&mode=" + encodeURIComponent(mode || "") +
      "&test=" + encodeURIComponent(testId || "")
    );
  }

  function pair(label, value) {
    if (value == null || value === "") return "";
    return "<div><dt>" + esc(label) + "</dt><dd>" + esc(value) + "</dd></div>";
  }

  function formatBytes(value) {
    var n = Number(value);
    if (!isFinite(n) || n < 0) return "";
    if (n < 1024) return n + " B";
    if (n < 1024 * 1024) return (n / 1024).toFixed(1).replace(/\.0$/, "") + " KB";
    return (n / (1024 * 1024)).toFixed(1).replace(/\.0$/, "") + " MB";
  }

  function formatRate(value) {
    var n = Number(value);
    if (!isFinite(n) || n <= 0) return "";
    return n.toFixed(2).replace(/\.00$/, "") + " tok/s";
  }

  function runStatsHtml(run) {
    var meta = run.meta || {};
    var summary = summarize(run);
    return (
      pair("Passed", summary.passed + "/" + summary.total) +
      pair("Time", formatDuration(summary.timeMs) || "—") +
      pair("Completion", formatCount(summary.tokens.completion) || "—") +
      pair("Prompt", formatCount(summary.tokens.prompt) || "—") +
      pair("Harness", meta.harness) +
      pair("Mode", meta.thinking) +
      pair("GPU", meta.gpu_name || meta.gpu_query || "—") +
      pair("Location", meta.geolocation) +
      (meta.inet_down_mbps ? pair("Download", meta.inet_down_mbps + " Mb/s") : "") +
      (meta.dph_total != null && (meta.gpu_name || meta.gpu_query) ? pair("Price", "$" + Number(meta.dph_total).toFixed(2) + "/hr") : "") +
      (meta.max_context ? pair("Context", String(meta.max_context)) : "") +
      (meta.max_tokens ? pair("Max tokens", String(meta.max_tokens)) : "") +
      (meta.destroyed === false ? pair("Instance", "still up") : "")
    );
  }

  function testStatsHtml(result) {
    if (!result) return "";
    var usage = result.usage || {};
    var passed = !result.error && result.artifact;
    return (
      pair("Status", passed ? "passed" : "failed") +
      pair("Error", result.error) +
      pair("Latency", formatDuration(result.latency_ms) || "—") +
      pair("Completion", formatCount(usage.completion_tokens) || "—") +
      pair("Prompt", formatCount(usage.prompt_tokens) || "—") +
      pair("Decode", formatRate(result.decode_tokens_per_second)) +
      pair("Finish", result.finish_reason) +
      pair("index.html", formatBytes(result.artifact_bytes))
    );
  }

  function renderRun(run, note) {
    var meta = run.meta || {};
    var results = run.results || [];
    var tabs = results.map(function (result, demo) {
      return (
        '<button type="button" data-demo="' + demo + '" data-test="' + esc(result.id || "") + '">' +
        esc(result.title || result.id) +
        "</button>"
      );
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
    var runError = meta.error ? '<p class="error">' + esc(meta.error) + "</p>" : "";
    var fallback = note ? '<p class="note">' + esc(note) + "</p>" : "";
    return (
      '<section class="run">' +
      fallback +
      '<div class="tabs">' + tabs + "</div>" +
      '<div class="demo-row">' +
      '<div class="screen">' + frames + "</div>" +
      '<aside class="stats" aria-label="Run and test details">' +
      "<h2>Run</h2>" +
      '<dl data-run-stats>' + runStatsHtml(run) + "</dl>" +
      "<h2>Test</h2>" +
      '<dl data-test-stats></dl>' +
      "</aside></div>" +
      runError +
      '<pre class="prompt" data-test-prompt></pre>' +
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
      var newest = item.modes[0] && item.modes[0].runs[0];
      var served = newest && newest.meta && newest.meta.max_context ? String(newest.meta.max_context) : "";
      return modelCardHtml(item, on, served);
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
        "<span>" + summary.passed + "/" + summary.total + " passed" +
        (formatDuration(summary.timeMs) ? " · " + esc(formatDuration(summary.timeMs)) : "") +
        (completionLabel(summary.tokens.completion) ? " · " + esc(completionLabel(summary.tokens.completion)) : "") +
        "</span>" +
        (promptCompletionLabel(summary.tokens) ? "<span>" + esc(promptCompletionLabel(summary.tokens)) + "</span>" : "") +
        "<span>" + esc([meta.harness, meta.gpu_name || meta.gpu_query].filter(Boolean).join(" · ") || "—") + "</span>" +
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
      (run ? renderRun(run, chosen.note) : "") +
      "</div></div>"
    );
  }

  function activateDemo(panel, index, results) {
    var tabs = panel.querySelectorAll("[data-demo]");
    var frames = panel.querySelectorAll(".frame");
    for (var i = 0; i < frames.length; i++) {
      var on = i === index;
      if (tabs[i]) tabs[i].setAttribute("aria-pressed", on ? "true" : "false");
      frames[i].hidden = !on;
      var frame = frames[i].querySelector("iframe");
      if (on && frame && !frame.getAttribute("src")) frame.setAttribute("src", frame.getAttribute("data-src"));
    }
    var stats = panel.querySelector("[data-test-stats]");
    var result = (results || [])[index];
    if (stats) stats.innerHTML = testStatsHtml(result);
    var prompt = panel.querySelector("[data-test-prompt]");
    if (prompt) prompt.textContent = result && result.prompt ? result.prompt : "";
  }

  function mount(root, runs) {
    var state = { modelKey: "", mode: "", runId: "", testId: "", note: "" };
    var models = [];
    var currentRun = null;

    function currentModel() {
      return findModel(models, state.modelKey);
    }

    function currentMode() {
      return findMode(currentModel(), state.mode);
    }

    function writeHash() {
      if (typeof location === "undefined") return;
      var next = hashString(currentModel(), state.mode, state.testId);
      var current = String(location.hash || "").replace(/^#/, "");
      if (current === next) return;
      location.hash = next;
    }

    function applySelection() {
      var model = currentModel();
      var modeEntry = findMode(model, state.mode);
      var run = findRun(modeEntry, state.runId);
      state.modelKey = model ? model.key : "";
      state.mode = modeEntry ? modeEntry.mode : "";
      state.runId = run ? ((run.meta || {}).id || "") : "";
      var resolved = resolveTest(run, state.testId);
      state.testId = resolved.testId;
      state.note = resolved.note;
      currentRun = run;
      return resolved.index;
    }

    function paint() {
      var index = applySelection();
      root.innerHTML = renderHtml(runs, state);
      var panel = root.querySelector(".run");
      if (panel) activateDemo(panel, index, currentRun ? currentRun.results : []);
      writeHash();
    }

    function applyHash() {
      var hash = readHash();
      var model = findModel(models, hash.model);
      var modeEntry = findMode(model, hash.mode);
      var run = findRun(modeEntry, "");
      state.modelKey = model ? model.key : "";
      state.mode = modeEntry ? modeEntry.mode : "";
      state.runId = run ? ((run.meta || {}).id || "") : "";
      state.testId = hash.test || "";
      paint();
    }

    if (!runs || !runs.length) {
      root.innerHTML = renderHtml(runs);
      return;
    }

    models = groupRuns(runs);
    applyHash();

    if (typeof window !== "undefined") {
      window.addEventListener("hashchange", function () {
        var hash = readHash();
        var model = currentModel();
        if (
          model &&
          (!hash.model || hash.model === model.hashValue || hash.model === model.key) &&
          (!hash.mode || hash.mode === state.mode) &&
          (!hash.test || hash.test === state.testId)
        ) {
          return;
        }
        applyHash();
      });
    }

    root.addEventListener("click", function (event) {
      if (event.target.closest("a")) return;
      var modelButton = event.target.closest("[data-model]");
      if (modelButton) {
        var model = findModel(models, modelButton.getAttribute("data-model"));
        var modeEntry = findMode(model, state.mode);
        state.modelKey = model.key;
        state.mode = modeEntry.mode;
        state.runId = (modeEntry.runs[0].meta || {}).id || "";
        paint();
        return;
      }
      var modeButton = event.target.closest("[data-mode]");
      if (modeButton) {
        var current = currentModel();
        var nextMode = findMode(current, modeButton.getAttribute("data-mode"));
        state.mode = nextMode.mode;
        state.runId = (nextMode.runs[0].meta || {}).id || "";
        paint();
        return;
      }
      var demo = event.target.closest("[data-demo]");
      if (!demo) return;
      var index = Number(demo.getAttribute("data-demo"));
      var result = currentRun && currentRun.results ? currentRun.results[index] : null;
      state.testId = result && result.id ? result.id : demo.getAttribute("data-test") || "";
      state.note = "";
      var panel = demo.closest(".run");
      var note = panel && panel.querySelector(".note");
      if (note) note.remove();
      activateDemo(panel, index, currentRun ? currentRun.results : []);
      writeHash();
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
    module.exports = {
      renderHtml: renderHtml,
      groupRuns: groupRuns,
      summarize: summarize,
      resolveTest: resolveTest,
      readHash: readHash,
    };
  }
})();
