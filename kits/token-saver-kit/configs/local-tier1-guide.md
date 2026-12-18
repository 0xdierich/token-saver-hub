# Run Scout locally with Ollama

Use a local chat model for read-only questions about a small excerpt. This setup doesn't grant filesystem access or change Claude Code's `scout` subagent.

## Try a local request

Install [Ollama](https://ollama.com/download), open the app or run `ollama serve`, then choose a **local** model tag from the [library](https://ollama.com/library). Avoid cloud tags for private work. Check the download size and license before pulling. Memory use depends on the model, context length and concurrent requests.

In Bash:

```bash
read -rp 'Local model tag: ' tag
ollama pull "${tag:?}"
ollama ls
ollama run "$tag" 'Which line calls save()? 1: function submit() { 2: save(); 3: }'
```

Check that the answer identifies line 2. This tests a text response, not tool calling. Before using an agent, verify that the model and client support the tools you need. Restrict Scout to read-only tools in the client.

For an [OpenAI-compatible client](https://docs.ollama.com/openai), use base URL `http://127.0.0.1:11434/v1` and the exact tag from `ollama ls`. If the client requires a key, `ollama` is a placeholder; the local server ignores it. Keep the server on loopback.

## Optional: keep the LiteLLM aliases

Follow the [proxy setup](../README.md#optional-route-requests-through-litellm) for Builder and Architect. In a local copy of [the YAML](openrouter-litellm.yaml), **replace** the `tier1-scout` entry under `model_list` with:

```yaml
  - model_name: tier1-scout
    litellm_params:
      model: os.environ/SCOUT_MODEL
      api_base: http://127.0.0.1:11434/v1
      api_key: ollama
```

In the shell where you set `tag`, use `export SCOUT_MODEL="openai/${tag:?}"` instead of the OpenRouter value. Restart LiteLLM with the edited file. This example assumes both processes run on the same host.

Only `tier1-scout` points to Ollama. Builder and Architect still send prompts to OpenRouter. Do not forward private excerpts to them. The example has no automatic cloud fallback for Scout.
