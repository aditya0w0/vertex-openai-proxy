// Test script for all available models
import OpenAI from 'openai';
import { MODELS } from '../src/models.js';

// Configure OpenAI client to use your local proxy server
const client = new OpenAI({
    apiKey: 'sk-proxy-d73131b5df968c4703b1bc76e0e31df7',  // Use the real API key
    baseURL: 'http://localhost:3000/v1'
});

// Test these models
const TEST_MODELS = [
    { key: 'GEMINI_3_PRO_PREVIEW', model: MODELS.GEMINI_3_PRO_PREVIEW },
    { key: 'GEMINI_2_FLASH', model: MODELS.GEMINI_2_FLASH },
    { key: 'KIMI_K2_THINKING', model: MODELS.KIMI_K2_THINKING },
    { key: 'DEEPSEEK_V32', model: MODELS.DEEPSEEK_V32 },
    { key: 'QWEN_CODER', model: MODELS.QWEN_CODER },
    { key: 'GPT_OSS_120B', model: MODELS.GPT_OSS_120B },
];

async function testModel(modelKey, modelId) {
    console.log(`\n🧪 Testing ${modelKey} (${modelId})...`);

    // Prepare request options
    const options = {
        model: modelId,
        messages: [
            { role: 'user', content: 'Say hello in one sentence.' }
        ]
    };

    // Gemini 3 needs explicit high limits for reasoning, others use default (8192)
    if (modelKey.includes('GEMINI_3')) {
        options.max_tokens = 1000;
    }

    try {
        const response = await client.chat.completions.create(options);

        const content = response.choices[0].message.content ||
            response.choices[0].message.reasoning_content ||
            '(thinking model - see reasoning_content)';
        console.log(`✅ ${modelKey}: ${content.substring(0, 80)}...`);
        return { model: modelKey, status: 'success' };
    } catch (error) {
        console.log(`❌ ${modelKey}: ${error.message}`);
        return { model: modelKey, status: 'error', error: error.message };
    }
}

async function runAllTests() {
    console.log('🚀 Testing all models via OpenAI-compatible endpoint...');
    console.log('Make sure the server is running (npm start) first!\n');
    console.log('='.repeat(60));

    const results = [];

    for (const { key, model } of TEST_MODELS) {
        const result = await testModel(key, model);
        results.push(result);
    }

    console.log('\n' + '='.repeat(60));
    console.log('\n📊 Summary:');

    const successful = results.filter(r => r.status === 'success');
    const failed = results.filter(r => r.status === 'error');

    console.log(`   ✅ Passed: ${successful.length}/${results.length}`);
    console.log(`   ❌ Failed: ${failed.length}/${results.length}`);

    if (failed.length > 0) {
        console.log('\n   Failed models:');
        failed.forEach(f => console.log(`   - ${f.model}: ${f.error}`));
    }
}

runAllTests().catch(err => console.error('Fatal error:', err));
