"use client";

import { useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { useContent } from "./content";
import { Asset } from "./asset";
import { UiIcon } from "./ui-icon";
import { previewCatalog, type PreviewCatalog } from "@/lib/catalog";
import { braceletLayout, type BraceletPiece } from "@/lib/bracelet-layout";
import "./bracelet-preview.css";

export function BraceletPreview({ beads, parts, partPositions, cord, catalog: provided, fill = false, className = "", selectedBead = -1, selectedPart = -1, lockedBeads, onSelect, onDragStart, onReorder, onDragEnd, onRemove, children }: {
  beads: number[]; parts: number[]; partPositions: number[]; cord: number; catalog?: PreviewCatalog; fill?: boolean; className?: string;
  selectedBead?: number; selectedPart?: number; lockedBeads?: number[];
  onSelect?: (type: "bead" | "part", position: number) => void;
  onDragStart?: () => void; onReorder?: (type: "bead" | "part", from: number, to: number) => void; onDragEnd?: (moved: boolean) => void;
  onRemove?: (type:"bead"|"part",position:number)=>void;
  children?: ReactNode;
}) {
  const content = useContent();
  const catalog = useMemo(() => provided || previewCatalog(content), [content, provided]);
  const scene = useMemo(() => braceletLayout(beads, parts, partPositions, catalog, {fill}), [beads, parts, partPositions, catalog, fill]);
  const cordItem = catalog.cords[cord];
  // While a drag is active this holds the dragged piece's identity (type +
  // current position, kept in sync with live reorders) plus the pointer's
  // stage-percentage position. The dragged piece renders at the pointer,
  // following the finger, instead of snapping to its layout slot on every
  // reorder tick. State (not the drag ref) so render can read it legally.
  const [dragState, setDragState] = useState<{ type: "bead" | "part"; position: number; x: number; y: number } | null>(null);
  const dragging = dragState !== null;
  const [failedImages,setFailedImages]=useState<string[]>([]);
  const [imageAttempt,setImageAttempt]=useState(0);
  const imageFailure=scene.pieces.some(piece=>failedImages.includes(piece.image));
  const dragRef = useRef<{ type: "bead" | "part"; position: number; startX: number; startY: number; active: boolean } | null>(null);
  const suppressClick = useRef(false);
  const angleOf = (piece: BraceletPiece) => Math.atan2(piece.y - scene.centerY, piece.x - scene.centerX);
  const nearestBead = (angle: number) => {
    const beadPieces = scene.pieces.filter(piece => piece.type === "bead");
    if (!beadPieces.length) return null;
    const distance = (piece: BraceletPiece) => { let delta = Math.abs(angleOf(piece) - angle); if (delta > Math.PI) delta = Math.PI * 2 - delta; return delta; };
    return beadPieces.reduce((best, piece) => (distance(piece) < distance(best) ? piece : best));
  };
  const select = (event: MouseEvent<HTMLButtonElement>, piece: BraceletPiece) => {
    if (!onSelect) return;
    if (suppressClick.current && event.detail !== 0) { suppressClick.current = false; return; }
    let closest = piece;
    if (event.detail) {
      const rect = event.currentTarget.closest(".bracelet-preview")!.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width * 100, y = (event.clientY - rect.top) / rect.height * 100;
      closest = scene.pieces.reduce((best, item) => Math.hypot(item.x - x, item.y - y) < Math.hypot(best.x - x, best.y - y) ? item : best, piece);
    }
    onSelect(closest.type, closest.position);
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    suppressClick.current = false;
    if (event.button !== 0) return;
    if (!onReorder || !scene.pieces.length) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width * 100, y = (event.clientY - rect.top) / rect.height * 100;
    const closest = scene.pieces.reduce((best, item) => Math.hypot(item.x - x, item.y - y) < Math.hypot(best.x - x, best.y - y) ? item : best);
    if (Math.hypot(closest.x - x, closest.y - y) > Math.max(closest.width, closest.height) * 0.7 + 2) return;
    dragRef.current = { type: closest.type, position: closest.position, startX: event.clientX, startY: event.clientY, active: false };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (!drag.active) {
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 8) return;
      drag.active = true;
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* synthetic pointer events in regression tests */ }
      onDragStart?.();
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width * 100, y = (event.clientY - rect.top) / rect.height * 100;
    if(onRemove&&Math.abs(Math.hypot(x-scene.centerX,y-scene.centerY)-scene.radius)>Math.max(8,...scene.pieces.filter(piece=>piece.type==="bead").map(piece=>piece.width))){
      setDragState({ type: drag.type, position: drag.position, x, y });
      return;
    }
    const target = nearestBead(Math.atan2(y - scene.centerY, x - scene.centerX));
    if (target) {
      if (drag.type === "bead") {
        if (target.position !== drag.position) { onReorder?.("bead", drag.position, target.position); drag.position = target.position; }
      } else if (target.position !== partPositions[drag.position]) {
        onReorder?.("part", drag.position, target.position);
      }
    }
    setDragState({ type: drag.type, position: drag.position, x, y });
  };
  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;
    try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* synthetic pointer events in regression tests */ }
    if (drag.active) {
      setDragState(null);
      if(event.type!=="pointercancel"&&onRemove){
        const rect=event.currentTarget.getBoundingClientRect();
        const x=(event.clientX-rect.left)/rect.width*100,y=(event.clientY-rect.top)/rect.height*100;
        const threshold=Math.max(8,...scene.pieces.filter(piece=>piece.type==="bead").map(piece=>piece.width));
        if(Math.abs(Math.hypot(x-scene.centerX,y-scene.centerY)-scene.radius)>threshold)onRemove(drag.type,drag.position);
      }
      suppressClick.current = true; onDragEnd?.(true);
    }
  };
  return <div className={`bracelet-preview ${onSelect ? "interactive" : ""} ${onReorder ? "draggable" : ""} ${dragging ? "dragging" : ""} ${className}`} aria-label="当前方案俯拍预览"
    onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag}>
    <div className="bracelet-cord" style={{left:`${scene.centerX}%`,top:`${scene.centerY}%`,width:`${scene.radius*2}%`,height:`${scene.radius*2}%`,borderColor:cordItem?.color||"#d3c5d8",borderStyle:(cordItem?.style||"solid") as CSSProperties["borderStyle"]}}/>
    {scene.links.map((link,index)=><span key={index} className="bracelet-link" style={{left:`${link.x}%`,top:`${link.y}%`,width:`${link.length}%`,transform:`rotate(${link.angle}deg)`}}/>)}
    {scene.pieces.map(piece=>{
      const bounds=piece.spec.bounds;
      const selected=piece.type==="bead"?selectedBead===piece.position&&selectedPart<0:selectedPart===piece.position;
      const locked=piece.type==="bead"&&!!lockedBeads?.includes(piece.position);
      const lifted=!!(dragState&&dragState.type===piece.type&&dragState.position===piece.position);
      return <span key={`${piece.type}-${piece.position}`} className={`bracelet-piece ${piece.type} ${piece.kind||""} ${locked?"locked":""} ${selected?"selected":""} ${lifted?"lifted":""}`} data-item-id={piece.id} data-item-position={piece.position} data-width-mm={piece.spec.widthMm} style={lifted&&dragState?{left:`${dragState.x}%`,top:`${dragState.y}%`,width:`${piece.width}%`,height:`${piece.height}%`}:{left:`${piece.x}%`,top:`${piece.y}%`,width:`${piece.width}%`,height:`${piece.height}%`}}>
        <span className="bracelet-art" style={{transform:`rotate(${piece.angle}deg)`}}><Asset key={imageAttempt} src={piece.image} alt={piece.title} onFailure={()=>setFailedImages(current=>current.includes(piece.image)?current:[...current,piece.image])} style={{width:`${100/bounds.width}%`,height:`${100/bounds.height}%`,left:`${-bounds.x/bounds.width*100}%`,top:`${-bounds.y/bounds.height*100}%`}}/></span>
        {onSelect&&<button type="button" className={`${piece.type==="bead"?"stage-bead":"stage-part"} ${selected?"selected":""} ${locked?"locked":""}`} aria-label={`${lockedBeads?"锁定":"选择"}${piece.type==="bead"?`第${piece.position+1}颗`:""}${piece.title}`} aria-pressed={lockedBeads?locked:selected} onClick={event=>select(event,piece)}>{(locked||selected)&&<span className="piece-marker"><UiIcon name={locked?"lock":"check"}/></span>}</button>}
      </span>;
    })}
    <div className="bracelet-center" style={{left:`${scene.centerX}%`,top:`${scene.centerY}%`}}>{children||<><strong>{beads.length} 颗珠子</strong><span>{parts.length-scene.packages} 件配饰</span><small>{cordItem?.title}</small></>}</div>
    {scene.packages>0&&<span className="bracelet-package-note">另含包装 {scene.packages} 件</span>}
    {imageFailure&&<button type="button" className="preview-image-retry" onClick={()=>{setFailedImages([]);setImageAttempt(value=>value+1);}}>部分图片未加载，点击重试</button>}
  </div>;
}
