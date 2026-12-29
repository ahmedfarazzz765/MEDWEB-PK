import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import CoverImage from './CoverImage'
import './profileShowcase.css'
import '../sections/ambassadorShowcase.css'

export function ProfileRing({member,duplicate=false}) {
  const [failed,setFailed]=useState(false)
  useEffect(()=>setFailed(false),[member.imageUrl])
  return <div className="profile-ring"><div className="profile-ring-motion" aria-hidden="true"/><div className="profile-photo">{member.imageUrl&&!failed?<CoverImage src={member.imageUrl} alt={duplicate?'':member.name||''} bias="center 25%" onError={()=>setFailed(true)} draggable={false}/>:<span>{member.name?.charAt(0)||'?'}</span>}</div></div>
}
export function ShowcaseLink({to,duplicate=false,children='View Profile'}) {
  return <Link to={to} className="amb-profile-link" tabIndex={duplicate?-1:undefined}><span>{children}</span></Link>
}
export default function ShowcasePortrait({member,role,detail,to,linkLabel,duplicate=false}) {
  return <article className="profile-portrait"><ProfileRing member={member} duplicate={duplicate}/><h3>{member.name}</h3>{role&&<p className="profile-role">{role}</p>}{detail&&<p className="profile-detail">{detail}</p>}{to&&<ShowcaseLink to={to} duplicate={duplicate}>{linkLabel||'View Profile'}</ShowcaseLink>}</article>
}
