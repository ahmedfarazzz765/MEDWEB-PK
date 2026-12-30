import {useEffect,useMemo,useState} from 'react'
import {Link,useSearchParams} from 'react-router-dom'
import {ArrowLeft,ArrowRight} from 'lucide-react'
import {useSiteData} from '../hooks/useSiteData'
import {MemberCard,WhyMedwebCategoryCard} from '../sections/About'
import {buildCoreTeamDirectory,findCoreCategory,findCoreMember,memberKey,teamProfileUrl,coreCategoryUrl} from '../lib/coreTeamDirectory'
import Navbar from '../components/Navbar'
import Footer from '../sections/Footer'
import SectionHeading from '../components/SectionHeading'
import CardRowSkeleton from '../components/CardRowSkeleton'
import SectionEmptyState from '../components/SectionEmptyState'
import SEO from '../components/SEO'

const PAGE_SIZE=16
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
       record&&record.member.source!=='ambassador'?<div className="max-w-sm mx-auto"><Link to={coreCategoryUrl(record.category.id)} className="inline-flex items-center gap-2 text-sm font-semibold text-[#1655c3] mb-6"><ArrowLeft size={16}/> Back to {record.category.name}</Link><MemberCard member={record.member} showLinkedIn/></div>:<div className="text-center"><SectionEmptyState message="This public team profile is unavailable."/><Link to="/team" className="text-[#1655c3] font-semibold">See All Categories</Link></div>
     ):<>
       <SectionHeading word1={selected?(selected.name.split(' ').slice(0,-1).join(' ')||selected.name):'Core'} word2={selected?(selected.name.includes(' ')?selected.name.split(' ').at(-1):''):'Team'} subtitle={selected?selected.desc:'Meet the people behind MEDWEB.'} className="mb-6"/>
       {categoryParam?<><div className="flex items-center justify-between gap-3 mb-6 max-w-6xl mx-auto"><Link to="/team" className="inline-flex items-center gap-2 text-sm font-semibold text-[#1655c3]"><ArrowLeft size={16}/> See All Categories</Link>{selected&&<span className="text-sm font-bold text-[#0a1b3d]">{selected.members.length} {selected.members.length===1?'member':'members'}</span>}</div>
         {selected?.applyEnabled&&selected.applyFormId&&<div className="max-w-6xl mx-auto mb-6 rounded-xl p-5 flex items-center justify-between gap-4 flex-wrap bg-[#1655c3] text-white"><p className="text-sm font-semibold">Applications are open for {selected.name}.</p><Link to={'/form/'+encodeURIComponent(selected.applyFormId)} className="inline-flex items-center gap-2 bg-white text-[#1655c3] text-sm font-bold px-4 py-2 rounded-xl">Apply Now <ArrowRight size={15}/></Link></div>}
         {!selected?.members.length?<SectionEmptyState message="No public members in this category yet."/>:<><div className="core-member-grid flex flex-wrap justify-center items-stretch gap-3 sm:gap-5 max-w-6xl mx-auto">
           {selected.members.slice(0,visibleCount).map(member=><div className="w-full min-[400px]:w-[calc(50%-0.75rem)] sm:w-[280px] max-w-[340px] min-w-0" key={memberKey(member)}>{member.source==='ambassador'?<MemberCard member={{...member,bio:undefined}} to={teamProfileUrl(member)}/>:<MemberCard member={member}/>}</div>)}
         </div>{visibleCount<selected.members.length&&<div className="text-center mt-8"><button className="border-2 border-[#1655c3] text-[#1655c3] font-bold rounded-full px-6 py-3 text-sm" onClick={()=>setVisibleCount(n=>n+PAGE_SIZE)}>Load More ({selected.members.length-visibleCount} remaining)</button></div>}</>}
       </>:categories.length?<div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6 max-w-6xl mx-auto justify-items-center">{categories.map(c=><WhyMedwebCategoryCard key={c.id} category={c} memberCount={c.members.length} onSelect={select}/>)}</div>:<SectionEmptyState message="Team profiles will appear here when approved and published."/>}
     </>}
   </main></div><Footer/>
 </div>
}
