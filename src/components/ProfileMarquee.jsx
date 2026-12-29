import { useEffect, useRef, useState } from 'react'
import './profileShowcase.css'

// Native touch scrolling + mouse drag; a second copy enables a seamless loop
// only when the real members do not fit. No shadow arrows or fake records.
export default function ProfileMarquee({items,renderItem,label,speed=28,className=''}) {
  const viewport=useRef(null),group=useRef(null),paused=useRef(false),hover=useRef(false),focused=useRef(false)
  const interaction=useRef({active:false,last:0}), drag=useRef(null), suppressClick=useRef(false)
  const [overflow,setOverflow]=useState(false),[userPaused,setUserPaused]=useState(false)
  const [reduced,setReduced]=useState(false)
  useEffect(()=>{
    const media=window.matchMedia('(prefers-reduced-motion: reduce)')
    const change=()=>setReduced(media.matches); change()
    media.addEventListener('change',change)
    return()=>media.removeEventListener('change',change)
  },[])
  useEffect(()=>{
    const node=viewport.current,first=group.current
    if(!node||!first)return
    const measure=()=>{const next=first.getBoundingClientRect().width>node.clientWidth+2;setOverflow(next);if(!next)node.scrollLeft=0}
    measure()
    const observer=new ResizeObserver(measure);observer.observe(node);observer.observe(first)
    return()=>observer.disconnect()
  },[items.length])
  useEffect(()=>{
    const node=viewport.current,first=group.current
    if(!node||!first||!overflow||reduced)return
    let id=null,last=0,carry=0,visible=true
    const tick=ts=>{
      const dt=last?Math.min((ts-last)/1000,.05):0;last=ts
      const state=interaction.current
      if(visible&&!document.hidden&&!paused.current&&!hover.current&&!focused.current&&!state.active&&Date.now()-state.last>1800) {
        const width=first.getBoundingClientRect().width
        carry+=speed*dt
        const dx=Math.floor(carry)
        if(dx&&width>0){carry-=dx;node.scrollLeft=(node.scrollLeft+dx)%width}
      } else carry=0
      id=requestAnimationFrame(tick)
    }
    const observer=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??true})
    observer.observe(node)
    id=requestAnimationFrame(tick)
    return()=>{cancelAnimationFrame(id);observer.disconnect()}
  },[overflow,reduced,speed])
  const toggle=()=>{paused.current=!paused.current;setUserPaused(paused.current)}
  const end=()=>{interaction.current.active=false;interaction.current.last=Date.now();drag.current=null}
  if(!items.length)return null
  return <div className={'profile-marquee '+className} data-paused={userPaused}>
    <div ref={viewport} className={'profile-viewport'+(overflow?' profile-overflow':'')} role="region" aria-label={label} tabIndex={overflow?0:undefined}
      onPointerEnter={e=>{if(e.pointerType==='mouse')hover.current=true}} onPointerLeave={e=>{if(e.pointerType==='mouse'){hover.current=false;if(drag.current&&!drag.current.moved)end()}}}
      onFocusCapture={()=>{focused.current=true}} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))focused.current=false}}
      onPointerDown={e=>{if(!overflow)return;suppressClick.current=false;interaction.current={active:true,last:Date.now()};if(e.pointerType==='mouse'&&e.button===0)drag.current={x:e.clientX,left:e.currentTarget.scrollLeft,id:e.pointerId,moved:false}}}
      onPointerMove={e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;const dx=e.clientX-d.x;if(!d.moved&&Math.abs(dx)<6)return;d.moved=true;suppressClick.current=true;if(!e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.scrollLeft=d.left-dx}}
      onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
      onClickCapture={e=>{if(suppressClick.current){e.preventDefault();e.stopPropagation();suppressClick.current=false}}}
      onScroll={()=>{if(interaction.current.active)interaction.current.last=Date.now()}}
      onWheel={()=>{interaction.current.last=Date.now()}}
      onKeyDown={e=>{if(e.target!==e.currentTarget)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();interaction.current.last=Date.now();e.currentTarget.scrollBy({left:e.key==='ArrowRight'?160:-160,behavior:reduced?'auto':'smooth'})}}}>
      <div className="profile-track">
        <div ref={group} className="profile-group">{items.map((item,i)=><div className="profile-item" key={item.source?item.source+':'+(item.id||i):item.id||i}>{renderItem(item,false)}</div>)}</div>
        {overflow&&<div className="profile-group" aria-hidden="true">{items.map((item,i)=><div className="profile-item" key={item.source?item.source+':'+(item.id||i):item.id||i}>{renderItem(item,true)}</div>)}</div>}
      </div>
    </div>
    {overflow&&!reduced&&<button type="button" className="profile-pause" aria-pressed={userPaused} onClick={toggle}>{userPaused?'Resume motion':'Pause motion'}</button>}
  </div>
}
