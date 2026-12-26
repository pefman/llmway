# llmway

A prompt suite and a results archive for models served on vast.ai. An agent follows `AGENTS.md`. There is no CLI and no runner program.

## Layout

- `prompts/*.md` is the suite. Filename order is run order. Front matter holds `id`, `title`, and `expects`. The model receives the body only. Each body is one prompt pasted once into a harness: an operating system, the Vice City voxel island, an F-22 on a pad, a character creator, and a drum machine.
- `runs/<utc>__<model>__<gpu>/` is one run: `meta.json` plus one JSON file per prompt.
- `site/index.html` and `site/app.js` are the page. The agent rewrites `site/runs.js` after every run so the page works from `file://`.

## Run

The user names a GPU and a model. The agent searches vast.ai for one verified on-demand offer of that GPU, with enough RAM and a `dph_total` at or under $1.00 per hour unless the sentence sets another cap. It rents one instance labeled `llmway`, serves an OpenAI-compatible endpoint, runs every prompt at temperature 0, max 32768 tokens, reasoning effort high, writes the archive, rebuilds `site/runs.js`, and deletes the instance.

If an instance labeled `llmway` already exists, the agent does not rent another and does not delete it unless asked. A failed prompt, a timeout, or a dead host still ends in DELETE. Stopping an instance is not cleanup, because disk billing continues.

## Models

Glimmer 1.5 means the Basalt pack `Muse-Glimmer-1.5-30B-NVFP4.basalt`, which needs at least 24576 MB of GPU RAM. Basalt always serves it with `--max-running 1` and `--max-context 126000`. An RTX PRO 2000 has 16 GB, so that pair is refused before search. If the user names no card, the agent picks the smallest RTX PRO card that meets the model's RAM floor: Qwen4 gets an RTX PRO 4500, Glimmer 1.5 gets an RTX PRO 4000. A named card that is too small is rented only after the user agrees to the suggested replacement. When no thinking mode is named, every mode the harness and model accept is a separate run folder on the same machine. A pack that is not in the table needs a minimum RAM stated in the sentence. The named harness launches each prompt, and the agent moves the resulting `index.html` into the repo before the instance is destroyed.

## Page

One page groups runs by model. The reader picks a model, then a thinking mode, then sees that run's demos, pass count, total time, tokens, the `expects` notes, and harness notes. If a model and mode has several runs, the newest is shown first. `expects` is not a score.

## Secrets

`VAST_API_KEY` and `HF_TOKEN` stay in the environment.
