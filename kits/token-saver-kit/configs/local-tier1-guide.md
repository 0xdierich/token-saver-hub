# Local Tier 1 Guide — Zero-Cost `tier1-scout` on Your Own GPU

Running `tier1-scout` locally turns 45–60% of your coding agent's turns (repo mapping, grep triage, log summarization, boilerplate tests, docs) into **$0/token** calls—with sub-second first-token latency and automatic cloud fallback when your GPU is busy or offline.

---

## 1. OpenAI-Compatible Local Endpoints

Every major local runtime exposes an OpenAI-compatible `/v1` endpoint that LiteLLM and terminal agents can call directly:

| Runtime | Base URL | Dummy API Key | Default Model Alias Example |
| --- | --- | --- | --- |
| **Ollama** | `http://127.0.0.1:11434/v1` | `ollama` | `qwen2.5-coder:14b` or `gemma3:12b` |
| **LM Studio** | `http://127.0.0.1:1234/v1` | `lm-studio` | Exact model identifier shown in Server tab |
| **llama.cpp (`llama-server`)** | `http://127.0.0.1:8080/v1` | `local` | `tier1-local` (or loaded GGUF alias) |
| **vLLM** | `http://127.0.0.1:8000/v1` | `local` | Served Hugging Face model ID |

---

## 2. VRAM, Quantization & Context Window Guide (12GB+ GPUs)

**Golden Rule:** Do **not** set context length to 64k–128k locally. Unquantized KV cache blows past VRAM, spills layers onto system RAM, and craters throughput from ~60 tok/s down to ~3 tok/s. With `context-diet.skill.md`, Tier 1 prompts stay under 12k tokens—**16k context is the sweet spot**.

| GPU VRAM | Recommended Models | Quantization | Context Window | KV Cache | Expected Speed |
| --- | --- | --- | --- | --- | --- |
| **12 GB** (RTX 3060 12G, 4070, 4070 Ti) | `qwen2.5-coder:7b`, `gemma3:12b`, or `qwen2.5-coder:14b` | `Q4_K_M` | `16384` (16k) | `q8_0` + Flash Attn | 45–110 tok/s |
| **16 GB** (RTX 4060 Ti 16G, 4080, 5070 Ti) | `qwen2.5-coder:14b`, `gemma3:12b` | `Q4_K_M` or `Q5_K_M` | `16384`–`32768` | `q8_0` + Flash Attn | 50–85 tok/s |
| **24 GB+** (RTX 3090/4090/5090, Mac 32GB+ unified) | `qwen2.5-coder:32b`, `gemma3:27b` | `Q4_K_M` | `16384`–`32768` | `q8_0` + Flash Attn | 35–65 tok/s |

> **12 GB VRAM tip:** On a 12 GB card, `qwen2.5-coder:7b-instruct-q4_K_M` (~4.7 GB weights) leaves massive headroom for 16k–32k context and runs blazingly fast. If you use a 12B–14B `Q4_K_M` model (~8–9 GB weights), **enable Flash Attention + `q8_0` KV cache** and cap context at **16384** to prevent OOM or silent CPU offload.

---

## 3. Runtime Setup Commands

### Option A: Ollama (Fastest Setup)

```bash
# 1. Pull a fast Tier 1 model (pick 7b or 14b based on VRAM)
ollama pull qwen2.5-coder:14b
# or: ollama pull gemma3:12b

# 2. Enable Flash Attention + 8-bit KV cache (cuts KV VRAM ~50%)
export OLLAMA_FLASH_ATTENTION=1
export OLLAMA_KV_CACHE_TYPE=q8_0
export OLLAMA_MAX_LOADED_MODELS=1
export OLLAMA_NUM_PARALLEL=1

# 3. Create a locked-context alias so Ollama never defaults to 2k/4k or blows VRAM
cat <<'EOF' > /tmp/Modelfile.tier1
FROM qwen2.5-coder:14b
PARAMETER num_ctx 16384
PARAMETER temperature 0.1
EOF
ollama create tier1-scout-local -f /tmp/Modelfile.tier1
```

### Option B: LM Studio (GUI)

1. Download a `Q4_K_M` GGUF of `Qwen2.5-Coder-7B/14B-Instruct` or `Gemma-3-12B-IT`.
2. In **Developer → Load Settings**:
   - **GPU Offload:** Max (all layers on GPU)
   - **Context Length:** `16384`
   - **Flash Attention:** Enabled
   - **K / V Cache Quantization:** `Q8_0`
3. Start the **Local Server** on port `1234` (`http://127.0.0.1:1234/v1`).

### Option C: llama.cpp (`llama-server`)

```bash
llama-server \
  -m ~/models/qwen2.5-coder-14b-instruct-q4_k_m.gguf \
  --alias tier1-scout-local \
  --host 127.0.0.1 --port 8080 \
  -ngl 99 \
  -c 16384 \
  -fa \
  --cache-type-k q8_0 \
  --cache-type-v q8_0 \
  --parallel 1
```

### Option D: vLLM (Linux / NVIDIA)

```bash
vllm serve Qwen/Qwen2.5-Coder-14B-Instruct-AWQ \
  --served-model-name tier1-scout-local \
  --host 127.0.0.1 --port 8000 \
  --quantization awq \
  --max-model-len 16384 \
  --gpu-memory-utilization 0.88 \
  --kv-cache-dtype fp8
```

---

## 4. Plug Into `openrouter-litellm.yaml` (With Cloud Fallback)

Replace the `tier1-scout` block in `configs/openrouter-litellm.yaml` with your local server. Notice the `openai/` prefix—LiteLLM uses it for any OpenAI-compatible local server:

```yaml
  - model_name: tier1-scout
    litellm_params:
      model: openai/tier1-scout-local   # matches Ollama/llama-server/vLLM alias
      api_base: http://127.0.0.1:11434/v1
      api_key: ollama
      max_tokens: 2048
      temperature: 0.1
      timeout: 45
```

Because `router_settings.fallbacks` already maps `tier1-scout` → `["tier1-fallback"]`, if your local server is stopped or times out, LiteLLM seamlessly fails over to OpenRouter's cheap cloud Tier 1 model.

---

## 5. 10-Second Smoke Test

Verify your local Tier 1 responds through LiteLLM (or hit the local `api_base` directly):

```bash
curl -s http://127.0.0.1:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "tier1-scout",
    "max_tokens": 64,
    "messages": [{"role": "user", "content": "Reply with OK and your role in 5 words."}]
  }'
```
