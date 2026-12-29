// Provider-neutral interface: streamAnswer(env, request, emit, emitEvent) -> {model, usage, stopReason}.
// emitEvent carries live-search events: {type:'searching'} and {type:'web_source', n, url, title}.
// Model/provider selected only by server configuration, never by browser input.
import Anthropic from '@anthropic-ai/sdk';
import { streamOpenRouter } from './openrouter.js';

const MAX_CONTINUATIONS = 4; // long server-side searches can pause and need resuming

export async function streamAnswer(env, request, emit, emitEvent = async () => {}) {
  const {instructions, library, messages, maxTokens, context, webSearchUses = 0} = request;
  const provider = env.MODEL_PROVIDER || 'openrouter';
  if (provider === 'openrouter') return streamOpenRouter(env, request, emit, emitEvent);
  if (provider === 'anthropic') {
    const client = new Anthropic({apiKey: env.ANTHROPIC_API_KEY});
    const system = [{type:'text',text:instructions},{type:'text',text:library,cache_control:{type:'ephemeral'}}];
    if (context) system.push({type:'text',text:context});
    // Direct calls only: search results go straight to the model, with no code execution step.
    const tools = webSearchUses > 0 ? [{type:'web_search_20260318',name:'web_search',max_uses:webSearchUses,allowed_callers:['direct']}] : null;
    const turns = [...messages], webSources = new Map();
    let final, searches = 0;
    for (let round = 0; ; round++) {
      const stream = client.beta.messages.stream({
        model: env.MODEL || 'claude-opus-5-5',
        max_tokens: maxTokens,
        thinking: {type:'adaptive'},
        output_config: {effort: env.EFFORT || 'low'},
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system,
        messages: turns,
        ...(tools ? {tools} : {}),
      });
      let cited = new Set();
      for await (const event of stream) {
        if (event.type==='content_block_start') {
          cited = new Set();
          if (event.content_block?.type==='server_tool_use') await emitEvent({type:'searching'});
        } else if (event.type==='content_block_delta' && event.delta.type==='text_delta') await emit(event.delta.text);
        else if (event.type==='content_block_delta' && event.delta.type==='citations_delta') {
          const c = event.delta.citation;
          if (c?.type==='web_search_result_location' && /^https?:\/\//i.test(c.url || '')) {
            if (!webSources.has(c.url)) {
              const source = {n:webSources.size+1,url:c.url,title:c.title || c.url};
              webSources.set(c.url, source);
              await emitEvent({type:'web_source',...source});
            }
            cited.add(webSources.get(c.url).n);
          }
        } else if (event.type==='content_block_stop' && cited.size) {
          await emit([...cited].map(n => ` [web-${n}]`).join(''));
          cited = new Set();
        }
      }
      final = await stream.finalMessage();
      searches += final.usage?.server_tool_use?.web_search_requests || 0;
      if (final.stop_reason !== 'pause_turn' || round >= MAX_CONTINUATIONS) break;
      turns.push({role:'assistant',content:final.content});
    }
    return {model:final.model,usage:{...final.usage,...(tools ? {web_searches:searches} : {})},stopReason:final.stop_reason==='pause_turn' ? 'max_tokens' : final.stop_reason};
  }
  if(provider === 'openai-compatible') {
    if(!env.MODEL || !env.MODEL_API_KEY || !env.MODEL_BASE_URL) throw new Error('Model provider configuration incomplete');
    const base=new URL(env.MODEL_BASE_URL);
    if(base.protocol!=='https:' || base.username || base.password || base.search || base.hash) throw new Error('Invalid model endpoint');
    const response=await fetch(base.href.replace(/\/$/,'')+'/chat/completions',{
      method:'POST',
      headers:{'Authorization':'Bearer '+env.MODEL_API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({model:env.MODEL,max_tokens:maxTokens,stream:true,messages:[{role:'system',content:instructions+'\n\n'+library+(context?'\n\n'+context:'')},...messages]}),
    });
    if(!response.ok){const e=new Error('Model provider request failed');e.status=response.status;throw e}
    if(!response.body)throw new Error('Model provider returned no stream');
    const reader=response.body.getReader(),decoder=new TextDecoder();
    let buffer='',stopReason=null,usage=null,model=env.MODEL;
    async function parseLine(line){
      if(!line.startsWith('data:'))return;
      const payload=line.slice(5).trim();if(!payload||payload==='[DONE]')return;
      const event=JSON.parse(payload);if(event.error)throw Error('Model stream failed');
      model=event.model||model;usage=event.usage||usage;
      const choice=event.choices?.[0];if(!choice)return;
      if(typeof choice.delta?.content==='string')await emit(choice.delta.content);
      if(choice.finish_reason)stopReason=choice.finish_reason==='length'?'max_tokens':choice.finish_reason==='content_filter'?'refusal':choice.finish_reason;
    }
    try{while(true){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});let i;while((i=buffer.indexOf('\n'))>=0){await parseLine(buffer.slice(0,i).trimEnd());buffer=buffer.slice(i+1)}}buffer+=decoder.decode();if(buffer.trim())await parseLine(buffer.trimEnd())}finally{reader.releaseLock()}
    return {model,usage,stopReason};
  }
  throw new Error('Unsupported MODEL_PROVIDER');
}

export function providerError(err){
  if(err instanceof Anthropic.RateLimitError || err?.status===429)return 'The AI service is busy right now. Please try again in a minute.';
  if(err instanceof Anthropic.AuthenticationError || err?.status===401 || err?.status===403)return 'The assistant is not configured correctly (API key).';
  if(err instanceof Anthropic.APIConnectionError)return 'Could not reach the AI service. Please try again.';
  if(err?.status===402)return 'The assistant has reached its spending limit.';
  return 'Something went wrong while answering. Please try again.';
}
