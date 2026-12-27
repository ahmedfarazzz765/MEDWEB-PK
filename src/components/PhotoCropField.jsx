import {useEffect,useRef,useState} from 'react'
// Square crop with adjustable zoom and centre; saved JPEG is suitable for the circular public frame.
export default function PhotoCropField({value,onChange,label='Profile photo',disabled=false}) {
  const [source,setSource]=useState('')
  const [image,setImage]=useState(null)
  const [zoom,setZoom]=useState(1)
  const [x,setX]=useState(.5),[y,setY]=useState(.5)
  const [error,setError]=useState('')
  const canvas=useRef(null), local=useRef('')
  useEffect(()=>()=>{if(local.current)URL.revokeObjectURL(local.current)},[])
  function start(url){setSource(url);setImage(null);setZoom(1);setX(.5);setY(.5);setError('')}
  useEffect(()=>{
    if(!source)return
    let alive=true
    const img=new Image();img.crossOrigin='anonymous'
    img.onload=()=>{if(alive)setImage(img)}
    img.onerror=()=>{if(alive)setError('Could not load this image. Select the original photo file instead.')}
    img.src=source
    return ()=>{alive=false}
  },[source])
  useEffect(()=>{
    if(!image||!canvas.current)return
    const size=Math.min(image.naturalWidth,image.naturalHeight)/zoom
    const ctx=canvas.current.getContext('2d')
    ctx.clearRect(0,0,512,512)
    ctx.drawImage(image,(image.naturalWidth-size)*x,(image.naturalHeight-size)*y,size,size,0,0,512,512)
  },[image,zoom,x,y])
  function choose(file){if(!file)return;if(local.current)URL.revokeObjectURL(local.current);local.current=URL.createObjectURL(file);start(local.current)}
  function apply(){try{let q=.85,out=canvas.current.toDataURL('image/jpeg',q);while(out.length>230000&&q>.3){q-=.1;out=canvas.current.toDataURL('image/jpeg',q)}if(out.length>230000)throw new Error('Image too large');onChange(out);setSource('')}catch(e){setError(e.message)}}
  return <div className="space-y-3">
    <p className="text-xs font-semibold text-gray-600">{label}</p>
    <div className="flex gap-3 items-center flex-wrap">
      {value&&<img src={value} alt="Current profile photo" className="w-20 h-20 rounded-full object-cover border-2 border-[#1655c3]"/>}
      <label className="text-sm text-blue-700 font-semibold"><span>Choose new photo</span><input type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled} onChange={e=>{choose(e.target.files?.[0]);e.target.value=''}} className="block mt-1 text-xs max-w-full"/></label>
      {value&&<button type="button" disabled={disabled} onClick={()=>start(value)} className="border rounded-lg px-3 py-2 text-xs font-semibold">Crop current photo</button>}
    </div>
    {source&&<div className="border rounded-xl p-4 space-y-3">
      <canvas ref={canvas} width={512} height={512} className="block w-44 h-44 max-w-full mx-auto rounded-full bg-gray-100"/>
      {[['Zoom',zoom,setZoom,1,3],['Horizontal',x,setX,0,1],['Vertical',y,setY,0,1]].map(([name,val,change,min,max])=><label key={name} className="flex items-center gap-3 text-xs"><span className="w-20">{name}</span><input type="range" min={min} max={max} step=".01" value={val} onChange={e=>change(Number(e.target.value))} className="flex-1 min-w-0"/></label>)}
      <div className="flex gap-2"><button type="button" disabled={!image||disabled} onClick={apply} className="rounded-lg bg-[#1655c3] text-white text-xs font-bold px-3 py-2 disabled:opacity-50">Use crop</button><button type="button" onClick={()=>setSource('')} className="border rounded-lg px-3 py-2 text-xs">Cancel</button></div>
    </div>}
    {error&&<p className="text-xs text-red-700" role="alert">{error}</p>}
  </div>
}
