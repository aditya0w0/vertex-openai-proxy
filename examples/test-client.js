// Example client usage
import OpenAI from 'openai';
import { MODELS } from '../src/models.js';

// Configure OpenAI client to use your local proxy server
const client = new OpenAI({
  apiKey: 'dummy-key',  // Not used but required by SDK
  baseURL: 'http://localhost:3000/v1'
});

async function testChatCompletion() {
  console.log('Testing chat completion...\n');
  
  const response = await client.chat.completions.create({
    model: MODELS.GEMINI_15_FLASH,
    messages: [
      { role: 'user', content: 'Write a haiku about coding' }
    ],
    max_tokens: 100
  });

  console.log('Response:', response.choices[0].message.content);
}

async function testStreaming() {
  console.log('\n\nTesting streaming...\n');
  
  const stream = await client.chat.completions.create({
    model: MODELS.GEMINI_15_FLASH,
    messages: [
      { role: 'user', content: 'Count from 1 to 5' }
    ],
    stream: true
  });

  for await (const chunk of stream) {
    process.stdout.write(chunk.choices[0]?.delta?.content || '');
  }
  console.log('\n');
}

// Run examples
console.log('Make sure the server is running (npm start) before running this!\n');

testChatCompletion()
  .then(() => testStreaming())
  .then(() => console.log('\n✅ All tests completed!'))
  .catch(err => console.error('Error:', err.message));

