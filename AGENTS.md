# AGENTS.md

This repo is a prompt suite and a results archive. There is no runner and no CLI. When the user asks to run the tests, you do the work and leave files behind.

Do not edit files in `prompts/` during a run. Do not commit `VAST_API_KEY`, `HF_TOKEN`, or any other secret. Do not write those values into `runs/` or `site/`.

## Ground rules

These do not change between runs.

- Serve the model with Basalt. Do not serve it with vLLM or another engine.
- `--max-running 1`. One request at a time.
- `--max-context 126000`. That is the 126k context.
- Launch each prompt with the harness the user named. If they did not name one, remind them and wait. Do not pick a harness for them.
- If they do not name a thinking mode, run every mode that harness and model accept, one full suite each. Pi's modes are `off`, `minimal`, `low`, `medium`, `high`, `xhigh`, and `max`. Skip a mode the model refuses, record it, and continue. If they name one mode, run only that mode.
- When the harness finishes a prompt, move its `index.html` into this repo before you destroy the machine. The copy in `runs/` is the result. A file left only on the instance does not count.

## What a run is

The user names the model and the harness. For example: run qwen4 on pi. The GPU is optional. If they leave it out, choose the RTX card below and rent it. Do not ask them to pick the card. If they name a card, use that card.

If the model or the harness is missing, ask once and do not rent. Do not guess either of those.

- The suite is every `prompts/*.md` file, sorted by filename. Run all of them. Do not add or skip a file.
- Read an optional price cap from the same sentence ("cap $3", "under $0.40"). Otherwise the cap is **$1.00 per hour**, compared to the offer's `dph_total`.
- Rent one on-demand machine in Europe, with enough disk and at least 3000 Mb/s down. Serve the model on it. Give each prompt, once, to the named harness. Write the archive, rebuild the page, then destroy the machine.
- One instance per run. Its label is `llmway`.

## Models

| Phrase | Basalt pack | Minimum GPU RAM | Disk to allocate |
|---|---|---|---|
| glimmer 1.5, muse glimmer 1.5 | `Muse-Glimmer-1.5-30B-NVFP4.basalt` from `jesdga/Muse-Glimmer-1.5-Basalt` | 24576 MB | 150 GB |
| qwen4, qwen4-35b-a3b | `Qwen4-35B-A3B-NVFP4.basalt` from `jesdga/Qwen4-35B-A3B-Basalt` | 32768 MB | 150 GB |

Match the phrase case-insensitively. A value that ends in `.basalt` or points at a pack file is the pack to serve. If the name is not in the table and is not a pack, ask once for the pack and do not rent. If the pack is not in the table, the sentence must also name a minimum GPU RAM ("48 gb", "min 24gb"). If it does not, ask once and do not rent. Allocate 150 GB unless the user or the row names a larger disk.

The harness is the program that receives each prompt once and writes `index.html`. Remember the name the user said. If you do not know that harness's current non-interactive command, look it up. If you still cannot run it, ask once and do not substitute a raw chat completion.

GPU names go to vast.ai as typed, except these:

| What they say | Offer name | RAM |
|---|---|---|
| rtx pro 2000 | RTX PRO 2000 | 16 GB |
| rtx pro 4000 | RTX PRO 4000 | 24 GB |
| rtx 4500, rtx pro 4500 | RTX PRO 4500 | 32 GB |
| rtx pro 5000 | RTX PRO 5000 | 48 GB |
| rtx pro 6000 | RTX PRO 6000 | 96 GB |

When they do not name a card, pick the smallest of those five whose RAM is at least the model's minimum. That is the card that holds the pack with the 126k context, without spilling experts to system RAM. Qwen4 gets an RTX PRO 4500. Glimmer 1.5 gets an RTX PRO 4000. Say which card you picked in the run record.

If they name a GPU with less RAM than the model needs, stop before search. Tell them the gap. Suggest the card this table would have picked. Rent that card only after they agree. Do not switch away from a card they named.

## Prompt files

Each file has YAML front matter between `---` lines and a body after the second `---`.

- `id` matches the filename without `.md`.
- `title` is a short name.
- `expects` is notes for the archive. Never send it to the model, and do not show it on the page.
- The body is the only user message.
- Every test produces one `index.html`. The CSS is in `<style>` and the JavaScript is in `<script>` inside that file. A Three.js prompt may also have one CDN script tag in the same file. Any other file the harness writes, including a `.css` or `.js` file, makes that test a failure. Record the error and still keep the `index.html` if it exists.

## Sampling

Every call uses the same settings:

- `temperature`: `0`
- `max_tokens`: `32768`
- `reasoning_effort`: `high`

Send only the prompt body as a single user message. Do not send tools, images, or the `expects` text.

## Before you rent

1. If `VAST_API_KEY` is missing, stop and say so. The key is created at https://cloud.vast.ai/manage-keys/ and exported in the shell. It is not stored in this repo.
2. `GET https://console.vast.ai/api/v1/instances/` with `Authorization: Bearer $VAST_API_KEY`. If any instance is labeled `llmway`, stop. Report the instance id. Do not rent a second machine, and do not destroy that one unless the user tells you to.
3. Resolve the model row and the minimum RAM. If they named a GPU that cannot meet it, stop before search, tell them, and suggest the card from the table. Wait for a yes before renting a different card. If they did not name a GPU, use the card the table picks.
4. You already have a model and a harness. If either is still unclear, ask once and do not search.

## Search

`POST https://console.vast.ai/api/v0/bundles/`

```json
{
  "verified": {"eq": true},
  "rentable": {"eq": true},
  "gpu_name": {"eq": "GPU NAME"},
  "num_gpus": {"eq": 1},
  "gpu_ram": {"gte": 24576},
  "disk_space": {"gte": 200},
  "inet_down": {"gte": 3000},
  "geolocation": {"eq": "EU"},
  "direct_port_count": {"gte": 1},
  "dph_total": {"lte": 1.0},
  "type": "on-demand",
  "order": [["disk_space", "desc"], ["dph_total", "asc"]],
  "limit": 5
}
```

`gpu_ram` is megabytes. `disk_space` is gigabytes on the host. `inet_down` is megabits per second. `EU` is the Europe region. Replace the GPU name, the RAM floor, and the price cap. The disk floor stays at least 200 GB, and higher when the model row allocates more than 150 GB: the host must have at least 50 GB free above the allocation. Download stays at least 3000 Mb/s. The machine stays in Europe.

Check that the JSON says the call worked and that `offers` is non-empty. If it is empty, stop and say whether the cause is the GPU name, the RAM floor, the disk, the download speed, Europe, or the cap. Do not drop a filter to force a match. Do not rent outside Europe, and do not rent a host under 3000 Mb/s down.

Take the first offer. That is the one with the most disk, then the cheaper one. Remember `id`, `gpu_name`, `gpu_ram`, `disk_space`, `inet_down`, `geolocation`, and `dph_total`. The allocated disk is the model row's disk, and it must be less than the offer's `disk_space`.

## Create

`PUT https://console.vast.ai/api/v0/asks/{offer_id}/`

`env` is a single string. Include `-p 8080:8080`. If `HF_TOKEN` is set in the environment, also include `-e HF_TOKEN=$HF_TOKEN`. Do not echo the token.

Use a CUDA image that can run the current Basalt release. Write this config on the instance and start `basalt serve --config /data/basalt_config.json --host 0.0.0.0`. The pack path is the file you downloaded. `disk` is the allocated GB from the model row.

```json
{
  "version": 2,
  "models": [
    {
      "model": "/data/Muse-Glimmer-1.5-30B-NVFP4.basalt",
      "alias": "glimmer-1.5",
      "max-context": 126000,
      "max-running": 1
    }
  ],
  "server": { "host": "0.0.0.0", "port": 8080 }
}
```

Do not raise `max-running`. Do not raise or lower `max-context`. Do not start a second engine.

The response field `new_contract` is the instance id. Save it. From this moment the instance is billing, and the destroy step below is mandatory.

If create returns 404 or 410, that offer is gone. Try the next offer once. After two failed creates, stop.

## Wait

Poll `GET https://console.vast.ai/api/v0/instances/{instance_id}/` every 15 seconds.

- `actual_status` of `running` means the container is up. Then poll `GET http://{host}:{port}/v1/models` until it returns 200 and the Basalt pack is listed.
- The host is `public_ipaddr`. The port is the host port forwarded to container port 8080, usually `ports["8080/tcp"][0]["HostPort"]`. The instance payload is the `instances` object, or the first element if `instances` is a list.
- `exited`, `unknown`, or `offline` will not become `running`. Destroy this instance and try the next offer once. If the second offer does that too, stop.
- Stop waiting after 15 minutes if the container never reaches `running`, or 45 minutes if `/v1/models` never returns 200. Destroy the instance and write a failed run.

## Run the harness

The served model is the harness's model. Point the harness at `{base}/v1` and the alias from the Basalt config. When the harness has a setting for it, use temperature `0` and max output tokens `32768`. Set the thinking mode to the mode for this pass. For Pi, that is its thinking level for the whole shot. Do not let Pi change the level mid-run.

Run the harness on the instance, over SSH, against `http://127.0.0.1:8080/v1`. If you cannot get a shell in the container, run the harness on the local machine against the public base URL instead. Say which of the two you did in `meta.json`. Use the harness the user named. If the name is still missing, stop and ask. Do not launch the prompt any other way.

For each prompt, in filename order:

1. Make an empty directory for the harness to work in.
2. Start that harness there with the prompt body as the only user message. Do not send `expects`.
3. Let that one shot finish. Do not reply to the harness and do not add a second instruction.
4. Move `index.html` into `runs/<run-id>/work/<prompt-id>/index.html` in this repo. If the harness ran on the instance, copy the file back before you destroy the machine. The JSON `output` is the harness's final message. `artifact` is that path. If there is no `index.html`, that prompt failed.

If one prompt fails, record the error on that prompt and continue with the next. Then destroy the instance.

## Archive

Write one folder per thinking mode: `runs/<utc>__<model>__<harness>__<thinking>__<gpu>/`. `<utc>` is `YYYY-MM-DDTHH-MM` in UTC. `<model>`, `<harness>`, `<thinking>`, and `<gpu>` are the names you ran, lowercased, with spaces turned into `-`. All modes of one request share the same machine. Delete it only after every mode has been copied back.

`meta.json`:

```json
{
  "id": "2026-12-26T18-00__qwen4__pi__high__rtx-pro-4500",
  "gpu_query": "RTX Pro 2000",
  "gpu_name": "RTX PRO 2000",
  "gpu_ram_mb": 16384,
  "disk_space_gb": 400,
  "disk_allocated_gb": 150,
  "inet_down_mbps": 3200,
  "geolocation": "NL",
  "harness": "pi",
  "thinking": "high",
  "harness_where": "instance",
  "model_phrase": "Glimmer 1.5",
  "model_id": "Muse-Glimmer-1.5-30B-NVFP4.basalt",
  "engine": "basalt",
  "max_context": 126000,
  "max_running": 1,
  "served_model": null,
  "vast_offer_id": 0,
  "vast_instance_id": 0,
  "dph_total": 0.22,
  "started_at": "2026-12-26T18:00:00Z",
  "ended_at": "2026-12-26T18:20:00Z",
  "status": "failed",
  "error": null,
  "destroyed": true
}
```

`status` is `complete` only when every prompt file has a result and none of them has an error. Otherwise `failed`, with `error` set to the reason. `destroyed` is `true` only after a successful DELETE.

One `{id}.json` per prompt:

```json
{
  "id": "01-os",
  "title": "Operating system",
  "prompt": "the body only",
  "expects": "the front-matter notes",
  "artifact": "work/01-os/index.html",
  "output": "",
  "reasoning": null,
  "finish_reason": "stop",
  "usage": {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0},
  "latency_ms": 0,
  "started_at": "2026-12-26T18:05:00Z",
  "ended_at": "2026-12-26T18:05:02Z",
  "error": null
}
```

## Destroy

This happens on success, on a failed prompt, on a timeout, and on a bad status. `DELETE https://console.vast.ai/api/v0/instances/{instance_id}/`. Do not stop the instance instead. Stopping still bills for disk.

If the DELETE fails, set `destroyed` to `false`, put the instance id in `meta.error`, and tell the user. They can remove it at https://cloud.vast.ai/instances/.

## Page

After the archive is written, rebuild `site/runs.js` from every folder in `runs/`, newest first. `python3 scripts/build-runs.py` does that. Do not restyle `site/index.html` or `site/app.js` unless the user asks. The page groups runs by `meta.model_id`, or by `meta.model_phrase` when `model_id` is missing. The reader picks a model, then a thinking mode for that model, then sees that run's demos and stats. Changing the thinking mode or the model keeps the currently viewed test when that run has it. If it does not, the page shows that run's first test and a short note. Model, mode, and test stay in the URL hash, for example `#model=qwen4&mode=xhigh&test=03-f22-pad`. Modes are ordered `off`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max`. Each mode shows harness, GPU, pass count, total time, and completion tokens, with prompt and completion labeled separately. If one model and mode has several runs, the newest is the default and an older run can be chosen. The selected demo sits beside a right-hand panel of run and test stats. Under the demo, the page shows that test's `prompt` body as readable text. It does not show `expects` or the harness output. The page frames each demo from `../runs/<run id>/<artifact>`. `artifact` stays a path like `work/01-os/index.html` inside the run folder. Commit the run folder. A push to `main` publishes the page with GitHub Pages; the Pages workflow rebuilds `site/runs.js` from `runs/` again so the static site lists every saved run.

```javascript
window.RUNS = [
  { "meta": {}, "results": [] }
];
```

`meta` is that run's `meta.json`. `results` is its prompt JSON files in filename order. The page is opened as a file. Keep `runs.js` and `models.js` classic script assignments, not modules and not a `fetch`. Model facts live in `site/models.js`, keyed by `model_id`. A new model needs an entry there: a clean name, architecture, parameter counts, quantization or pack format, native context if the model card states it, and one Hugging Face link to the model's general upstream page when one exists. The model name on the card opens that page, or stays plain text when there is no link. Take those facts from the Hugging Face model card or config. If a value is not stated, leave it out. The page shows the served context from the run's `meta.max_context`. Missing token, latency, or GPU fields render as a dash.

Open `site/index.html` only to check that the new run appears. Do not start a server for that check.
