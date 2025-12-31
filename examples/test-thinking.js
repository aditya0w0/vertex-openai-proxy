import OpenAI from 'openai';
import dotenv from 'dotenv';
dotenv.config();

const client = new OpenAI({
    apiKey: process.env.PROXY_API_KEY || 'sk-proxy-d73131b5df968c4703b1bc76e0e31df7',
    baseURL: 'http://localhost:3000/v1',
});

// Models to test for reasoning
const MODELS_TO_TEST = [
    'google/gemini-3-pro-preview',
    'google/gemini-3-flash-preview',
    'moonshotai/kimi-k2-thinking-maas',
    'deepseek-ai/deepseek-v3.2-maas', // Control (might not think)
    'qwen/qwen3-coder-480b-a35b-instruct-maas', // Check if it thinks
    'openai/gpt-oss-120b-maas'
];

const PROMPT = "How many 'r's are in the word strawberry? Think step by step.";

async function testModel(modelName) {
    console.log(`\n🧪 Testing: ${modelName}`);
    try {
        const start = Date.now();
        const completion = await client.chat.completions.create({
            model: modelName,
            messages: [{ role: 'user', content: PROMPT }],
            max_tokens: 8192, // Server maps this if needed, or we send max_completion_tokens?
            // Let's send max_completion_tokens to see if server mapping works
            max_completion_tokens: 2000,
        });
        const duration = Date.now() - start;

        console.log(`✅ Status: OK (${duration}ms)`);
        console.log(`📝 Content Preview: ${completion.choices[0].message.content.substring(0, 200)}...`);

        // Check for reasoning fields (if any non-standard ones exist)
        const msg = completion.choices[0].message;
        if (msg.reasoning_content) {
            console.log(`🧠 Reasoning Content Found! (Length: ${msg.reasoning_content.length})`);
        } else {
            console.log(`❌ No 'reasoning_content' field.`);
            // Check if content looks like reasoning (has <think> or "Step 1")
            if (msg.content.includes('<think>') || msg.content.includes('Step 1')) {
                console.log(`⚠️ Reasoning detected inside content (Chain of Thought).`);
            }
        }

    } catch (error) {
        console.error(`❌ Failed: ${error.message}`);
        if (error.status) console.error(`   Status: ${error.status}`);
    }
}

async function run() {
    console.log('🚀 Blast Testing Reasoning Capabilities...');
    for (const model of MODELS_TO_TEST) {
        await testModel(model);
    }
}

run();
