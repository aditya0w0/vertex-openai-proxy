import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import OpenAI from 'openai';
import { GoogleAuth } from 'google-auth-library';

import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { MODELS } from './models.js'; // Import supported models

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Request Logger
app.use((req, res, next) => {
  console.log(`📨 ${req.method} ${req.originalUrl}`);
  next();
});

const PROJECT_ID = process.env.VERTEX_PROJECT_ID;
const LOCATION = process.env.VERTEX_LOCATION || 'us-central1';
const PORT = process.env.PORT || 3000;
const PROXY_API_KEY = process.env.PROXY_API_KEY;

// Default configuration for "wild" coding agent usage
const DEFAULT_MAX_TOKENS = 8192;

// Model context limits (in characters, ~4 chars per token as rough estimate)
// Conservative limits to leave room for response
const MODEL_CONTEXT_LIMITS = {
  'google/gemini-3': 3500000,    // ~900K tokens
  'google/gemini-2': 3500000,    // ~900K tokens  
  'moonshotai/': 1000000,        // ~250K tokens (Kimi K2)
  'deepseek-ai/': 600000,        // ~150K tokens
  'openai/gpt-oss': 400000,      // ~100K tokens
  'qwen/': 400000,               // ~100K tokens
  'meta/llama': 400000,          // ~100K tokens
  'default': 400000              // Safe default
};

function getContextLimit(model) {
  for (const [prefix, limit] of Object.entries(MODEL_CONTEXT_LIMITS)) {
    if (model && model.startsWith(prefix)) return limit;
  }
  return MODEL_CONTEXT_LIMITS.default;
}

// Truncate messages to fit within model's context limit
function truncateMessages(messages, model) {
  const limit = getContextLimit(model);
  let totalSize = JSON.stringify(messages).length;

  if (totalSize <= limit) return messages;

  console.warn(`⚠️ TRUNCATING: ${(totalSize / 1024).toFixed(0)}KB → ${(limit / 1024).toFixed(0)}KB limit`);

  // Keep system message and last few user messages, truncate middle
  const systemMsg = messages.find(m => m.role === 'system');
  const nonSystemMsgs = messages.filter(m => m.role !== 'system');

  // Keep last 10 messages minimum (most recent context)
  const keepLast = Math.min(10, nonSystemMsgs.length);
  let truncated = nonSystemMsgs.slice(-keepLast);

  // If still too big, truncate content of each message
  totalSize = JSON.stringify([systemMsg, ...truncated].filter(Boolean)).length;
  if (totalSize > limit) {
    const maxPerMsg = Math.floor(limit / (truncated.length + 1));
    truncated = truncated.map(msg => ({
      ...msg,
      content: typeof msg.content === 'string' && msg.content.length > maxPerMsg
        ? msg.content.slice(0, maxPerMsg) + '\n...[truncated]'
        : msg.content
    }));
  }

  const result = systemMsg ? [systemMsg, ...truncated] : truncated;
  console.log(`📏 Truncated to ${result.length} messages (${(JSON.stringify(result).length / 1024).toFixed(0)}KB)`);
  return result;
}

if (!PROJECT_ID || PROJECT_ID === 'your-gcp-project-id') {
  console.error('❌ VERTEX_PROJECT_ID is not set (or still a placeholder).');
  console.error('   Fix: set it in .env (recommended) or export it in your shell.');
  console.error('   Example: VERTEX_PROJECT_ID=your-real-gcp-project-id');
  console.error('   Tip: run ./setup.sh again if needed.');
  process.exit(1);
}

// Cache for access tokens
let tokenCache = {
  token: null,
  expiryTime: null
};

// Model to region mapping (auto-detect based on model prefix)
const MODEL_REGIONS = {
  'google/gemini-3': ['global'],    // Gemini 3 requires global
  'moonshotai/': ['global'],
  'deepseek-ai/': ['global', 'us-east1', 'us-central1', 'us-east4'], // Global verified working
  'deepseek-': ['us-east1', 'us-central1', 'us-east4', 'global'], // Legacy fallback
  'openai/': ['global', 'us-central1'], // GPT-OSS: Global offers higher availability
  'qwen/': ['us-south1'],
  // Default: uses LOCATION env var (us-central1)
};

function getRegionsForModel(model) {
  for (const [prefix, regions] of Object.entries(MODEL_REGIONS)) {
    if (model && model.startsWith(prefix)) {
      return Array.isArray(regions) ? regions : [regions];
    }
  }
  return [LOCATION]; // Default region as single-item array
}

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function retryWithBackoff(fn, retries = 10, initialDelay = 1000) {
  let attempt = 0;
  while (attempt <= retries) {
    try {
      if (attempt > 0) console.log(`🔄 Retry Attempt ${attempt}/${retries}...`);
      const result = await fn();

      // Validate response isn't empty (common "no response" cause)
      if (result && result.choices && result.choices.length === 0) {
        throw new Error('Empty response from model');
      }

      if (attempt > 0) console.log(`✅ Retry Success on Attempt ${attempt}`);
      return result;
    } catch (error) {
      console.error(`❌ Attempt ${attempt} failed: ${error.message} (${error.status || error.code || 'unknown'})`);
      if (attempt === retries) throw error;

      const status = error.status || error.code || 500;
      const message = (error.message || '').toLowerCase();

      // Retry on: 429, 5xx, connection errors, timeouts, empty responses
      const isRetryable =
        status === 429 ||
        status >= 500 ||
        message.includes('timeout') ||
        message.includes('econnreset') ||
        message.includes('socket hang up') ||
        message.includes('empty response');

      if (!isRetryable) throw error;

      const backoff = initialDelay * Math.pow(2, attempt);
      const delay = Math.min(backoff, 30000); // Cap at 30 seconds
      console.warn(`⚠️ Retryable Error (${status}). Retrying in ${delay}ms... (Attempt ${attempt + 1}/${retries})`);
      await sleep(delay);
      attempt++;
    }
  }
}


async function getAccessToken() {
  const now = Date.now();

  // Refresh token if expired or about to expire (5 min buffer)
  if (!tokenCache.token || !tokenCache.expiryTime || tokenCache.expiryTime - now < 300000) {
    const auth = new GoogleAuth({
      scopes: ['https://www.googleapis.com/auth/cloud-platform'],
    });

    const client = await auth.getClient();
    const { token } = await client.getAccessToken();

    // Tokens typically expire in 1 hour
    tokenCache.token = token;
    tokenCache.expiryTime = now + 3600000;
  }

  return tokenCache.token;
}

function getVertexClient(region = LOCATION, apiVersion = 'v1') {
  // Using v1 endpoint as per official docs, but allow override (e.g. for DeepSeek v1beta1)
  const baseURL = region === 'global'
    ? `https://aiplatform.googleapis.com/${apiVersion}/projects/${PROJECT_ID}/locations/global/endpoints/openapi`
    : `https://${region}-aiplatform.googleapis.com/${apiVersion}/projects/${PROJECT_ID}/locations/${region}/endpoints/openapi`;

  return new OpenAI({
    apiKey: tokenCache.token,
    baseURL,
    timeout: 300000, // 5 minute timeout for large context requests
    maxRetries: 0,   // We handle retries ourselves with retryWithBackoff
  });
}

async function loadSystemPrompt() {
  try {
    const configDir = path.join(__dirname, '../config');
    let systemPrompt = '';

    // Load Persona
    try {
      const persona = await fs.readFile(path.join(configDir, 'persona.md'), 'utf8');
      if (persona.trim()) {
        systemPrompt += `PERSONA:\n${persona.trim()}\n\n`;
      }
    } catch (e) { /* ignore missing file */ }

    // Load Skills
    try {
      const skills = await fs.readFile(path.join(configDir, 'skills.md'), 'utf8');
      if (skills.trim()) {
        systemPrompt += `SKILLS/EXPERTISE:\n${skills.trim()}\n\n`;
      }
    } catch (e) { /* ignore missing file */ }

    return systemPrompt.trim();
  } catch (error) {
    console.warn('Failed to load system prompt:', error);
    return '';
  }
}


// Auth Middleware
app.use((req, res, next) => {
  // Only protect /v1/ routes
  if (!req.path.startsWith('/v1/')) {
    return next();
  }

  // If no API key is configured, warn but allow (or fail depending on security stance)
  if (!PROXY_API_KEY) {
    console.warn('⚠️ PROXY_API_KEY not set in .env! Server is insecure.');
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: {
        message: 'Missing or invalid Authorization header. Use "Bearer <PROXY_API_KEY>"',
        type: 'auth_error',
        code: 401
      }
    });
  }

  const token = authHeader.split(' ')[1];
  if (token !== PROXY_API_KEY) {
    return res.status(401).json({
      error: {
        message: 'Invalid API key',
        type: 'auth_error',
        code: 401
      }
    });
  }

  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'vertex-openai-proxy' });
});

// List models endpoint (OpenAI compatible)
// List models endpoint (OpenAI compatible)
app.get('/v1/models', (req, res) => {
  const modelList = Object.values(MODELS).map(id => ({
    id: id,
    object: 'model',
    created: 1677610602,
    owned_by: 'vertex-ai-proxy'
  }));

  res.json({
    object: 'list',
    data: modelList
  });
});

// Chat completions endpoint (OpenAI compatible)
app.post('/v1/chat/completions', async (req, res) => {
  // Track if client disconnected (use res.on, not req.on - req fires on body end)
  let clientDisconnected = false;
  res.on('close', () => {
    if (!res.writableEnded) {
      clientDisconnected = true;
      console.log('⚡ Client disconnected');
    }
  });

  try {
    await getAccessToken();

    const model = req.body.model;
    const isStreaming = req.body.stream === true;
    const targetRegions = getRegionsForModel(model);

    // Log context size
    const contextSize = JSON.stringify(req.body.messages || []).length;
    const msgCount = req.body.messages?.length || 0;
    console.log(`📤 ${model} | ${msgCount} msgs | ${(contextSize / 1024).toFixed(1)}KB${isStreaming ? ' | streaming' : ''}`);

    if (contextSize > 500000) {
      console.warn(`⚠️ LARGE CONTEXT WARNING: ${(contextSize / 1024).toFixed(0)}KB`);
    }

    // Sanitize Payload for Vertex AI
    delete req.body.n;
    delete req.body.logit_bias;
    delete req.body.logprobs;
    delete req.body.top_logprobs;
    delete req.body.stream_options;

    // Map max_completion_tokens -> max_tokens
    if (req.body.max_completion_tokens) {
      req.body.max_tokens = req.body.max_tokens || req.body.max_completion_tokens;
      delete req.body.max_completion_tokens;
    }

    // Inject System Prompt
    const systemPrompt = await loadSystemPrompt();
    if (systemPrompt && !req.body.messages?.some(m => m.role === 'system')) {
      req.body.messages = req.body.messages || [];
      req.body.messages.unshift({ role: 'system', content: systemPrompt });
    }

    // Auto-truncate to fit model's context limit
    req.body.messages = truncateMessages(req.body.messages || [], model);

    // Set default max_tokens
    if (!req.body.max_tokens) {
      req.body.max_tokens = DEFAULT_MAX_TOKENS;
    }

    // Region Fallback Loop
    let lastError = null;

    for (const region of targetRegions) {
      if (clientDisconnected) {
        console.log('⚡ Aborting - client disconnected');
        return;
      }

      try {
        const vertexClient = getVertexClient(region);

        if (isStreaming) {
          // Set headers BEFORE making the request
          if (!res.headersSent) {
            res.setHeader('Content-Type', 'text/event-stream');
            res.setHeader('Cache-Control', 'no-cache');
            res.setHeader('Connection', 'keep-alive');
            res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering
            res.flushHeaders();
          }

          // Keep-alive ping every 15 seconds during initial model loading
          let keepAliveInterval = setInterval(() => {
            if (!clientDisconnected && !res.writableEnded) {
              res.write(': keep-alive\n\n');
            }
          }, 15000);

          try {
            const stream = await vertexClient.chat.completions.create(req.body);
            let chunkCount = 0;
            let hasError = false;

            for await (const chunk of stream) {
              if (clientDisconnected) {
                console.log('⚡ Client gone, stopping stream');
                break;
              }

              try {
                // Validate chunk structure
                if (!chunk || typeof chunk !== 'object') {
                  console.warn('⚠️ Invalid chunk received, skipping');
                  continue;
                }

                chunkCount++;
                res.write(`data: ${JSON.stringify(chunk)}\n\n`);

                // Check for finish_reason to detect truncation
                const finishReason = chunk.choices?.[0]?.finish_reason;
                if (finishReason === 'length') {
                  console.warn('⚠️ Response truncated (MAX_TOKENS)');
                }
              } catch (chunkError) {
                console.error(`❌ Chunk ${chunkCount} error:`, chunkError.message);
                hasError = true;
                // Continue processing remaining chunks
              }
            }

            if (!clientDisconnected && !res.writableEnded) {
              res.write('data: [DONE]\n\n');
              res.end();
            }

            clearInterval(keepAliveInterval);
            console.log(`✅ Stream done: ${chunkCount} chunks${hasError ? ' (with errors)' : ''}`);
            return;
          } catch (streamError) {
            clearInterval(keepAliveInterval);
            throw streamError;
          }
        } else {
          // Non-streaming with retry
          const completion = await retryWithBackoff(() =>
            vertexClient.chat.completions.create(req.body)
          );
          res.json(completion);
          console.log('✅ Completion done');
          return;
        }
      } catch (error) {
        console.warn(`⚠️ ${region} failed: ${error.message}`);
        lastError = error;

        // For streaming, if headers already sent, we can't retry - fail gracefully
        if (isStreaming && res.headersSent) {
          res.write(`data: ${JSON.stringify({ error: { message: 'Stream interrupted, please retry' } })}\n\n`);
          res.end();
          return;
        }
      }
    }

    // All regions failed
    console.error('❌ All regions failed');
    throw lastError || new Error('All regions failed');

  } catch (error) {
    console.error('❌ Chat error:', error.message);
    if (!res.headersSent) {
      res.status(error.status || 500).json({
        error: {
          message: error.message,
          type: 'vertex_error',
          code: error.code
        }
      });
    } else if (!res.writableEnded) {
      res.end();
    }
  }
});

// Streaming chat completions endpoint
app.post('/v1/chat/completions/stream', async (req, res) => {
  try {
    await getAccessToken();

    const model = req.body.model;
    const targetRegions = getRegionsForModel(model);

    // Sanitize Payload
    delete req.body.n;
    delete req.body.logit_bias;
    delete req.body.logprobs;
    delete req.body.top_logprobs;
    delete req.body.top_logprobs;
    if (req.body.stream_options) delete req.body.stream_options;

    // Map max_completion_tokens -> max_tokens
    if (req.body.max_completion_tokens) {
      if (!req.body.max_tokens) {
        req.body.max_tokens = req.body.max_completion_tokens;
      }
      delete req.body.max_completion_tokens;
    }

    // Inject System Prompt from config files
    const systemPrompt = await loadSystemPrompt();
    if (systemPrompt) {
      if (!req.body.messages) req.body.messages = [];
      console.log('🔹 Injecting system prompt (streaming endpoint)');
      req.body.messages.unshift({
        role: 'system',
        content: systemPrompt
      });
    }

    // Enable streaming
    const requestBody = { ...req.body, stream: true };

    // Region Fallback Loop
    let lastError = null;

    for (const region of targetRegions) {
      try {
        console.log(`📤 Request to ${model} via ${region} (streaming endpoint)`);
        const vertexClient = getVertexClient(region);

        await retryWithBackoff(async () => {
          const stream = await vertexClient.chat.completions.create(requestBody);

          if (!res.headersSent) {
            res.setHeader('Content-Type', 'text/event-stream');
            res.setHeader('Cache-Control', 'no-cache');
            res.setHeader('Connection', 'keep-alive');
          }

          for await (const chunk of stream) {
            res.write(`data: ${JSON.stringify(chunk)}\n\n`);
          }

          res.write('data: [DONE]\n\n');
          res.end();
        });
        return; // Success
      } catch (error) {
        console.warn(`⚠️ Failed in ${region}: ${error.status || 'unknown error'}`);
        lastError = error;
      }
    }

    console.error('❌ All fallback regions failed.');
    throw lastError || new Error('All regions failed');
  } catch (error) {
    console.error('Error in streaming chat completion:', error);
    if (!res.headersSent) {
      res.status(error.status || 500).json({
        error: {
          message: error.message,
          type: 'vertex_error',
          code: error.code
        }
      });
    }
  }
});

// Completions endpoint (legacy OpenAI API)
app.post('/v1/completions', async (req, res) => {
  try {
    await getAccessToken();

    const model = req.body.model;
    const targetRegions = getRegionsForModel(model);

    // Region Fallback Loop
    let lastError = null;

    for (const region of targetRegions) {
      try {
        const vertexClient = getVertexClient(region);
        const completion = await vertexClient.completions.create(req.body);
        res.json(completion);
        return; // Success
      } catch (error) {
        console.warn(`⚠️ Failed in ${region}: ${error.status || 'unknown error'}`);
        lastError = error;
      }
    }
    throw lastError || new Error('All regions failed');
  } catch (error) {
    console.error('Error in completion:', error);
    res.status(error.status || 500).json({
      error: {
        message: error.message,
        type: 'vertex_error',
        code: error.code
      }
    });
  }
});

// Embeddings endpoint
app.post('/v1/embeddings', async (req, res) => {
  try {
    const vertexClient = await getVertexClient();
    const embeddings = await vertexClient.embeddings.create(req.body);
    res.json(embeddings);
  } catch (error) {
    console.error('Error in embeddings:', error);
    res.status(error.status || 500).json({
      error: {
        message: error.message,
        type: 'vertex_error',
        code: error.code
      }
    });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: {
      message: 'Internal server error',
      type: 'internal_error'
    }
  });
});

const server = app.listen(PORT, () => {
  console.log(`🚀 OpenAI-compatible Vertex AI proxy server running on port ${PORT}`);
  console.log(`📍 Project ID: ${PROJECT_ID}`);
  console.log(`📍 Location: ${LOCATION}`);
  console.log(`\nEndpoints:`);
  console.log(`  - Health: http://localhost:${PORT}/health`);
  console.log(`  - Models: http://localhost:${PORT}/v1/models`);
  console.log(`  - Chat: http://localhost:${PORT}/v1/chat/completions`);
  console.log(`\nUse this as your OpenAI base URL in any OpenAI SDK!`);
});

// Increase server timeout to 10 minutes (600,000 ms) for large context processing
server.setTimeout(600000);
