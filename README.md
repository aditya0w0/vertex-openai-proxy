# OpenAI-Compatible Vertex AI Proxy

This project provides an OpenAI-compatible API endpoint that proxies requests to Google Cloud Vertex AI Model Garden MaaS models. It allows you to use models like Gemini, Kimi, Qwen, and Llama with any OpenAI SDK or client using your own GCP credentials.

## 🚀 Quick Start

### 1. Start the Server
```bash
npm start
```
*The server runs on `http://localhost:3000`*

### 2. Run Tests
```bash
node examples/test-maas-models.js
```

---

## 🔑 Authentication

**API Key Required:**
You must provide the API key in the `Authorization` header:

`Authorization: Bearer sk-proxy-d73131b5df968c4703b1bc76e0e31df7`

## 🧠 Supported Models

| Model Name | ID | Context Window | Vision | Region |
|------------|----|----------------|--------|--------|
| **Gemini 3.0 Pro** | `google/gemini-3-pro-preview` | **1,000,000** | ✅ | Global |
| **Gemini 2.0 Flash** | `google/gemini-2.0-flash` | **1,000,000** | ✅ | US-Central1 |
| **Kimi K2 Thinking** | `moonshotai/kimi-k2-thinking-maas` | **262,144** | ❌ | Global |
| **Qwen 3 Coder** | `qwen/qwen3-coder-480b-a35b-instruct-maas` | **256,000** | ❌ | US-South1 |
| **DeepSeek V3.2** | `deepseek-ai/deepseek-v3.2-maas` | **163,840** | ❌ | Global |
| **Llama 3.2 Vision** | `meta/llama-3.2-90b-vision-instruct-maas` | **128,000** | ✅ | US-Central1 |
| **GPT-OSS 120B** | `openai/gpt-oss-120b-maas` | **8,192** | ❌ | US-Central1 |

*Note: "Vision" means the model natively describes images. All models except GPT-OSS support Function Calling.*

---

## ⚙️ Configuration

The `.env` file is already configured:

```ini
VERTEX_PROJECT_ID=gen-lang-client-0702146112
VERTEX_LOCATION=us-central1
PORT=3000
PROXY_API_KEY=sk-proxy-d73131b5df968c4703b1bc76e0e31df7
```

## 🛠 Usage Examples

### Python SDK
```python
from openai import OpenAI

client = OpenAI(
    api_key="sk-proxy-d73131b5df968c4703b1bc76e0e31df7",
    base_url="http://localhost:3000/v1"
)

response = client.chat.completions.create(
    model="google/gemini-3-pro-preview",
    messages=[{"role": "user", "content": "Write a Python function to sort a list."}],
    max_tokens=2000
)

print(response.choices[0].message.content)
```

### cURL
```bash
curl http://localhost:3000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-proxy-d73131b5df968c4703b1bc76e0e31df7" \
  -d '{
    "model": "google/gemini-2.0-flash",
    "messages": [{"role": "user", "content": "Hello!"}]
  }'
```

### Coding Agent Configuration
If using this with a coding agent (like Cursor, Aider, etc.), use the following settings:
- **Base URL:** `http://localhost:3000/v1`
- **API Key:** `sk-proxy-d73131b5df968c4703b1bc76e0e31df7`
- **Model Name:** `google/gemini-3-pro-preview` or `qwen/qwen3-coder-480b-a35b-instruct-maas`

## ⚠️ Important Notes
- **Claude Models:** Removed due to valid quota limitation (requires sales contact).
- **Gemini 3.0:** If responses get cut off, increase `max_tokens`. The proxy defaults to `8192` if you don't specify it.
- **Regions:** Do not manually set regions in your client. The server routes requests to the correct GCP region (Global, US-Central1, US-South1) automatically.

## 🤖 "Senior Developer" Persona & Skills

The proxy automatically injects a "Senior Developer" persona into every request to ensure high-quality, engineered responses.

### Configuration
You can customize the AI's behavior by editing the files in the `config/` directory:
- **`config/persona.md`**: Defines *who* the AI is (default: Expert Senior Developer).
- **`config/skills.md`**: Defines *what* principles it follows (default: TDD, Systematic Debugging, "Iron Law" protocols).

Changes to these files take effect immediately (no restart required).

### 🛡️ DeepSeek V3.2 Reliability
DeepSeek V3.2 uses a **Multi-Region Fallback** strategy. If the request fails in the default region (`us-central1`), the proxy automatically retries in:
1. `us-east1`
2. `us-east4`
3. `global`

*Note: This ensures maximum uptime even if a specific region is experiencing outages.*
