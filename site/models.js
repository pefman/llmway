window.MODELS = {
  "Qwen4-35B-A3B-NVFP4.basalt": {
    "name": "Qwen4-35B-A3B",
    "architecture": "MoE",
    "parameters": "35B total, 3B activated, plus 20B n-gram embedding and 2B MTP",
    "format": "NVFP4 Basalt pack",
    "pack": "Qwen4-35B-A3B-NVFP4.basalt",
    "hf": "Qwen/Qwen4-35B-A3B",
    "nativeContext": "1,048,576"
  },
  "Muse-Glimmer-1.5-30B-NVFP4.basalt": {
    "name": "Muse Glimmer 1.5",
    "architecture": "Dense",
    "parameters": "~29.6B total",
    "format": "NVFP4 Basalt pack",
    "pack": "Muse-Glimmer-1.5-30B-NVFP4.basalt",
    "hf": "meta-models/Muse-Glimmer-1.5-30B",
    "nativeContext": "1,048,576"
  },
  "grok-bot": {
    "name": "Grok Bot",
    "architecture": "Assistant baseline",
    "parameters": "n/a",
    "note": "Written directly by Grok Bot from the prompt bodies, one shot each, no harness or GPU."
  }
};
