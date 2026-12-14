# Local Tier 1 Guide — Zero-Cost `tier1-scout` on Local GPUs (Dec 2026)

Offloading `tier1-scout` to a local OpenAI-compatible server makes 45–60% of agent turns (repo mapping, symbol search, log compression, boilerplate tests) completely **$0/token**, while LiteLLM's `tier1-fallback` fails over automatically to OpenRouter if your GPU is offline.

---

## 1. Verified Dec 2026 Local Models (Reliable Tool Calling)

> **Avoid legacy `qwen2.5-coder:14b` for agentic loops:** Older Qwen 2.5 checkpoints frequently emit malformed JSON tool arguments or ignore `tool_choice` schemas under multi-step agent loops. Use late-2026 checkpoints with native function-calling compliance below.

| GPU VRAM | Recommended Models | Quantization | Locked Context | KV Cache | Notes |
| --- | --- | --- | --- | --- | --- |
| **8–12 GB** (RTX 3060 12G, 4070, 4070 Ti, 5070) | `qwen3.5:9b` *(thinking off)*, `gemma4:12b` | `Q4_K_M` | `16384` (16K) | `q8_0` + Flash Attn | Disable thinking on `qwen3.5:9b` for snappy 60–110 tok/s scouting |
| **16–24 GB** (RTX 4080/4090/5090, 3090, Mac 32GB+ unified) | `qwen3-coder:30b` *(19GB MoE — best local coding speed/quality)*, `qwen3.6:27b` *(17GB)* | `Q4_K_M` | `16384`–`32768` | `q8_0` + Flash Attn | `qwen3-coder:30b` activates only a small MoE slice per token → very fast |

### Why You Must Cap Local Context at 16K–32K (Never 128K–256K)
Even when a model advertises a 128K–256K context window, allocating a 128K KV cache on a 12–24 GB card silently overflows VRAM and spills layers or KV blocks into system RAM over PCIe. Throughput collapses from ~70 tok/s to ~3 tok/s—or crashes with OOM. Because `context-guard.mjs` + `run-lean.mjs` keep Tier 1 prompts well under 12K tokens, **locking `num_ctx` to `16384` (or `32768` on 24 GB)** gives maximum speed with zero OOM risk.

---

## 2. OpenAI-Compatible Local Endpoints

| Runtime | Base URL | API Key |
| --- | --- | --- |
| **Ollama** | `http://127.0.0.1:11434/v1` | `ollama` |
| **LM Studio** | `http://127.0.0.1:1234/v1` | `lm-studio` |
| **llama.cpp (`llama-server`)** | `http://127.0.0.1:8080/v1` | `local` |
| **vLLM** | `http://127.0.0.1:8000/v1` | `local` |

---

## 3. Copy-Paste Runtime Setup

### Option A: Ollama (Fastest Setup)

```bash
# 1. Pull model matching your VRAM tier:
ollama pull qwen3.5:9b        # 8–12 GB VRAM (fast scout)
# ollama pull gemma4:12b      # 12 GB VRAM alternative
# ollama pull qwen3-coder:30b # 24 GB VRAM (19GB MoE, top coding throughput)
# ollama pull qwen3.6:27b     # 24 GB VRAM (17GB dense)

# 2. Cut KV-cache VRAM ~50% with Flash Attention + 8-bit KV cache
export OLLAMA_FLASH_ATTENTION=1
export OLLAMA_KV_CACHE_TYPE=q8_0
export OLLAMA_MAX_LOADED_MODELS=1
export OLLAMA_NUM_PARALLEL=1

# 3. Lock context window to 16384 (prevents default 4K truncation & 128K OOM)
cat <<'EOF' > /tmp/Modelfile.tier1
FROM qwen3.5:9b
PARAMETER num_ctx 16384
PARAMETER temperature 0.1
EOF
ollama create tier1-scout-local -f /tmp/Modelfile.tier1
```

*(On Ollama's OpenAI-compatible `/v1/chat/completions` endpoint, `think: false` is silently ignored — it only works on native `/api/chat`. Pass `"reasoning_effort": "none"` instead so `qwen3.5:9b` and `gemma4:12b` skip thinking and respond immediately.)*

### Option B: llama.cpp (`llama-server`)

```bash
llama-server \
  -m ~/models/qwen3.5-9b-q4_k_m.gguf \
  --alias tier1-scout-local \
  --host 127.0.0.1 --port 8080 \
  -ngl 99 \
  -c 16384 \
  -fa \
  --cache-type-k q8_0 \
  --cache-type-v q8_0 \
  --jinja \
  --parallel 1
```
*(`--jinja` enables native OpenAI tool-call formatting in `llama-server`.)*

### Option C: LM Studio (GUI)

1. Load `qwen3.5-9b` / `gemma4-12b` (12 GB) or `qwen3-coder-30b` (24 GB) in `Q4_K_M`.
2. Under **Developer → Load Settings**:
   - **GPU Offload:** Max (all layers on GPU)
   - **Context Length:** `16384` (up to `32768` on 24 GB)
   - **Flash Attention:** Enabled
   - **K / V Cache Quantization:** `Q8_0`
3. Start the **Local Server** on `http://127.0.0.1:1234/v1`.

### Option D: vLLM (Linux / NVIDIA, 16–24 GB+)

```bash
vllm serve Qwen/Qwen3-Coder-30B-A3B-Instruct-FP8 \
  --served-model-name tier1-scout-local \
  --host 127.0.0.1 --port 8000 \
  --max-model-len 16384 \
  --gpu-memory-utilization 0.88 \
  --kv-cache-dtype fp8 \
  --enable-auto-tool-choice \
  --tool-call-parser qwen3_coder
```

---

## 4. Wire Into `configs/openrouter-litellm.yaml`

Swap the `tier1-scout` entry to your local server (keeping `tier1-fallback` on OpenRouter so offline/busy local requests fail over automatically):

```yaml
  - model_name: tier1-scout
    litellm_params:
      model: openai/tier1-scout-local
      api_base: http://127.0.0.1:11434/v1
      api_key: ollama
      reasoning_effort: "none"   # Required on Ollama /v1/chat/completions (think: false is silently ignored)
      max_tokens: 4096
      timeout: 45
```

---

## 5. 10-Second Smoke Test (Verifies Tool-Call JSON Compliance)

Run against Ollama (`11434`) or LiteLLM (`4000`) to verify both latency AND valid OpenAI `tool_calls` JSON output:

```bash
curl -s http://127.0.0.1:11434/v1/chat/completions \
  -H "Authorization: Bearer ollama" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "tier1-scout-local",
    "reasoning_effort": "none",
    "max_tokens": 128,
    "tools": [{
      "type": "function",
      "function": {
        "name": "grep_symbol",
        "description": "Search for a symbol in src/",
        "parameters": {
          "type": "object",
          "properties": { "pattern": { "type": "string" } },
          "required": ["pattern"]
        }
      }
    }],
    "tool_choice": "auto",
    "messages": [{"role": "user", "content": "Find where verifyToken is defined in src/."}]
  }'
```

Expected result: response contains a valid `choices[0].message.tool_calls[0].function.arguments` JSON object `{"pattern":"verifyToken"}` without markdown fences or malformed JSON.
