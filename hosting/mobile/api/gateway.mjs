import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

export const siteOrigin = "https://jingyu-crystal-mobile.cairui1022.chatgpt.site";
export function publicPathAllowed(pathname, method) {
  if(method==="POST")return pathname==="/api/ai/generate"||pathname==="/api/orders";
  if(method!=="GET"&&method!=="HEAD")return false;
  return pathname==="/"||pathname==="/api/content"||pathname==="/favicon.svg"||pathname.startsWith("/assets/")||pathname.startsWith("/api/media/");
}

// Serve the complete H5 through an independent public domain. The existing
// Worker keeps D1/R2 and model secrets; no visitor identity/cookie is forwarded.
export function createGateway(fetcher=fetch) {
  return async function gateway(req,res) {
    const disconnected=new AbortController();
    res.once("close",()=>{if(!res.writableEnded)disconnected.abort();});
    const json=(status,error)=>{res.statusCode=status;res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");res.end(JSON.stringify({error}));};
    try {
      const incoming=new URL(req.url,"https://mobile.local");
      const path=incoming.searchParams.get("path")||"";
      incoming.searchParams.delete("path");
      const target=new URL(`/${path.replace(/^\/+/,"")}`,siteOrigin);
      target.search=incoming.searchParams.toString();
      const method=req.method||"GET";
      if(target.pathname==="/admin"&&(method==="GET"||method==="HEAD")) {
        res.statusCode=307;res.setHeader("Location",`${siteOrigin}/signin-with-chatgpt?return_to=%2Fadmin`);res.setHeader("Cache-Control","no-store");res.end();return;
      }
      if(target.origin!==siteOrigin||!publicPathAllowed(target.pathname,method)){json(403,"此入口仅开放 H5 浏览与方案生成，管理配置请登录后台");return;}
      const headers={Accept:req.headers.accept||"*/*"};
      // Forward the real client IP so the origin can rate-limit per visitor instead
      // of lumping everyone behind this gateway into one shared bucket. The origin
      // only trusts this value when the shared-secret marker also matches, so
      // direct visitors cannot spoof per-IP buckets.
      const clientIp=(req.headers["x-forwarded-for"]?.split(",")[0]?.trim())||req.socket?.remoteAddress||"";
      if(clientIp)headers["X-Forwarded-For"]=clientIp;
      const gatewaySecret=process.env.GATEWAY_SECRET||"";
      if(gatewaySecret)headers["X-Jy-Gateway"]=gatewaySecret;
      let body;
      if(method==="POST") {
        const origin=req.headers.origin;
        const host=req.headers["x-forwarded-host"]||req.headers.host;
        if((origin&&origin!==`https://${host}`&&origin!==`http://${host}`)||req.headers["sec-fetch-site"]==="cross-site"){json(403,"不允许跨站生成");return;}
        if(!String(req.headers["content-type"]||"").startsWith("application/json")){json(415,"请使用 JSON 提交测评");return;}
        body=typeof req.body==="string"?req.body:JSON.stringify(req.body);
        if(!body||Buffer.byteLength(body)>16384){json(413,"测评内容过大或为空");return;}
        headers["Content-Type"]="application/json";headers.Origin=siteOrigin;
      }
      const upstream=await fetcher(target,{method,headers,body,redirect:"manual",signal:AbortSignal.any([disconnected.signal,AbortSignal.timeout(method==="POST"?130000:25000)])});
      if(upstream.status>=300&&upstream.status<400){json(502,"服务暂时不可用，请稍后再试");return;}
      res.statusCode=upstream.status;
      res.setHeader("Content-Type",upstream.headers.get("content-type")||"application/octet-stream");
      res.setHeader("X-Content-Type-Options","nosniff");
      res.setHeader("Referrer-Policy","strict-origin-when-cross-origin");
      res.setHeader("Cache-Control",target.pathname.startsWith("/assets/")?"public, max-age=300, s-maxage=86400":"no-store");
      const retry=upstream.headers.get("retry-after");if(retry)res.setHeader("Retry-After",retry);
      if(method==="HEAD"||!upstream.body){res.end();return;}
      await pipeline(Readable.fromWeb(upstream.body),res);
    } catch {
      if(!res.headersSent)json(502,"网络连接暂时不可用，请稍后再试");
      else if(!res.writableEnded)res.end();
    }
  };
}

export default createGateway();
