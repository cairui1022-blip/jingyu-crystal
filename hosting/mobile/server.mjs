import http from "node:http";
import gateway from "./api/gateway.mjs";

const server=http.createServer(async(req,res)=>{
  if(req.url==="/health"){res.writeHead(200,{"Content-Type":"text/plain"});res.end("ok");return;}
  const input=new URL(req.url,"http://entry.local");
  input.searchParams.delete("path");
  input.searchParams.set("path",input.pathname.slice(1));
  req.url=`/api/gateway?${input.searchParams}`;
  if(req.method==="POST"){
    const chunks=[];let size=0;
    try{
      for await(const chunk of req){size+=chunk.length;if(size>16384){res.writeHead(413,{"Content-Type":"application/json"});res.end('{"error":"测评内容过大"}');return;}chunks.push(chunk);}
      req.body=JSON.parse(Buffer.concat(chunks).toString("utf8"));
    }catch{res.writeHead(400,{"Content-Type":"application/json"});res.end('{"error":"测评格式不正确"}');return;}
  }
  await gateway(req,res);
});
server.requestTimeout=150000;
server.listen(Number(process.env.PORT||3000),"0.0.0.0",()=>console.log("Mobile entry ready"));
