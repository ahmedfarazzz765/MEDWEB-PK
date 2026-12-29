import {useEffect,useMemo,useState} from 'react'
import {Link,useSearchParams} from 'react-router-dom'
import {ArrowLeft,ArrowRight,Linkedin} from 'lucide-react'
import {useSiteData} from '../hooks/useSiteData'
import {MemberCard,WhyMedwebCategoryCard} from '../sections/About'
import ShowcasePortrait,{ProfileRing} from '../components/ShowcasePortrait'
import {buildCoreTeamDirectory,findCoreCategory,findCoreMember,memberKey,teamProfileUrl,coreCategoryUrl} from '../lib/coreTeamDirectory'
import Navbar from '../components/Navbar'
import Footer from '../sections/Footer'
import SectionHeading from '../components/SectionHeading'
import CardRowSkeleton from '../components/CardRowSkeleton'
import SectionEmptyState from '../components/SectionEmptyState'
import SEO from '../components/SEO'

const PAGE_SIZE=16
function publicLinkedIn(member){
 const url=String(member.linkedinUrl||member.linkedin||'').trim()
 if(!url)return ''
 try{const parsed=new URL(url.startsWith('http://')||url.startsWith('https://')?url:'https://'+url);return ['http:','https:'].includes(parsed.protocol)&&/^(?:[\w-]+\.)?linkedin\.com$/i.test(parsed.hostname)?parsed.href:''}catch{return ''}
}
function TeamMemberProfile({record}){
 const {member,category}=record
 const linkedin=publicLinkedIn(member)
 return <div className="max-w-3xl mx-auto">
   <Link to={coreCategoryUrl(category.id)} className="inline-flex items-center gap-2 text-sm font-semibold text-[#1655c3] mb-6"><ArrowLeft size={16}/> Back to {category.name}</Link>
   <article className="core-member-profile rounded-3xl border border-blue-100 bg-white overflow-hidden shadow-sm">
     <div className="h-3" style={{background:'linear-gradient(125deg,#64ac37 49%,#1655c3 49%)'}}/>
     <div className="p-6 sm:p-10 text-center">
       <ProfileRing member={member}/><h1 className="text-2xl sm:text-3xl font-black text-[#0a1b3d] break-words">{member.name}</h1>
       <p className="mt-2 text-sm font-bold text-[#1655c3] break-words">{member.role||'Team Member'}</p>
       <p className="mt-3 text-xs font-semibold inline-block rounded-full bg-green-50 px-3 py-1 text-green-800">{category.name}</p>
       {member.qualification&&<p className="mt-5 text-sm leading-relaxed text-slate-600 whitespace-pre-wrap break-words">{member.qualification}</p>}
       {member.bio&&<div className="mt-6 border-t border-slate-100 pt-5 text-left"><h2 className="text-lg font-bold text-[#0a1b3d] mb-2">About</h2><p className="text-sm leading-relaxed text-slate-600 whitespace-pre-wrap break-words">{member.bio}</p></div>}
       {linkedin&&<a href={linkedin} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#1655c3]"><Linkedin size={18}/> LinkedIn</a>}
     </div>
   </article>
 </div>
}
export default function TeamListPage(){
 const {team,teamCategories,advisory,ambassadors,loading}=useSiteData()
 const [params,setParams]=useSearchParams()
 const memberParam=params.get('member')
 const rawCategory=params.get('category')
 const categoryParam=rawCategory==='All'?null:rawCategory
 const categories=useMemo(()=>buildCoreTeamDirectory({team,advisory,ambassadors,teamCategories}),[team,advisory,ambassadors,teamCategories])
 const selected=categoryParam?findCoreCategory(categories,categoryParam):null
 const record=memberParam?findCoreMember(categories,memberParam):null
 const [visibleCount,setVisibleCount]=useState(PAGE_SIZE)
 useEffect(()=>{setVisibleCount(PAGE_SIZE)},[categoryParam])
 const select=id=>setParams({category:id})
 return <div className="font-poppins bg-[#f7f9fc] min-h-screen flex flex-col justify-between">
   <SEO title={record?record.member.name:selected?selected.name:'Core Team'} description="Meet the core team behind MEDWEB-PK, including executives, advisors and approved ambassador programme members." path="/team"/>
   <div><Navbar/><main className="max-w-7xl mx-auto px-4 pt-10 pb-16">
     <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-gray-500 hover:text-[#1655c3] mb-6"><ArrowLeft size={16}/> Back to Home</Link>
     {loading?<CardRowSkeleton count={4} cardWidth={260} cardHeight={260}/>:memberParam?(
       record&&record.member.source!=='ambassador'?<TeamMemberProfile record={record}/>:<div className="text-center"><SectionEmptyState message="This public team profile is unavailable."/><Link to="/team" className="text-[#1655c3] font-semibold">See All Categories</Link></div>
     ):<>
       <SectionHeading word1={selected?(selected.name.split(' ').slice(0,-1).join(' ')||selected.name):'Core'} word2={selected?(selected.name.includes(' ')?selected.name.split(' ').at(-1):''):'Team'} subtitle={selected?selected.desc:'Meet the people behind MEDWEB.'} className="mb-6"/>
       {categoryParam?<><div className="flex items-center justify-between gap-3 mb-6 max-w-6xl mx-auto"><Link to="/team" className="inline-flex items-center gap-2 text-sm font-semibold text-[#1655c3]"><ArrowLeft size={16}/> See All Categories</Link>{selected&&<span className="text-sm font-bold text-[#0a1b3d]">{selected.members.length} {selected.members.length===1?'member':'members'}</span>}</div>
         {selected?.applyEnabled&&selected.applyFormId&&<div className="max-w-6xl mx-auto mb-6 rounded-xl p-5 flex items-center justify-between gap-4 flex-wrap bg-[#1655c3] text-white"><p className="text-sm font-semibold">Applications are open for {selected.name}.</p><Link to={'/form/'+encodeURIComponent(selected.applyFormId)} className="inline-flex items-center gap-2 bg-white text-[#1655c3] text-sm font-bold px-4 py-2 rounded-xl">Apply Now <ArrowRight size={15}/></Link></div>}
         {!selected?.members.length?<SectionEmptyState message="No public members in this category yet."/>:<><div className="core-member-grid flex flex-wrap justify-center items-stretch gap-3 sm:gap-5 max-w-6xl mx-auto">
           {selected.members.slice(0,visibleCount).map(member=><div className="w-full min-[400px]:w-[calc(50%-0.75rem)] sm:w-[280px] max-w-[340px] min-w-0" key={memberKey(member)}>{member.source==='ambassador'?<div className="h-full rounded-xl border border-blue-100 bg-white p-3 sm:p-4"><ShowcasePortrait member={member} role={member.role||'Team Member'} detail={member.university} to={teamProfileUrl(member)}/></div>:<MemberCard member={member}/>}</div>)}
         </div>{visibleCount<selected.members.length&&<div className="text-center mt-8"><button className="border-2 border-[#1655c3] text-[#1655c3] font-bold rounded-full px-6 py-3 text-sm" onClick={()=>setVisibleCount(n=>n+PAGE_SIZE)}>Load More ({selected.members.length-visibleCount} remaining)</button></div>}</>}
       </>:categories.length?<div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6 max-w-6xl mx-auto justify-items-center">{categories.map(c=><WhyMedwebCategoryCard key={c.id} category={c} memberCount={c.members.length} onSelect={select}/>)}</div>:<SectionEmptyState message="Team profiles will appear here when approved and published."/>}
     </>}
   </main></div><Footer/>
 </div>
}
