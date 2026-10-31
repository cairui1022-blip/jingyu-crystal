import type { SiteContent } from "./site-content";
import { accessoryCatalog, beadDiameter } from "./catalog";

export const inspirationTabs = ["推荐方案", "人气优选", "平衡能量", "招财好运"] as const;
export type InspirationTab = typeof inspirationTabs[number];
export type Scheme = { id:string; title:string; desc:string; beads:number[]; parts:number[]; cord:number; category:InspirationTab; contentIndex?:number };

const collections = [
  {category:"人气优选", names:["紫雾晨光", "蜜桃晴天", "温柔星河"], primary:["紫水晶", "粉水晶", "紫水晶"], secondary:["粉水晶", "白水晶", "粉水晶"]},
  {category:"平衡能量", names:["月白清辉", "静谧紫韵", "澄澈日常"], primary:["白水晶", "紫水晶", "白水晶"], secondary:["紫水晶", "白水晶", "粉水晶"]},
  {category:"招财好运", names:["金色晴光", "暖阳琥珀", "丰盈时光"], primary:["黄水晶", "黄水晶", "黄水晶"], secondary:["白水晶", "紫水晶", "粉水晶"]},
] as const;
const accents = ["轻盈款", "交映款", "流光款", "层叠款"];

// Home artwork and the opened product must resolve the same live composition.
export function hotProductScheme(content:SiteContent,index:number):Scheme|null {
  const item=content.home.hotProducts[index];
  if(!item)return null;
  const palette=["粉水晶","紫水晶","白水晶","黄水晶","黑曜石","海蓝宝"][index]||"白水晶";
  const accent=["白水晶","黄水晶","黄水晶","白水晶","黄水晶","白水晶"][index]||"黄水晶";
  const primary=content.diy.beads.findIndex(item=>item.colorGroup===palette&&beadDiameter(item)===8);
  const secondary=content.diy.beads.findIndex(item=>item.colorGroup===accent&&beadDiameter(item)===8);
  if(primary<0)return null;
  return {id:`hot-${index}`,title:item.title,desc:"首页白底成品搭配，可继续调整珠子与配饰",beads:Array.from({length:20},(_,i)=>secondary>=0&&i%5===0?secondary:primary),parts:[],cord:0,category:"推荐方案"};
}

// Resolve each composition against the current catalog, including custom lists.
// Batches change the palette, bead diameter, pattern and accessories together.
export function inspirationBatch(content:SiteContent, batch:number, tab:InspirationTab):Scheme[] {
  if (!content.diy.beads.length) return [];
  const variant=((batch%4)+4)%4;
  const findBead=(name:string, size:number, fallback:number)=>{
    const matches=content.diy.beads.map((item,id)=>({item,id})).filter(({item})=>item.title===name||item.colorGroup===name||content.diy.crystalProfiles?.some(profile=>profile.id===item.crystalId&&profile.name===name));
    return matches.sort((a,b)=>Math.abs(beadDiameter(a.item)-size)-Math.abs(beadDiameter(b.item)-size))[0]?.id??fallback;
  };
  const accessories=accessoryCatalog(content);
  const choosePart=(kind:string, offset:number)=>{
    const ids=accessories.flatMap((item,id)=>item.kind===kind?[id+1]:[]);
    return ids.length?ids[offset%ids.length]:undefined;
  };
  const groups=collections.map((collection,group)=>collection.names.map((name,index)=>{
    const primary=findBead(collection.primary[index],variant<2?8:10,0);
    const secondary=findBead(collection.secondary[(index+variant)%3],8,primary);
    const clear=findBead("白水晶",8,secondary);
    const patterns=[[primary,primary,secondary,clear],[primary,secondary,primary,secondary,clear],[primary,clear,secondary,primary],[primary,secondary,clear,secondary,primary,primary]];
    const pattern=patterns[variant];
    const beads:number[]=[];
    let length=0;
    while(length<160&&beads.length<32){const id=pattern[beads.length%pattern.length];beads.push(id);length+=beadDiameter(content.diy.beads[id]);}
    const parts=[choosePart("spacer",variant+index+group),...(variant%2?[choosePart("pendant",variant+index)]:[])].filter((id):id is number=>id!==undefined);
    const colors=[...new Set(beads.map(id=>content.diy.beads[id].title))].join("、");
    return {id:`${group}-${index}-${variant}`,title:`${name} · ${accents[variant]}`,desc:`${colors}协调搭配，${variant%2?"点缀吊坠，丰富层次":"以简洁隔珠衔接，适合日常"}。寓意为文化象征。`,beads,parts,cord:content.diy.cords.length?(variant+group)%content.diy.cords.length:0,category:collection.category,contentIndex:variant===0&&index===0?[0,2,1][group]:undefined} satisfies Scheme;
  }));
  return tab==="推荐方案"?groups.map(group=>group[batch%3]):groups[collections.findIndex(item=>item.category===tab)]||[];
}

export function schemePartPositions(scheme:Pick<Scheme,"beads"|"parts">) {
  return scheme.parts.map((_,index)=>Math.floor(index*scheme.beads.length/Math.max(1,scheme.parts.length)));
}
