# llmway

Prompt suite for models served on vast.ai. The procedure is [AGENTS.md](AGENTS.md). Each test is a file in [prompts/](prompts/). Results land in `runs/`. Open [site/index.html](site/index.html) to read them locally: pick a model, then a thinking mode, then that run's demos. A push to `main` rebuilds `site/runs.js` from those folders and publishes the page with GitHub Pages at https://pefman.github.io/llmway/. Enable Pages once in the repository settings, with GitHub Actions as the source.

Set `VAST_API_KEY` in the environment, then tell the agent the model, the harness, and the GPU. For example: run all tests on vast.ai using Glimmer 1.5, OpenCode, and an RTX Pro 2000.
