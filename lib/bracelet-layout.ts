import { beadDiameter, defaultPartSpec, type PreviewCatalog } from "./catalog";
import type { RenderSpec } from "./product-types";

export type BraceletPiece = { type:"bead"|"part"; position:number; id:number; title:string; image:string; spec:RenderSpec; x:number; y:number; angle:number; width:number; height:number; kind?:string };
export type BraceletScene = { pieces:BraceletPiece[]; radius:number; centerX:number; centerY:number; packages:number; links:Array<{x:number;y:number;length:number;angle:number}> };
const radians=(angle:number)=>angle*Math.PI/180;
const rotate=(x:number,y:number,angle:number)=>({x:x*Math.cos(angle)-y*Math.sin(angle),y:x*Math.sin(angle)+y*Math.cos(angle)});
const threaded=new Set(["clasp","spacer","metal"]);

export function braceletLayout(beads:number[],parts:number[],partPositions:number[],catalog:PreviewCatalog,options:{fill?:boolean}={}):BraceletScene {
  type Entry={piece:BraceletPiece;span:number};
  const sequence:Entry[]=[];const external:BraceletPiece[]=[];let packages=0;
  const createPart=(id:number,position:number):Entry|null=>{
    const item=catalog.parts[id];if(!item)return null;
    if(item.kind==="package"){packages++;return null;}
    const spec=item.renderSpec||defaultPartSpec(item.kind);
    const piece:BraceletPiece={type:"part",position,id,title:item.title,image:item.renderImage||item.image||"",spec,x:0,y:0,angle:0,width:spec.widthMm,height:spec.heightMm,kind:item.kind};
    if(!threaded.has(item.kind)){external.push(piece);return null;}
    return {piece,span:spec.spanMm||spec.widthMm};
  };
  if(beads.length){
    beads.forEach((id,position)=>{
      const item=catalog.beads[id];if(!item)return;
      const size=beadDiameter(item);const spec=item.renderSpec||{widthMm:size,heightMm:size,spanMm:size,bounds:{x:0,y:0,width:1,height:1},anchorX:.5,anchorY:.5,rotation:0};
      sequence.push({piece:{type:"bead",position,id,title:`${item.title} ${item.size}`,image:item.renderImage||item.image||"",spec,x:0,y:0,angle:0,width:spec.widthMm,height:spec.heightMm},span:spec.spanMm||size});
      parts.forEach((part,index)=>{if(((partPositions[index]??0)%beads.length+beads.length)%beads.length!==position)return;const entry=createPart(part,index);if(entry)sequence.push(entry);});
    });
  }else parts.forEach((id,index)=>{const entry=createPart(id,index);if(entry)sequence.push(entry);});
  // Tangent chord distances preserve relative bead diameters without overlapping them.
  const spacing=.18;
  const distances=sequence.map((entry,index)=>(entry.span+sequence[(index+1)%sequence.length].span)/2+spacing);
  const angleSum=(radius:number)=>distances.reduce((sum,distance)=>sum+2*Math.asin(Math.min(1,distance/(2*radius))),0);
  // Beads keep tangent contact with their neighbors: the ring is sized so the
  // sequence packs without gaps or overlaps, so adding beads or accessories
  // only lengthens the cord, never shortens it. The floor keeps small designs
  // clear of the center label.
  const minimumRadius=26;
  let radius=minimumRadius;
  if(sequence.length>=3){
    let low=Math.max(...distances)/2+.001;let high=Math.max(18,distances.reduce((sum,value)=>sum+value,0)/Math.PI);
    while(angleSum(high)>Math.PI*2)high*=1.4;
    for(let i=0;i<48;i++){const middle=(low+high)/2;if(angleSum(middle)>Math.PI*2)low=middle;else high=middle;}
    radius=Math.max(radius,(low+high)/2);
  }
  const steps=distances.map(distance=>2*Math.asin(Math.min(1,distance/(2*radius))));
  let angle=-Math.PI/2;
  const beadAngles=new Map<number,number>();
  sequence.forEach((entry,index)=>{
    entry.piece.x=radius*Math.cos(angle);entry.piece.y=radius*Math.sin(angle);
    entry.piece.angle=angle*180/Math.PI+90+entry.piece.spec.rotation;
    if(entry.piece.type==="bead")beadAngles.set(entry.piece.position,angle);
    angle+=steps[index];
  });
  const links:BraceletScene["links"]=[];
  const occupied=new Map<number,number>();
  external.forEach((piece,index)=>{
    const slot=beads.length?((partPositions[piece.position]??0)%beads.length+beads.length)%beads.length:0;
    const start=beadAngles.get(slot)??(-Math.PI/2+index*Math.PI/Math.max(external.length,1));
    let end=beadAngles.get((slot+1)%Math.max(beads.length,1))??start+Math.PI/8;
    while(end<=start)end+=Math.PI*2;
    const offset=occupied.get(slot)||0;occupied.set(slot,offset+1);
    const direction=(start+end)/2+offset*.17;
    const link=1.5+offset*1.2;
    const target={x:(radius+link)*Math.cos(direction),y:(radius+link)*Math.sin(direction)};
    const rotation=direction-Math.PI/2+radians(piece.spec.rotation);
    const anchor=rotate((piece.spec.anchorX-.5)*piece.width,(piece.spec.anchorY-.5)*piece.height,rotation);
    piece.x=target.x-anchor.x;piece.y=target.y-anchor.y;piece.angle=rotation*180/Math.PI;
    links.push({x:radius*Math.cos(direction),y:radius*Math.sin(direction),length:link,angle:direction*180/Math.PI});
  });
  const pieces=[...sequence.map(entry=>entry.piece),...external];
  let minX=-radius-3,maxX=radius+3,minY=-radius-3,maxY=radius+3;
  for(const piece of pieces){
    const rotation=radians(piece.angle);
    const halfX=(Math.abs(Math.cos(rotation))*piece.width+Math.abs(Math.sin(rotation))*piece.height)/2;
    const halfY=(Math.abs(Math.sin(rotation))*piece.width+Math.abs(Math.cos(rotation))*piece.height)/2;
    minX=Math.min(minX,piece.x-halfX);maxX=Math.max(maxX,piece.x+halfX);minY=Math.min(minY,piece.y-halfY);maxY=Math.max(maxY,piece.y+halfY);
  }
  const size=Math.max(options.fill?10:100,Math.max(maxX-minX,maxY-minY)+8);
  const midX=(minX+maxX)/2,midY=(minY+maxY)/2;
  // Stable CSS precision avoids browser serialization differences during hydration.
  const percent=(value:number)=>Number(value.toFixed(4));
  const percentX=(x:number)=>percent(50+(x-midX)/size*100),percentY=(y:number)=>percent(50+(y-midY)/size*100);
  return {pieces:pieces.map(piece=>({...piece,x:percentX(piece.x),y:percentY(piece.y),width:percent(piece.width/size*100),height:percent(piece.height/size*100)})),radius:percent(radius/size*100),centerX:percentX(0),centerY:percentY(0),packages,links:links.map(link=>({...link,x:percentX(link.x),y:percentY(link.y),length:percent(link.length/size*100)}))};
}
