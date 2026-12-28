const http=require('http'),https=require('https'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'public');
const types={'.html':'text/html; charset=utf-8','.json':'application/json','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'};
const cache=new Map();
function getJSON(url){
  return new Promise((resolve,reject)=>{
    const req=https.get(url,{headers:{'User-Agent':'2911VoiceAssistant/1.0 (2911 IT Services)'},timeout:8000},r=>{
      let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{resolve(JSON.parse(d))}catch(e){reject(e)}});
    });
    req.on('timeout',()=>req.destroy(new Error('timeout')));
    req.on('error',reject);
  });
}
async function answer(q){
  const key=q.toLowerCase().trim();
  if(cache.has(key))return cache.get(key);
  let out={text:'',source:''};
  try{
    const sd=await getJSON('https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch='+encodeURIComponent(q)+'&format=json');
    const hit=sd.query&&sd.query.search&&sd.query.search[0];
    if(hit){
      const d=await getJSON('https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exintro=1&titles='+encodeURIComponent(hit.title)+'&format=json');
      const page=Object.values((d.query&&d.query.pages)||{})[0];
      if(page&&page.extract)out={text:page.extract.trim(),source:'Wikipedia'};
    }
  }catch(e){}
  if(!out.text){
    try{
      const d=await getJSON('https://api.duckduckgo.com/?q='+encodeURIComponent(q)+'&format=json&no_html=1&skip_disambig=1');
      const t=(d.AbstractText||d.Answer||'').trim();
      if(t)out={text:t,source:'DuckDuckGo'};
    }catch(e){}
  }
  if(out.text)cache.set(key,out);
  return out;
}
http.createServer(async(req,res)=>{
  const u=new URL(req.url,'http://x');
  if(u.pathname==='/health'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({ok:true,app:'2911-voice-assistant',version:1}))}
  if(u.pathname==='/api/answer'){
    const q=(u.searchParams.get('q')||'').slice(0,200);
    const out=q?await answer(q):{text:'',source:''};
    res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify(out));
  }
  let p=decodeURIComponent(u.pathname); if(p==='/')p='/index.html';
  const file=path.join(root,p);
  if(!file.startsWith(root)){res.writeHead(403);return res.end('Forbidden')}
  fs.readFile(file,(e,d)=>{
    if(e){res.writeHead(404,{'Content-Type':'text/plain'});return res.end('Not found')}
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});
    res.end(d);
  });
}).listen(process.env.PORT||3000,()=>console.log('2911 Voice Assistant listening'));
