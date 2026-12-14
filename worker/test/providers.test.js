import test from 'node:test';
import assert from 'node:assert/strict';
import { streamAnswer } from '../src/providers.js';
test('compatible endpoint uses server configuration and normalizes SSE', async()=>{
 const original=globalThis.fetch;
 try{
  globalThis.fetch=async(url,init)=>{
   assert.equal(url,'https://example.test/v1/chat/completions');
   assert.equal(init.headers.Authorization,'Bearer fake-test-key');
   const body=JSON.parse(init.body);assert.equal(body.model,'test-model');assert.equal(body.messages[0].role,'system');
   return new Response('data: {"model":"test-model","choices":[{"delta":{"content":"answer"}}]}\n\ndata: {"choices":[{"finish_reason":"length"}]}\n\ndata: [DONE]\n\n');
  };
  const chunks=[];
  const r=await streamAnswer({MODEL_PROVIDER:'openai-compatible',MODEL:'test-model',MODEL_API_KEY:'fake-test-key',MODEL_BASE_URL:'https://example.test/v1'},{instructions:'rules',library:'evidence',messages:[{role:'user',content:'question'}],maxTokens:10},x=>chunks.push(x));
  assert.deepEqual(chunks,['answer']);assert.equal(r.stopReason,'max_tokens');
 }finally{globalThis.fetch=original}
});
test('rejects unsafe endpoint and unknown provider',async()=>{
 const args={instructions:'',library:'',messages:[],maxTokens:10};
 await assert.rejects(streamAnswer({MODEL_PROVIDER:'openai-compatible',MODEL:'x',MODEL_API_KEY:'fake-test-key',MODEL_BASE_URL:'http://example.test'},args,()=>{}),/Invalid model endpoint/);
 await assert.rejects(streamAnswer({MODEL_PROVIDER:'unknown'},args,()=>{}),/Unsupported/);
});
