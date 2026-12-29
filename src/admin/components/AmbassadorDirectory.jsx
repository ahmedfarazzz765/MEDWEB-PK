import { useMemo, useState, useEffect, useRef } from 'react'
import { ChevronLeft, ChevronRight, Search, Settings2, SlidersHorizontal, ArrowUpRight, UserRound } from 'lucide-react'
import CoverImage from '../../components/CoverImage'
import { directoryRole, directoryLogin, directoryDocuments, directoryFilters, filterAmbassadorDirectory, directorySelectedIds } from '../../lib/ambassadorDirectory'
import { isCardIssued, isLetterIssued } from '../../lib/ambassadorDocuments'
import './ambassadorDirectory.css'

export function AmbassadorAvatar({row,large=false}) {
  return <span className={'ad-avatar'+(large?' ad-avatar-lg':'')}>{row.imageUrl ? <CoverImage src={row.imageUrl} bias="center 25%" alt="" className="w-full h-full rounded-full"/> : <span>{row.name?.trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase() || <UserRound size={20}/>}</span>}</span>
}
export function AmbassadorBadge({children,tone='neutral'}) { return <span className={'ad-badge ad-'+tone}>{children}</span> }
const fields = [
 ['role','Designation',directoryRole],['status','Status',r=>r.status],['university','University',r=>r.university],
 ['city','City',r=>r.city],['documents','Documents',directoryDocuments],['login','Login',directoryLogin],
]
const PAGE_SIZE=10
export default function AmbassadorDirectory({rows,loading,canWrite,onManage,onManageSelected}) {
  const [filters,setFilters]=useState(directoryFilters),[page,setPage]=useState(0),[selected,setSelected]=useState(new Set())
  const filtered=useMemo(()=>filterAmbassadorDirectory(rows,filters),[rows,filters])
  const pageCount=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE)),current=Math.min(page,pageCount-1)
  const visible=filtered.slice(current*PAGE_SIZE,(current+1)*PAGE_SIZE)
  const selectIds=directorySelectedIds(rows,selected)
  const checkRef=useRef(null)
  const setFilter=(k,v)=>{setFilters(old=>({...old,[k]:v}));setPage(0)}
  const toggle=(ids,checked)=>setSelected(old=>{const next=new Set(old);ids.forEach(id=>checked?next.add(id):next.delete(id));return next})
  const checked=rows.length>0&&selectIds.length===rows.length
  useEffect(()=>{if(checkRef.current)checkRef.current.indeterminate=selectIds.length>0&&!checked},[selectIds.length,checked])
  return <section className="admin-card ad-directory" aria-label="Ambassador directory">
    <div className="ad-toolbar">
      <div className="ad-toolbar-top"><div><h3>Ambassador directory</h3><p>{loading?'Loading profiles…':filtered.length+' of '+rows.length+' ambassadors'}</p></div><label className="ad-search"><Search size={17}/><input aria-label="Search ambassadors" value={filters.search} onChange={e=>setFilter('search',e.target.value)} placeholder="Name, university, code…"/></label></div>
      <div className="ad-filters"><SlidersHorizontal size={16} aria-hidden="true"/>{fields.map(([key,label,get])=><select key={key} aria-label={label} value={filters[key]} onChange={e=>setFilter(key,e.target.value)}><option value="">All {label.toLowerCase()}</option>{[...new Set(rows.map(get).filter(Boolean))].sort().map(v=><option key={v}>{v}</option>)}</select>)}<button className="ad-text-button" onClick={()=>{setFilters(directoryFilters);setPage(0)}}>Clear</button></div>
      {canWrite&&<div className="ad-selection"><label><input ref={checkRef} type="checkbox" checked={checked} disabled={loading||!rows.length} onChange={e=>setSelected(e.target.checked?new Set(rows.map(r=>r.id)):new Set())}/> Select all ({rows.length})</label><span>{selectIds.length} selected across all pages</span><button className="ad-text-button" onClick={()=>setSelected(new Set())} disabled={!selectIds.length}>Clear selection</button><button className="ad-primary" disabled={loading||!selectIds.length} onClick={()=>onManageSelected(selectIds)}><Settings2 size={15}/> {checked?'Manage all':'Manage selected'} ({selectIds.length})</button></div>}
    </div>
    <div className="ad-table" role="table" aria-label="Ambassadors">
      <div className="ad-table-head ad-table-row" role="row"><span role="columnheader">{canWrite?'Select':''}</span>{['Ambassador','Designation','Status','Login','Documents','Actions'].map(label=><span key={label} role="columnheader">{label}</span>)}</div>
      {visible.map(row=><div className="ad-table-row ad-person-row" role="row" key={row.id}>
        <div role="cell" className="ad-check">{canWrite&&<input type="checkbox" aria-label={'Select '+row.name} checked={selected.has(row.id)} onChange={e=>toggle([row.id],e.target.checked)}/>}</div>
        <div role="cell" className="ad-person"><AmbassadorAvatar row={row}/><div><strong>{row.name}</strong><p>{row.university||'University not set'}{row.city?' · '+row.city:''}</p></div></div>
        <div role="cell" className="ad-field"><span className="ad-mobile-label">Designation</span><span className="ad-role">{directoryRole(row)}</span></div>
        <div role="cell" className="ad-field"><span className="ad-mobile-label">Status</span><AmbassadorBadge tone={row.status==='Active'?'green':'neutral'}>{row.status||'Unknown'}</AmbassadorBadge></div>
        <div role="cell" className="ad-field"><span className="ad-mobile-label">Login</span><AmbassadorBadge tone={directoryLogin(row)==='Active'?'green':directoryLogin(row)==='Invite sent'?'amber':'neutral'}>{directoryLogin(row)}</AmbassadorBadge></div>
        <div role="cell" className="ad-field ad-docs"><span className="ad-mobile-label">Documents</span><span><span className={'ad-dot '+(isCardIssued(row)?'ad-dot-green':'')}/> Card: {isCardIssued(row)?'Issued':'Pending'}</span><span><span className={'ad-dot '+(isLetterIssued(row)?'ad-dot-green':'')}/> Letter: {isLetterIssued(row)?'Issued':'Pending'}</span></div>
        <div role="cell" className="ad-manage"><button aria-label={'Manage '+row.name} className="ad-outline" onClick={()=>onManage(row.id)}>Manage <ArrowUpRight size={14}/></button></div>
      </div>)}
      {!visible.length&&<p className="ad-empty">{loading?'Loading ambassadors…':'No ambassadors match these filters.'}</p>}
    </div>
    <div className="ad-pagination"><span>{filtered.length?current*PAGE_SIZE+1:0}–{Math.min((current+1)*PAGE_SIZE,filtered.length)} of {filtered.length}</span><div><button aria-label="Previous page" disabled={current===0} onClick={()=>setPage(current-1)}><ChevronLeft size={17}/></button><span>Page {current+1} of {pageCount}</span><button aria-label="Next page" disabled={current===pageCount-1} onClick={()=>setPage(current+1)}><ChevronRight size={17}/></button></div></div>
  </section>
}
