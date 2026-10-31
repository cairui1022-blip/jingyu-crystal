"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { nextNavigation, validNavigation } from "@/lib/h5-navigation";

// In-app history entries survive a page refresh (the document reloads in place
// and keeps its history state). If a valid stack is present we must adopt its
// session instead of minting a new one, otherwise every pre-refresh entry is
// rejected as foreign and the browser back button silently does nothing until
// those entries are exhausted.
function readSavedNavigation() {
  const saved = (window.history.state as { jingyu?: { session?: string; stack?: unknown } } | null)?.jingyu;
  if (saved && typeof saved.session === "string" && validNavigation(saved.stack)) return { session: saved.session, stack: saved.stack };
  return null;
}

export function useH5Navigation() {
  const [page,setPage]=useState(()=>readSavedNavigation()?.stack.at(-1) ?? 0);
  const stack=useRef<number[]>(readSavedNavigation()?.stack ?? [0]);
  const session=useRef("");
  useEffect(()=>{
    const saved=readSavedNavigation();
    if(saved)session.current=saved.session;
    else{
      session.current=crypto.randomUUID();
      window.history.replaceState({...window.history.state,jingyu:{session:session.current,stack:stack.current}},"");
    }
    const restore=(event:PopStateEvent)=>{
      const navigation=event.state?.jingyu;
      if(navigation?.session!==session.current||!validNavigation(navigation.stack))return;
      // Vinext normally reloads the RSC tree on every history traversal. These
      // entries belong to the in-page H5 flow; retain its design and UI state.
      event.stopImmediatePropagation();
      stack.current=navigation.stack;
      setPage(stack.current.at(-1)!);
    };
    window.addEventListener("popstate",restore,{capture:true});
    return ()=>window.removeEventListener("popstate",restore,{capture:true});
  },[]);
  const navigate=useCallback((target:number,replace=false)=>{
    const next=nextNavigation(stack.current,{type:replace?"replace":"push",page:target});
    if(next===stack.current)return;
    stack.current=next;
    window.history[replace?"replaceState":"pushState"]({...window.history.state,jingyu:{session:session.current,stack:next}},"");
    setPage(target);
  },[]);
  const goBack=useCallback(()=>{
    if(stack.current.length>1)window.history.back();
    else navigate(0,true);
  },[navigate]);
  const returnTo=useCallback((target:number)=>{
    const index=stack.current.lastIndexOf(target);
    if(index>=0&&index<stack.current.length-1)window.history.go(index-stack.current.length+1);
    else navigate(target);
  },[navigate]);
  return {page,navigate,goBack,returnTo};
}
