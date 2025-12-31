// Test script to simulate Copilot's large context requests
import OpenAI from 'openai';
import fs from 'fs';

const client = new OpenAI({
    apiKey: 'sk-proxy-d73131b5df968c4703b1bc76e0e31df7',
    baseURL: 'http://localhost:3000/v1',
    timeout: 300000 // 5 minute timeout for massive payloads
});

async function testLargePayload(model) {
    console.log(`\n=== Testing ${model} with ~4MB payload ===`);

    // Read server.js to simulate large context
    const code = fs.readFileSync('./src/server.js', 'utf8');
    const largeContext = code.repeat(250); // ~4MB (250 * 16KB)

    console.log(`Payload size: ${(largeContext.length / 1024 / 1024).toFixed(2)}MB (${largeContext.split('\n').length} lines)`);

    const start = Date.now();

    try {
        const stream = await client.chat.completions.create({
            model,
            messages: [
                { role: 'user', content: `Summarize in 5 words: ${largeContext}` }
            ],
            stream: true
        });

        let tokens = 0;
        for await (const chunk of stream) {
            tokens++;
            const content = chunk.choices?.[0]?.delta?.content || '';
            if (content) process.stdout.write(content);
        }

        console.log(`\n✅ SUCCESS: ${tokens} chunks in ${Date.now() - start}ms`);
        return true;
    } catch (error) {
        console.log(`\n❌ FAILED: ${error.message} (${Date.now() - start}ms)`);
        return false;
    }
}

// Test each model
const models = [
    'google/gemini-3-flash-preview',
    'moonshotai/kimi-k2-thinking-maas',
    'deepseek-ai/deepseek-v3.2-maas'
];

console.log('Testing large payload handling...\n');

for (const model of models) {
    await testLargePayload(model);
}
