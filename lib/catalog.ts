import { DEFAULT_CONTENT, DEFAULT_CRYSTAL_PROFILES, type ContentItem, type SiteContent } from "./site-content";
import type { AccessoryKind, RenderSpec } from "./product-types";
import assets from "./render-assets.json";

export type BeadProduct = SiteContent["diy"]["beads"][number];
export type CordProduct = SiteContent["diy"]["cords"][number];
export type AccessoryProduct = ContentItem & { kind: AccessoryKind };
export type PreviewCatalog = { beads: Record<string, BeadProduct>; parts: Record<string, AccessoryProduct>; cords: Record<string, CordProduct> };
const kinds: AccessoryKind[] = ["clasp","spacer","pendant","metal","extension","package"];
type Asset = { image:string; bounds:RenderSpec["bounds"]; rotation?:number };
const renderAssets = assets as { beads:Record<string,Asset>; parts:Record<string,Asset> };

export function beadDiameter(item: BeadProduct) {
  const size=Number.parseFloat(item.size);
  return Number.isFinite(size)&&size>0 ? size : 8;
}

function spec(width:number,height:number,span:number,bounds:RenderSpec["bounds"],anchorX=.5,anchorY=.5,rotation=0):RenderSpec {
  return { widthMm:width,heightMm:height,spanMm:span,bounds,anchorX,anchorY,rotation };
}
const fullBounds={x:0,y:0,width:1,height:1};
export function defaultPartSpec(kind:AccessoryKind, bounds=fullBounds):RenderSpec {
  const ratio=bounds.height/bounds.width;
  const width=kind==="clasp"?10:kind==="spacer"?5.5:kind==="metal"?4.5:kind==="pendant"?10:kind==="extension"?18:20;
  return spec(width,width*ratio,kind==="clasp"?9:kind==="spacer"?3.5:kind==="metal"?4:0,bounds,kind==="extension"?.15:.5,kind==="pendant"?.035:kind==="extension"?.1:.5,kind==="extension"?-25:0);
}

function beadDefault(item:BeadProduct):BeadProduct {
  const builtin=Object.entries(renderAssets.beads).find(([id])=>item.image===DEFAULT_CONTENT.diy.beads[Number(id)]?.image);
  const asset=builtin?.[1];
  const diameter=beadDiameter(item);
  const profile=DEFAULT_CRYSTAL_PROFILES.find(profile=>profile.name===item.title||profile.name===item.colorGroup);
  const image=asset?.image||item.image;
  const renderImage=(!item.renderImage||item.renderImage===item.image)?image:item.renderImage;
  const defaults=spec(diameter,diameter,diameter,asset&&renderImage===asset.image?asset.bounds:fullBounds,.5,.5,asset?.rotation??0);
  return { ...item, image, crystalId:item.crystalId??profile?.id??"", renderImage:renderImage||"", renderSpec:{...defaults,...item.renderSpec,bounds:{...defaults.bounds,...item.renderSpec?.bounds}} };
}

export function normalizeSiteContent(value:SiteContent|null|undefined):SiteContent {
  const source=value||DEFAULT_CONTENT;
  const diy={...DEFAULT_CONTENT.diy,...source.diy};
  const accessories={...DEFAULT_CONTENT.accessories,...source.accessories};
  return { ...DEFAULT_CONTENT,...source,
    brand:{...DEFAULT_CONTENT.brand,...source.brand,logo:!source.brand?.logo||/^\/assets\/uploaded\/[^/]+\/01-brand-crystal\.png$/.test(source.brand.logo)?DEFAULT_CONTENT.brand.logo:source.brand.logo},
    home:{...DEFAULT_CONTENT.home,...source.home,heroImage:["/assets/uploaded/01-home/02-hero-bracelet-art.png","/assets/uploaded/01-home/02-hero-bracelet-art-v2.webp"].includes(source.home?.heroImage)?DEFAULT_CONTENT.home.heroImage:source.home?.heroImage||DEFAULT_CONTENT.home.heroImage,hotProducts:(source.home?.hotProducts||DEFAULT_CONTENT.home.hotProducts).map(item=>({...item,image:item.image?.replace(/(\/assets\/uploaded\/01-home\/1[234]-hot-product-[123])\.png$/, "$1-atelier.webp")}))},
    diy:{...diy,crystalProfiles:diy.crystalProfiles||DEFAULT_CRYSTAL_PROFILES,beads:diy.beads.map(beadDefault)},
    accessories:{...accessories,groups:accessories.groups.map((group,groupIndex)=>{
      const kind=group.kind||kinds[groupIndex]||"metal";
      return {...group,kind,items:group.items.map(item=>{
        const builtins=DEFAULT_CONTENT.accessories.groups.flatMap(group=>group.items);
        const builtin=Object.entries(renderAssets.parts).find(([id])=>item.image===builtins[Number(id)-1]?.image);
        const asset=builtin?.[1];
        const renderImage=(!item.renderImage||item.renderImage===item.image)?asset?.image||item.image||"":item.renderImage;
        const defaults=defaultPartSpec(kind,renderImage===asset?.image?asset?.bounds:fullBounds);
        return {...item,image:asset?.image||item.image,renderImage,renderSpec:{...defaults,...item.renderSpec,bounds:{...defaults.bounds,...item.renderSpec?.bounds}}};
      })};
    })},
    newcomer:{...DEFAULT_CONTENT.newcomer,...source.newcomer,coupons:(source.newcomer?.coupons?.length?source.newcomer.coupons:DEFAULT_CONTENT.newcomer.coupons)},
  };
}

export function accessoryCatalog(content:SiteContent):AccessoryProduct[] {
  return content.accessories.groups.flatMap((group,index)=>group.items.map(item=>({...item,kind:group.kind||kinds[index]||"metal"})));
}
export function couponMinimum(content:SiteContent, couponIndex:number):number {
  const match=content.newcomer.coupons[couponIndex]?.title.match(/满\s*[¥￥]?\s*(\d+(?:\.\d{1,2})?)/);
  return match?Number(match[1]):0;
}
export function couponDiscount(content:SiteContent, couponIndex:number, productTotal:number):number {
  if(!Number.isInteger(couponIndex)||productTotal<couponMinimum(content,couponIndex))return 0;
  const price=couponIndex>=0?content.newcomer.coupons[couponIndex]?.price??0:0;
  if(!Number.isFinite(price)||price<0)return 0;
  return Math.min(price,Math.max(productTotal,0));
}
export function previewCatalog(content:SiteContent):PreviewCatalog {
  return { beads:Object.fromEntries(content.diy.beads.map((item,id)=>[id,item])),parts:Object.fromEntries(accessoryCatalog(content).map((item,id)=>[id+1,item])),cords:Object.fromEntries(content.diy.cords.map((item,id)=>[id,item])) };
}

// Fixed field order makes versions independent of how a JSON object was serialized.
export async function catalogVersion(content:SiteContent) {
  const stable=(value:unknown):unknown=>Array.isArray(value)?value.map(stable):value&&typeof value==="object"?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([key,child])=>[key,stable(child)])):value;
  const input=JSON.stringify(stable({profiles:content.diy.crystalProfiles,beads:content.diy.beads,cords:content.diy.cords,groups:content.accessories.groups}));
  const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(input));
  return Array.from(new Uint8Array(hash),value=>value.toString(16).padStart(2,"0")).join("");
}

export function validateProductContent(content:SiteContent) {
  const profiles=content.diy.crystalProfiles;
  if(content.accessories.groups.some(group=>!kinds.includes(group.kind!)))throw new Error("配件类别不正确");
  if(!Array.isArray(profiles)||profiles.some(profile=>!profile.id?.trim()||!profile.name?.trim()||!profile.appearance?.trim()||!profile.transparency?.trim()||!profile.texture?.trim()||!profile.symbolism?.trim()||!Array.isArray(profile.styles)||!profile.styles.length||profile.styles.some(value=>typeof value!=="string"||!value.trim())||!Array.isArray(profile.preferences)||!profile.preferences.length||profile.preferences.some(value=>typeof value!=="string"||!value.trim()))) throw new Error("请完整填写水晶特色档案");
  if(new Set(profiles.map(profile=>profile.id)).size!==profiles.length) throw new Error("水晶档案 ID 不能重复");
  const ids=new Set(profiles.map(profile=>profile.id));
  for(const bead of content.diy.beads) if(bead.crystalId&&!ids.has(bead.crystalId)) throw new Error(`${bead.title}关联的水晶档案不存在`);
  for(const item of [...content.diy.beads,...accessoryCatalog(content)]) {
    const value=item.renderSpec;
    if(!value)continue;
    if(![value.widthMm,value.heightMm].every(number=>Number.isFinite(number)&&number>0&&number<=100)||!Number.isFinite(value.spanMm)||value.spanMm<0||value.spanMm>100||!Number.isFinite(value.rotation)||Math.abs(value.rotation)>360) throw new Error(`${item.title}的展示尺寸或朝向不正确`);
    const bounds=value.bounds;
    if(!bounds||![bounds.x,bounds.y,value.anchorX,value.anchorY].every(number=>Number.isFinite(number)&&number>=0&&number<=1)||![bounds.width,bounds.height].every(number=>Number.isFinite(number)&&number>0&&number<=1)||bounds.x+bounds.width>1.001||bounds.y+bounds.height>1.001) throw new Error(`${item.title}的主体边界或连接锚点不正确`);
  }
}
