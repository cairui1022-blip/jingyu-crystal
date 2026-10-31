import assert from "node:assert/strict";
import test from "node:test";
import { Writable } from "node:stream";
import { fixture } from "./fixture.mjs";
import { createGateway, publicPathAllowed, siteOrigin } from "../hosting/mobile/api/gateway.mjs";

test("every inspiration category changes real compositions across batches using current products",()=>{
  const f=fixture();
  try {
    const {inspirationBatch,inspirationTabs,schemePartPositions}=f.load("lib/inspiration");
    const parts=f.catalog.accessoryCatalog(f.content);
    for(const tab of inspirationTabs){
      let previous;
      for(let batch=0;batch<4;batch++){
        const schemes=inspirationBatch(f.content,batch,tab);
        assert.equal(schemes.length,3);
        const signature=JSON.stringify(schemes.map(s=>[s.beads,s.parts,s.cord]));
        assert.notEqual(signature,previous,`${tab} did not change at batch ${batch}`);previous=signature;
        for(const scheme of schemes){
          assert(scheme.beads.every(id=>f.content.diy.beads[id]));
          assert(scheme.parts.every(id=>parts[id-1]));
          assert(f.content.diy.cords[scheme.cord]);
          assert(schemePartPositions(scheme).every(position=>position>=0&&position<scheme.beads.length));
        }
      }
    }
    const custom={...f.content,diy:{...f.content.diy,beads:f.content.diy.beads.slice(0,2)},accessories:{...f.content.accessories,groups:[]}};
    assert(inspirationBatch(custom,3,"推荐方案").every(s=>s.beads.every(id=>id<2)&&!s.parts.length));
    assert.equal(inspirationBatch({...custom,diy:{...custom.diy,beads:[]}},0,"推荐方案").length,0);
  }finally{f.close();}
});

test("navigation returns to the actual entry page for cart, checkout, preview and sheets",()=>{
  const f=fixture();
  try {
    const {nextNavigation,validNavigation}=f.load("lib/h5-navigation");
    let stack=[0];
    for(const page of [14,15,10,11])stack=nextNavigation(stack,{type:"push",page});
    for(const expected of [10,15,14,0]){stack=nextNavigation(stack,{type:"back"});assert.equal(stack.at(-1),expected);}
    stack=nextNavigation(nextNavigation([0],{type:"push",page:5}),{type:"push",page:9});
    assert.equal(nextNavigation(stack,{type:"back"}).at(-1),5);
    stack=nextNavigation([0,1,2],{type:"replace",page:3});
    assert.equal(nextNavigation(stack,{type:"back"}).at(-1),1);
    assert.equal(validNavigation([0,15]),true);assert.equal(validNavigation([0,16]),true);assert.equal(validNavigation([0,13,17]),true);assert.equal(validNavigation([0,18]),false);assert.equal(validNavigation([0,999]),false);
  }finally{f.close();}
});

test("public content writes and uploads require an authorized editor and reject cross-site requests",async()=>{
  const f=fixture();
  try{
    const content=f.load("app/api/content/route"),upload=f.load("app/api/upload/route");
    for(const [route,method,url] of [[content.PUT,"PUT","/api/content"],[content.DELETE,"DELETE","/api/content"],[upload.POST,"POST","/api/upload"]]){
      for(const identity of [undefined,"viewer@example.com"]){
        // Worker host: the identity header is client-controlled and must be
        // ignored, so even a platform editor is rejected here.
        const response=await route(new Request(`https://site.example${url}`,{method,headers:identity?{"oai-authenticated-user-email":identity}:{}}));
        assert.equal(response.status,401);
      }
      const response=await route(new Request(`${f.platform}${url}`,{method,headers:{Origin:"https://evil.example","oai-authenticated-user-email":"editor@example.com"}}));
      assert.equal(response.status,403);
    }
    const forged=await content.PUT(new Request("https://site.example/api/content",{method:"PUT",headers:{"oai-authenticated-user-email":"editor@example.com",Origin:"https://site.example"},body:JSON.stringify(f.content)}));
    assert.equal(forged.status,401);
    const saved=await content.PUT(new Request(`${f.platform}/api/content`,{method:"PUT",headers:{"oai-authenticated-user-email":"editor@example.com",Origin:f.platform},body:JSON.stringify(f.content)}));
    assert.equal(saved.status,200);
  }finally{f.close();}
});

async function invoke(req,fetcher){
  let output="";const headers={};
  const res=new Writable({write(chunk,_encoding,done){output+=chunk.toString();done();}});
  res.setHeader=(key,value)=>{headers[key.toLowerCase()]=value;};
  await createGateway(fetcher)(req,res);
  return {status:res.statusCode,headers,body:output};
}
test("mobile gateway streams H5 and forwards AI JSON without cookies or editor identity",async()=>{
  const calls=[];
  const fetcher=async(url,options)=>{calls.push({url:String(url),options});return new Response('{"plan":{"title":"测试"}}',{headers:{"Content-Type":"application/json"}});};
  const response=await invoke({url:"/api/gateway?path=api/ai/generate",method:"POST",body:{style:"温柔"},headers:{host:"jingyu.example",origin:"https://jingyu.example","content-type":"application/json",cookie:"private-session","oai-authenticated-user-email":"editor@example.com"}},fetcher);
  assert.equal(response.status,200);assert.match(response.body,/plan/);
  assert.equal(calls[0].url,`${siteOrigin}/api/ai/generate`);
  assert.equal(calls[0].options.headers.Origin,siteOrigin);
  assert.equal(calls[0].options.headers.cookie,undefined);assert.equal(calls[0].options.headers["oai-authenticated-user-email"],undefined);
  assert.deepEqual(JSON.parse(calls[0].options.body),{style:"温柔"});
});
test("mobile gateway rejects administrative writes, path traversal and cross-site generation",async()=>{
  const fetcher=async()=>{assert.fail("blocked requests must never reach the origin");};
  for(const [method,path] of [["PUT","api/content"],["POST","api/upload"],["GET","api/admin/model"],["GET","assets/%2e%2e/api/admin/model"]]){
    assert.equal((await invoke({url:`/api/gateway?path=${path}`,method,headers:{}},fetcher)).status,403);
  }
  assert.equal((await invoke({url:"/api/gateway?path=api/ai/generate",method:"POST",headers:{host:"jingyu.example",origin:"https://evil.example","content-type":"application/json"},body:{}},fetcher)).status,403);
  assert.equal(publicPathAllowed("/api/media/content/test.png","GET"),true);
  assert.equal(publicPathAllowed("/api/orders","POST"),true);
  assert.equal(publicPathAllowed("/api/admin/orders","GET"),false);
  const login=await invoke({url:"/api/gateway?path=admin",method:"GET",headers:{}},fetcher);
  assert.equal(login.status,307);assert.match(login.headers.location,/signin-with-chatgpt/);
});
