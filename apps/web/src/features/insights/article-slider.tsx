'use client';

import {useEffect, useRef, useState, type ReactNode} from 'react';
import type {Locale} from '@amc/shared';
import {IconButton} from '@/components/ui/animated-icon';
import styles from './insights.module.css';

export function ArticleSlider({locale,count,children}:{locale:Locale;count:number;children:ReactNode}) {
  const ar=locale==='ar';
  const track=useRef<HTMLDivElement>(null);
  const drag=useRef<{start:number;left:number;moving:boolean} | null>(null);
  const [position,setPosition]=useState({first:0,visible:count});
  const {first,visible}=position;
  const overflow=visible<count;

  useEffect(()=>{
    const el=track.current!;
    function measure(){
      const visible=Math.min(count,Number(getComputedStyle(el).getPropertyValue('--columns'))||1);
      const step=(el.scrollWidth-el.clientWidth)/(count-visible||1);
      const first=step?Math.min(count-visible,Math.round(Math.abs(el.scrollLeft)/step)):0;
      setPosition(old=>old.first===first&&old.visible===visible?old:{first,visible});
    }
    measure();
    const observer=new ResizeObserver(measure);
    observer.observe(el);
    el.addEventListener('scroll',measure,{passive:true});
    return ()=>{observer.disconnect();el.removeEventListener('scroll',measure);};
  },[count]);

  function move(index:number){
    const el=track.current;
    if(!el||!overflow)return;
    const step=(el.scrollWidth-el.clientWidth)/(count-visible);
    el.scrollTo({left:(ar?-1:1)*step*Math.max(0,Math.min(index,count-visible)),
      behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }

  return <>
    <div ref={track} className={styles.track} dir={ar?'rtl':'ltr'} role="group"
      aria-label={ar?'أحدث المقالات':'Latest articles'} tabIndex={overflow?0:undefined}
      onKeyDown={e=>{
        if(!overflow||e.altKey||e.ctrlKey||e.metaKey)return;
        if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
          e.preventDefault();
          const delta=(e.key==='ArrowRight')!==ar?1:-1;
          const links=Array.from(e.currentTarget.querySelectorAll<HTMLAnchorElement>('article > a'));
          const focused=links.findIndex(link=>link===e.target);
          if(focused<0)return move(first+delta);
          const next=focused+delta;
          const link=links[next];
          if(link){
            link.focus({preventScroll:true});
            if(next<first)move(next);
            else if(next>=first+visible)move(next-visible+1);
          }
        }
      }}
      onDragStart={e=>{if(overflow)e.preventDefault();}}
      onPointerDown={e=>{
        if(overflow&&e.pointerType==='mouse'&&e.button===0)
          drag.current={start:e.clientX,left:e.currentTarget.scrollLeft,moving:false};
      }}
      onPointerMove={e=>{
        const state=drag.current;
        if(!state||e.pointerType!=='mouse'||!(e.buttons&1))return;
        const delta=e.clientX-state.start;
        if(!state.moving&&Math.abs(delta)<5)return;
        if(!state.moving){
          state.moving=true;
          e.currentTarget.setPointerCapture(e.pointerId);
          e.currentTarget.dataset.dragging='true';
        }
        e.currentTarget.scrollLeft=state.left-delta;
      }}
      onLostPointerCapture={e=>{
        if(!drag.current?.moving)return;
        delete e.currentTarget.dataset.dragging;
        drag.current=null;
      }}
      onPointerUp={()=>{if(!drag.current?.moving)drag.current=null;}}
    >{children}</div>
    {overflow&&<div className={styles.controls}>
      <IconButton name="alt-arrow-left-linear" label={ar?'المقال السابق':'Previous article'}
        className="directional-control" disabled={!first} onClick={()=>move(first-1)}/>
      <span className={styles.progress} aria-hidden="true">
        <span style={{width:100*(first+visible)/count+'%'}}/>
      </span>
      <bdi role="status" dir="ltr">{first+1}{visible>1?'–'+(first+visible):''} / {count}</bdi>
      <IconButton name="alt-arrow-right-linear" label={ar?'المقال التالي':'Next article'}
        className="directional-control" disabled={first+visible>=count} onClick={()=>move(first+1)}/>
    </div>}
  </>;
}
