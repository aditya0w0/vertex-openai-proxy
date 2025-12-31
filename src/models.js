// Available Vertex AI models via OpenAI-compatible API
// All models tested and working as of Dec 2024
export const MODELS = {
  // =============================================================================
  // GEMINI MODELS (Google) - Work immediately, no quota request needed
  // =============================================================================
  GEMINI_3_PRO_PREVIEW: "google/gemini-3-pro-preview",       // Latest Gemini 3
  GEMINI_3_FLASH: "google/gemini-3-flash-preview",           // Fast, Thinking

  // =============================================================================
  // MODEL GARDEN MaaS (Partner models via OpenAI-compatible endpoint)
  // =============================================================================
  // Kimi K2 (Moonshot AI) - region: global
  KIMI_K2_THINKING: "moonshotai/kimi-k2-thinking-maas",


  // Qwen (Alibaba) - region: us-south1
  QWEN_CODER: "qwen/qwen3-coder-480b-a35b-instruct-maas",

  // GPT-OSS (OpenAI open weights) - region: us-central1
  GPT_OSS_120B: "openai/gpt-oss-120b-maas",
  DEEPSEEK_V32: "deepseek-ai/deepseek-v3.2-maas", // DeepSeek V3 (Standard)

  // Llama (Meta) - region: us-central1
  LLAMA_32_90B: "meta/llama-3.2-90b-vision-instruct-maas",
  LLAMA_31_405B: "meta/llama-3.1-405b-instruct-maas",
  LLAMA_31_70B: "meta/llama-3.1-70b-instruct-maas",
};
