import {useEffect,useState} from 'react'
import {coursesService,webinarsService,ambassadorRanksService} from '../firebase/services'
import {referralPartners} from '../firebase/referralPartners'
import {DEFAULT_RANK_THRESHOLDS} from '../lib/ambassadorRank'
export default function usePortalData(ambassador){
  const [data,setData]=useState({courses:null,credits:null,registrations:null})
  const [errors,setErrors]=useState({})
  const [thresholds,setThresholds]=useState(DEFAULT_RANK_THRESHOLDS)
  const [attempt,setAttempt]=useState(0)
  useEffect(()=>ambassadorRanksService.listen(t=>{if(t)setThresholds(t)}),[])
  useEffect(()=>{
    let alive=true
    setData({courses:null,credits:null,registrations:null});setErrors({})
    if(!ambassador?.authUid)return
    const load=(key,promise)=>promise.then(value=>{if(alive)setData(prev=>({...prev,[key]:value}))}).catch(()=>{if(alive)setErrors(prev=>({...prev,[key]:true}))})
    load('courses',coursesService.getActive())
    load('credits',referralPartners.credits(ambassador.authUid).then(rows=>rows.filter(r=>r.partnerKind==='ambassador'&&r.partnerId===ambassador.id)))
    load('registrations',webinarsService.getRegistrationsByReferrerUid(ambassador.authUid))
    return()=>{alive=false}
  },[ambassador?.authUid,ambassador?.id,attempt])
  return {...data,errors,thresholds,retry:()=>setAttempt(a=>a+1)}
}
