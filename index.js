/**
 * Quick Test Client for Vertex AI Proxy
 * 
 * This demonstrates basic usage of the OpenAI-compatible proxy.
 * Run: node index.js (after starting the server with npm start)
 */

import OpenAI from 'openai';
import { MODELS } from './src/models.js';

// Configure OpenAI client to use local proxy
const client = new OpenAI({
  apiKey: process.env.PROXY_API_KEY || 'sk-proxy-d73131b5df968c4703b1bc76e0e31df7',
  baseURL: 'http://localhost:3000/v1'
});

async function main() {
  console.log('🧪 Testing Vertex AI Proxy...\n');

  try {
    const response = await client.chat.completions.create({
      model: MODELS.GEMINI_3_FLASH,
      messages: [
        { role: 'user', content: 'Write a haiku about coding' }
      ],
      max_tokens: 100
    });

    console.log('✅ Response:', response.choices[0].message.content);
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

main();
