import { displayAppointmentRole } from '../lib/ambassadorAppointments'
import ProfileMarquee from '../components/ProfileMarquee'
import ShowcasePortrait from '../components/ShowcasePortrait'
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

export default function AmbassadorShowcase({items,label='Ambassador profiles',compact=false}) {
  return <ProfileMarquee items={items} label={label} className={compact?'profile-community-track':''}
    renderItem={(a,duplicate)=><ShowcasePortrait member={a} role={displayAppointmentRole(a)} detail={a.university}
      to={'/ambassadors/'+a.id} duplicate={duplicate}/>}/>
}
