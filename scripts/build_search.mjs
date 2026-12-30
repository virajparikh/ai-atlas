// Rebuild the public-only universal index. No Notion credentials or private content.
import { readFileSync, writeFileSync } from 'node:fs';
export const build = function(files) {
 const base="https://virajparikh.github.io/ai-atlas/";
 const clean=s=>s.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi," ").replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi," ").replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi," ").replace(/<[^>]*>/g," ").replace(/&(?:amp|lt|gt|quot|apos|nbsp|#39);/g,x=>({"&amp;":"&","&lt;":"<","&gt;":">","&quot;":'"',"&apos;":"'","&#39;":"'","&nbsp;":" "}[x])).replace(/\s+/g," ").trim();
 const slug=s=>s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
 const docs=[],ids=new Set();
 function add(p){if(ids.has(p.id))throw Error("Duplicate ID: "+p.id);ids.add(p.id);docs.push(p)}
 const papers=JSON.parse(files["data/papers.json"]).papers;
 for(const p of papers)add({...p,kind:"Paper",site_url:base+"library.html#"+p.id});
 for(const p of JSON.parse(files["data/policy.json"]).papers)add({...p,kind:"Policy",site_url:base+"policy/#"+p.id});
 for(const r of JSON.parse(files["data/research.json"])){const id="research-"+slug(r.title);add({id,title:r.title,date:r.date,venue:r.source,summary:r.body,tags:[r.category],kind:r.category==="Policy"?"Policy":"Research",url:r.url,site_url:base+"research/#"+id});}
 // Pages whose <section id> blocks become records. Record ids do not depend on the page, so they stay the same when a section moves.
 for(const [file,prefix,kind,href] of [["about/index.html","site","Topic","about/"],["learn/index.html","site","Topic","learn/"],["policy/index.html","site","Topic","policy/"],["academy/index.html","academy","Lesson","academy/"]]){
  for(const m of files[file].matchAll(/<section\b([^>]*)id="([^"]+)"([^>]*)>([\s\S]*?)<\/section>/g)){
   const [,before,anchor,after,body]=m;const h=body.match(/<h2[^>]*>([\s\S]*?)<\/h2>/);
   if(!h||/data-noindex/.test(before+after))continue;
   const title=clean(h[1]),url=base+href+"#"+anchor;
   add({id:prefix+"-"+anchor,title,summary:clean(body),tags:[anchor,kind],kind,url,site_url:url});
   if(anchor==="listen"){for(const a of body.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/g)){const h=a[1].match(/<h3[^>]*>([\s\S]*?)<\/h3>/);if(!h)continue;const title=clean(h[1]),link=h[1].match(/href="(https?:\/\/[^"]+)"/);add({id:"podcast-"+slug(title),title,summary:clean(a[1]),kind:"Podcast",tags:["podcast"],url:link?link[1]:url,site_url:url})}}
   if(anchor==="tracks"){for(const a of body.matchAll(/<article\b[^>]*data-track="(\d+)"[^>]*>([\s\S]*?)<\/article>/g)){const h=a[2].match(/<h3[^>]*>([\s\S]*?)<\/h3>/);if(!h)continue;const title=clean(h[1]),id="track-"+slug(title),url=base+href+"#"+id;add({id,title,summary:clean(a[2]),kind:"Lesson",tags:["academy","curriculum"],url,site_url:url})}}
  }
 }
 const glossary=files["academy/academy.js"].match(/const glossary=\{([^]*?)\};/);
 if(glossary)for(const m of glossary[1].matchAll(/'([^']+)':'([^']+)'/g)){const id="glossary-"+slug(m[1]),url=base+"academy/#"+id;add({id,title:m[1],summary:m[2],kind:"Glossary",tags:["glossary"],url,site_url:url})}
 for(const p of JSON.parse(files["data/articles.json"]).articles){const url=base+"academy/#article-"+p.atlas_id;add({id:"article-"+p.atlas_id,title:p.title,summary:p.body_markdown,kind:"Article",date:p.event_date,tags:[p.category,p.content_type,p.level],url,site_url:url,key_contributions:p.sources.map(s=>s.title+" — "+s.url)})}
 const changelog=base+"changelog.html";add({id:"atlas-changelog",title:"AI Atlas release history",summary:clean(files["changelog.html"]),kind:"Topic",tags:["changelog","updates"],url:changelog,site_url:changelog});
 return {schema_version:"1.0",papers:docs};
};
export const paths = ["data/papers.json","data/policy.json","data/research.json","data/articles.json","about/index.html","learn/index.html","policy/index.html","academy/index.html","academy/academy.js","changelog.html"];
const root = new URL('../docs/', import.meta.url);
if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
 const files = Object.fromEntries(paths.map(p=>[p,readFileSync(new URL(p,root),'utf8')]));
 const index=build(files);writeFileSync(new URL('data/search.json',root),JSON.stringify(index,null,2)+'\n');console.log('Indexed '+index.papers.length+' public records');
}
