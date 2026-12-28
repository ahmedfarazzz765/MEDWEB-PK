import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { displayAppointmentRole } from '../lib/ambassadorAppointments'
import CoverImage from '../components/CoverImage'
import watermark from '../assets/ambassadorWatermark'
import './ambassadorShowcase.css'

const marks = [
  [4, 8, 138, -23], [66, 2, 111, 17], [89, 22, 164, -31],
  [17, 36, 120, 26], [47, 49, 176, -13], [5, 77, 152, 32],
  [75, 75, 134, -25],
]
export function AmbassadorWatermarks() {
  return <div className="amb-marks" aria-hidden="true">{marks.map(([left,top,size,rotate],i)=>
    <img key={i} src={watermark} alt="" decoding="async" width={size} height={size}
      style={{left:left+'%',top:top+'%',width:size,height:size,transform:'rotate('+rotate+'deg)'}} />
  )}</div>
}
export function AmbassadorDivider(){return <div aria-hidden="true" className="amb-divider"/>}

function AmbassadorPortrait({ a, duplicate }) {
  const [failed,setFailed] = useState(false)
  useEffect(()=>setFailed(false),[a.imageUrl])
  return <article className="amb-person">
    <div className="amb-ring">
      <div className="amb-ring-motion" aria-hidden="true"/>
      <div className="amb-photo">
        {a.imageUrl&&!failed ? <CoverImage src={a.imageUrl} alt={duplicate?'':a.name} bias="center 25%" className="w-full h-full rounded-full" onError={()=>setFailed(true)}/> : <span>{a.name?.charAt(0)}</span>}
      </div>
    </div>
    <h3 className="amb-name">{a.name}</h3>
    <p className="amb-role">{displayAppointmentRole(a)}</p>
    {a.university&&<p className="amb-university">{a.university}</p>}
    <Link className="amb-profile-link" tabIndex={duplicate?-1:undefined} to={'/ambassadors/'+a.id}><span>View Profile <ArrowRight size={13} aria-hidden="true"/></span></Link>
  </article>
}

export default function AmbassadorShowcase({ items }) {
  const viewport = useRef(null)
  const group = useRef(null)
  const [width,setWidth] = useState(0)
  const [paused,setPaused] = useState(false)
  useEffect(()=>{
    const node = group.current
    if(!node)return
    const measure=()=>setWidth(node.getBoundingClientRect().width)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return ()=>observer.disconnect()
  },[items.length])
  if(!items.length)return null
  return <div className={'amb-showcase'+(paused?' amb-paused':'')}>
    <div ref={viewport} className="amb-viewport" aria-label="Ambassador profiles">
      <div className="amb-track" style={{'--amb-duration':Math.max(width/40,8)+'s'}}>
        {[0,1].map(copy=><div key={copy} ref={copy===0?group:undefined} aria-hidden={copy===1?true:undefined} className="amb-group" style={{'--amb-count':items.length}}>
          {items.map(a=><AmbassadorPortrait key={a.id} a={a} duplicate={copy===1}/>)}
        </div>)}
      </div>
    </div>
    <button className="amb-pause" type="button" onClick={()=>setPaused(p=>!p)} aria-pressed={paused}>{paused?'Resume motion':'Pause motion'}</button>
  </div>
}
