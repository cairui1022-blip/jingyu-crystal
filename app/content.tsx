"use client";

import { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";

import { normalizeSiteContent } from "@/lib/catalog";
import { DEFAULT_CONTENT, type SiteContent } from "@/lib/site-content";
export { DEFAULT_CONTENT } from "@/lib/site-content";
export type { ContentItem, SiteContent } from "@/lib/site-content";

const ContentContext = createContext<SiteContent>(normalizeSiteContent(DEFAULT_CONTENT));
const ContentUpdateContext = createContext<(content:SiteContent)=>void>(()=>{});
const ContentReadyContext = createContext(false);
const ContentStatusContext = createContext({error:"",retry:()=>{}});

export async function fetchCurrentContent(signal?:AbortSignal):Promise<SiteContent> {
  const response=await fetch("/api/content",{cache:"no-store",signal});
  if(!response.ok)throw new Error("无法读取最新商品库，请检查网络后重试");
  return normalizeSiteContent(await response.json());
}

export function ContentProvider({ children }: { children: React.ReactNode }) {
  const [content, setContent] = useState(()=>normalizeSiteContent(DEFAULT_CONTENT));
  const [ready,setReady]=useState(false);
  const [error,setError]=useState("");
  const [attempt,setAttempt]=useState(0);
  const initialRequest=useRef<AbortController|null>(null);
  useEffect(() => {
    const controller=new AbortController();initialRequest.current=controller;
    const timeout=setTimeout(()=>controller.abort("timeout"),10000);
    fetchCurrentContent(controller.signal).then(value=>{if(initialRequest.current!==controller||controller.signal.aborted)return;setContent(value);setReady(true);}).catch(()=>{
      if(initialRequest.current===controller&&controller.signal.reason!=="cleanup"&&controller.signal.reason!=="update")setError("网络连接较慢或服务暂时不可用，请检查网络后重新加载。");
    }).finally(()=>clearTimeout(timeout));
    return ()=>{clearTimeout(timeout);controller.abort("cleanup");};
  }, [attempt]);
  const retry=useCallback(()=>{setError("");setAttempt(value=>value+1);},[]);
  const update=useCallback((value:SiteContent)=>{initialRequest.current?.abort("update");setContent(normalizeSiteContent(value));setReady(true);setError("");},[]);
  return <ContentStatusContext.Provider value={{error,retry}}><ContentReadyContext.Provider value={ready}><ContentUpdateContext.Provider value={update}><ContentContext.Provider value={content}>{children}</ContentContext.Provider></ContentUpdateContext.Provider></ContentReadyContext.Provider></ContentStatusContext.Provider>;
}

export function useContent() {
  return useContext(ContentContext);
}

export function useUpdateContent(){return useContext(ContentUpdateContext);}
export function useContentReady(){return useContext(ContentReadyContext);}
export function useContentStatus(){return useContext(ContentStatusContext);}
