import { useLayoutEffect, useRef, useState } from 'react';
import { Move } from 'lucide-react';
import type { ImageStudioProduct, PosterExpansion } from '@/lib/imageStudioMocks';
import { DEFAULT_MODEL, planPoster } from '../../../shared/posterModels.js';
import '@/styles/poster-expand.css';

const clamp = (v:number, min=0, max=1) => Math.max(min, Math.min(max, v));

// The preview and the request must use the same dimensions after pixel limits.
export function expansionSize(product: ImageStudioProduct, scale: number) {
  const w = Math.round((product.naturalWidth || 768) * scale);
  const h = Math.round((product.naturalHeight || 1024) * scale);
  const {width,height} = planPoster(DEFAULT_MODEL,w,h,1);
  return {width,height};
}

export function PosterExpandPreview({product,onCancel,onConfirm}: {
  product: ImageStudioProduct;
  onCancel: () => void;
  onConfirm: (value: PosterExpansion) => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{pointer:number; left:number; top:number; x:number; y:number} | null>(null);
  const [box,setBox] = useState({w:0,h:0});
  const [scale,setScale] = useState(1.25);
  const [anchor,setAnchor] = useState({x:.5,y:.5});
  useLayoutEffect(()=>{
    const node = stage.current!;
    const measure = () => setBox({w:node.clientWidth,h:node.clientHeight});
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  },[]);
  const size = expansionSize(product,scale);
  const ratio = size.width / size.height;
  const availableW = Math.max(1,box.w-42), availableH = Math.max(1,box.h-42);
  const sourceW = Math.min(availableW,availableH*ratio) / Math.max(1.55,scale);
  const sourceH = sourceW / ratio;
  const w = sourceW*scale, h = sourceH*scale;
  const dx = w-sourceW, dy = h-sourceH;
  // The frame moves around the original. At the viewport edge the preview pans
  // to keep the entire result and all four edges accessible.
  const left = clamp((box.w-sourceW)/2-anchor.x*dx,21,box.w-w-21);
  const top = clamp((box.h-sourceH)/2-anchor.y*dy,21,box.h-h-21);
  const update = (x:number,y:number) => setAnchor({x:clamp(x),y:clamp(y)});
  return (
    <div className="poster-expand" role="dialog" aria-label="扩图预览">
      <div className="poster-expand-hint">
        <Move size={15} aria-hidden="true"/>拖动外框调整扩图位置
        <span>{size.width} × {size.height} px</span>
      </div>
      <div className="poster-expand-stage" ref={stage}>
        <div className="poster-expand-frame" tabIndex={0} aria-label="扩图范围，可拖动或用方向键微调"
          style={{left,top,width:w,height:h,visibility:box.w?'visible':'hidden'}}
          onPointerDown={event=>{
            if (event.button !== 0 || !event.isPrimary || scale===1) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current={pointer:event.pointerId,left:event.clientX,top:event.clientY,...anchor};
          }}
          onPointerMove={event=>{
            const start = drag.current;
            if (start?.pointer!==event.pointerId || !dx || !dy) return;
            update(start.x-(event.clientX-start.left)/dx,start.y-(event.clientY-start.top)/dy);
          }}
          onLostPointerCapture={()=>{drag.current=null;}}
          onPointerCancel={()=>{drag.current=null;}}
          onPointerUp={()=>{drag.current=null;}}
          onKeyDown={event=>{
            const step = event.shiftKey ? .25 : .05;
            const {x,y}=anchor;
            switch(event.key) {
              case 'ArrowLeft': update(x+step,y); break;
              case 'ArrowRight': update(x-step,y); break;
              case 'ArrowUp': update(x,y+step); break;
              case 'ArrowDown': update(x,y-step); break;
              default: return;
            }
            event.preventDefault();
          }}>
          <img src={product.imageUrl} alt={product.title} draggable={false}
            style={{width:sourceW,height:sourceH,left:dx*anchor.x,top:dy*anchor.y}} />
          {['tl','tr','bl','br'].map(corner=><i key={corner} aria-hidden="true" className={corner}/>)}
        </div>
      </div>
      <div className="poster-expand-controls">
        <label>
          <output>{scale.toFixed(2)}×</output>
          <input type="range" min="1" max="2" step="0.05" value={scale} aria-label="扩图倍数"
            aria-valuetext={`${scale.toFixed(2)} 倍`} autoFocus
            style={{background:`linear-gradient(to right,#197d9d ${(scale-1)*100}%, #e6ebed ${(scale-1)*100}%)`}}
            onChange={e=>setScale(e.currentTarget.valueAsNumber)} />
        </label>
        <button type="button" onClick={onCancel}>取消</button>
        <button type="button" className="expand-confirm" disabled={scale<=1}
          onClick={()=>onConfirm({scale,...anchor})}>确认扩图</button>
      </div>
    </div>
  );
}
