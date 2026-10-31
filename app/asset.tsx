"use client";

import { useState, type CSSProperties } from "react";
import { browserAsset } from "@/lib/browser-assets";
import { builtinIcon, UiIcon } from "./ui-icon";

type Props = { src:string; alt?:string; className?:string; priority?:boolean; style?:CSSProperties; onFailure?:()=>void };

export function Asset(props:Props) {
  const icon=builtinIcon(props.src);
  if(icon)return <UiIcon name={icon} className={props.className} style={props.style}/>;
  return <AssetImage key={props.src} {...props}/>;
}

function AssetImage({ src, alt="", className="", priority=false, style, onFailure }:Props) {
  const optimized=browserAsset(src);
  const [original,setOriginal]=useState(false);
  const [failed,setFailed]=useState(false);
  const inline=optimized.src.startsWith("data:");
  return <img src={original?src:optimized.src} alt={alt} className={`${className}${failed?" asset-error":""}`} style={style}
    width={optimized.width||undefined} height={optimized.height||undefined}
    draggable={false} decoding="async" loading={priority||inline?"eager":"lazy"} fetchPriority={priority?"high":"auto"}
    title={failed?`${alt||"图片"}暂未加载，请检查网络后重试`:undefined}
    onError={()=>{
      if(!original&&optimized.src!==src) { setOriginal(true); return; }
      if(!failed) { setFailed(true); onFailure?.(); }
    }}/>;
}
