import { beadDiameter, defaultPartSpec, type PreviewCatalog } from "./catalog";

export function braceletFit(beads:number[], parts:number[], catalog:PreviewCatalog):number {
  if (!beads.length || beads.some(id=>!catalog.beads[id])) return 0;
  const sizes=beads.map(id=>beadDiameter(catalog.beads[id]));
  const hardware=parts.reduce((sum,id)=>{
    const item=catalog.parts[id];
    return sum+(item&&["clasp","spacer","metal"].includes(item.kind)?(item.renderSpec??defaultPartSpec(item.kind)).spanMm:0);
  },0);
  return Math.max(0,(sizes.reduce((sum,size)=>sum+size,0)+hardware-Math.PI*Math.max(...sizes))/10);
}

export function adjustBraceletFit(beads:number[], parts:number[], partPositions:number[], catalog:PreviewCatalog, wrist:number):{beads:number[];partPositions:number[]}|null {
  if (!Number.isFinite(wrist)||wrist<10||wrist>25||!Number.isInteger(wrist*2)||!beads.length||beads.some(id=>!catalog.beads[id])) return null;
  const counts=new Map<number,number>();
  for (const id of beads) counts.set(id,(counts.get(id)??0)+1);
  const primary=[...counts].sort((a,b)=>b[1]-a[1])[0][0];
  const next=[...beads];
  const positions=parts.map((_,index)=>Math.min(Math.max(partPositions[index]??0,0),next.length-1));
  // Adjust only the dominant bead, retaining accents and accessory attachment slots.
  const target=wrist+0.5;
  for (let step=0;step<60;step++) {
    const current=braceletFit(next,parts,catalog);
    const adding=current<target;
    if ((adding&&next.length>=60)||(!adding&&(next.length<=3||next.filter(id=>id===primary).length<=1))) break;
    const slot=next.lastIndexOf(primary);
    const candidate=[...next];
    candidate.splice(adding?slot+1:slot,adding?0:1,...(adding?[primary]:[]));
    if (!(adding&&current===0)&&Math.abs(braceletFit(candidate,parts,catalog)-target)>=Math.abs(current-target)-0.0001) break;
    next.splice(0,next.length,...candidate);
    for (let i=0;i<positions.length;i++) positions[i]=adding?(positions[i]>slot?positions[i]+1:positions[i]):(positions[i]>slot?positions[i]-1:Math.min(positions[i],next.length-1));
  }
  return {beads:next,partPositions:positions};
}
