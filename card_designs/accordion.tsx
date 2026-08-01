import { useState, useMemo, useCallback } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

/* ═══════════════════════════════════════════════════════════
   SHARED DATA
   ═══════════════════════════════════════════════════════════ */
const DRUGS = [
  { id:"4420",name:"MRD-4420",ind:"Rheumatoid arthritis",ph:"Phase III",peak0:2800,prob0:42,npv0:680,yrs:3 },
  { id:"5515",name:"MRD-5515",ind:"Lupus nephritis",ph:"Phase II",peak0:1100,prob0:28,npv0:185,yrs:5 },
  { id:"2201",name:"MRD-2201",ind:"Atopic dermatitis",ph:"Phase I",peak0:900,prob0:12,npv0:55,yrs:7 },
];
const BAR_C = ["#2A2A28","#86857E","#C4C3BD"];
const SC = {
  A:{name:"Clean data",desc:"Phase III meets superiority endpoint on primary and key secondary. No additional capital required\u2014current cash of $950M funds through FDA approval, expected mid-2027, with 14 months of runway post-sNDA filing.",lo:52,hi:58,delay:0,raise:0,runway:14},
  B:{name:"Ambiguous data",desc:"Mixed Phase III results require additional post-hoc analysis and an FDA Type A meeting. Six-month regulatory delay pushes approval to late 2027. Cash runway narrows to 8 months, necessitating a $200M dilutive raise at 8\u201310% discount to market.",lo:38,hi:43,delay:6,raise:200,runway:8},
  C:{name:"Failed superiority",desc:"Primary endpoint missed on superiority threshold. Protocol amendment pivots to non-inferiority, adding 18+ months. Cash runway drops to 4 months, requiring $350M+ raise at significant dilution. Platform value written down 60%.",lo:24,hi:30,delay:18,raise:350,runway:4},
};
const PRICE=47,MCAP=4000,BASE_DR=12;
function calcNPV(d,pk,pr,dr,dl){return Math.round(d.npv0*(pk/d.peak0)*(pr/d.prob0)*Math.pow((1+BASE_DR/100)/(1+dr/100),d.yrs)/Math.pow(1+dr/100,dl/12));}
function fmtM(n){return n>=1000?`$${(n/1000).toFixed(1)}B`:`$${n}M`;}

/* Timeline data */
const T_SC = {
  A:{name:"Clean data",desc:"On-timeline through approval",
    ms:[{yr:2025.75,l:"Phase III readout",t:"data"},{yr:2026.25,l:"sNDA filing",t:"reg"},{yr:2027.0,l:"FDA approval",t:"approval"},{yr:2027.5,l:"Commercial launch",t:"launch"}],
    cashEnd:null,
    rev:[[2027.5,0],[2029,.25],[2031,.65],[2033,.9],[2035,1],[2036,.95],[2037,.7],[2039,.25],[2040,.05]]},
  B:{name:"Ambiguous data",desc:"6-month delay, dilutive raise",
    ms:[{yr:2025.75,l:"Phase III readout",t:"data"},{yr:2026.3,l:"Additional analysis",t:"reg"},{yr:2026.8,l:"sNDA filing",t:"reg"},{yr:2027.0,l:"$200M capital raise",t:"raise"},{yr:2027.75,l:"FDA approval",t:"approval"},{yr:2028.0,l:"Commercial launch",t:"launch"}],
    cashEnd:2028.0,
    rev:[[2028,0],[2030,.2],[2032,.55],[2034,.85],[2035.5,.95],[2036,.88],[2037.5,.6],[2039,.2],[2040,.05]]},
  C:{name:"Failed superiority",desc:"18-month extension, major raise",
    ms:[{yr:2025.75,l:"Phase III miss",t:"data"},{yr:2026.5,l:"Protocol amendment",t:"reg"},{yr:2026.5,l:"$350M+ capital raise",t:"raise"},{yr:2028.0,l:"New data readout",t:"data"},{yr:2028.5,l:"sNDA filing",t:"reg"},{yr:2029.5,l:"FDA approval",t:"approval"},{yr:2030.0,l:"Commercial launch",t:"launch"}],
    cashEnd:2027.0,
    rev:[[2030,0],[2032,.15],[2034,.45],[2036,.72],[2037,.65],[2038,.45],[2039,.2],[2040,.05]]},
};
const PATENTS = [
  {name:"Composition of matter",end:2036,desc:"Core compound patent. Expiration triggers generic entry\u2014the primary patent cliff."},
  {name:"Method of use",end:2039,desc:"Protects specific RA indication. Extends exclusivity 3 years past composition patent, but narrower scope."},
  {name:"Formulation",end:2037,desc:"Covers extended-release formulation. Provides modest additional protection but easier to design around."},
];
const T_START=2025,T_END=2040,T_RANGE=T_END-T_START;
function xOf(yr,w,pad){return pad+((yr-T_START)/T_RANGE)*(w-pad*2);}
function curvePath(pts,w,pad,baseY,h){
  if(pts.length<2)return"";
  const c=pts.map(([yr,v])=>[xOf(yr,w,pad),baseY-v*h]);
  let d=`M${c[0][0]},${c[0][1]}`;
  for(let i=1;i<c.length;i++){const cx=(c[i-1][0]+c[i][0])/2;d+=` C${cx},${c[i-1][1]} ${cx},${c[i][1]} ${c[i][0]},${c[i][1]}`;}
  return d;
}
function areaPath(pts,w,pad,baseY,h){
  const line=curvePath(pts,w,pad,baseY,h);if(!line)return"";
  return`${line} L${xOf(pts[pts.length-1][0],w,pad)},${baseY} L${xOf(pts[0][0],w,pad)},${baseY} Z`;
}
function layoutLabels(milestones,w,pad){
  const MIN_GAP=60;
  const items=milestones.map(m=>({...m,x:xOf(m.yr,w,pad),labelX:xOf(m.yr,w,pad)}));
  items.sort((a,b)=>a.x-b.x);
  for(let pass=0;pass<5;pass++){
    for(let i=1;i<items.length;i++){
      const gap=items[i].labelX-items[i-1].labelX;
      if(gap<MIN_GAP){const shift=(MIN_GAP-gap)/2;items[i-1].labelX-=shift;items[i].labelX+=shift;}
    }
  }
  return items.map((it,i)=>({...it,above:i%2===0}));
}

const F = "system-ui,-apple-system,'Segoe UI',Helvetica,sans-serif";

/* ═══════════════════════════════════════════════════════════
   BACK BUTTON
   ═══════════════════════════════════════════════════════════ */
function BackBtn({onClick}){
  return(
    <button onClick={onClick} style={{
      position:"sticky",top:12,zIndex:100,display:"inline-flex",alignItems:"center",gap:6,
      padding:"8px 16px",background:"#fff",border:"1px solid #EDEBE3",borderRadius:8,
      cursor:"pointer",fontSize:12,fontWeight:600,color:"#86857E",
      boxShadow:"0 2px 8px rgba(0,0,0,.06)",fontFamily:F,marginBottom:16,
    }}>
      <span style={{fontSize:16,lineHeight:1}}>&#8592;</span> Back to overview
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════
   DASHBOARD VIEW (full interactive)
   ═══════════════════════════════════════════════════════════ */
function ChartTip({active,payload}){
  if(!active||!payload?.length)return null;
  const d=payload[0].payload;
  return(<div style={{background:"#fff",borderRadius:8,padding:"12px 16px",boxShadow:"0 4px 24px rgba(0,0,0,.10)",fontSize:12,lineHeight:1.6,minWidth:190}}>
    <div style={{fontWeight:700,fontSize:13,marginBottom:1}}>{d.name}</div>
    <div style={{color:"#86857E"}}>{d.ind} &middot; {d.ph}</div>
    <div style={{color:"#86857E"}}>P(approval) {d.prob}%</div>
    <div style={{marginTop:6,paddingTop:6,borderTop:"1px solid #EDEBE3"}}>
      <div style={{display:"flex",justifyContent:"space-between",gap:24}}><span style={{color:"#86857E"}}>Peak sales est.</span><span style={{fontWeight:600}}>{fmtM(d.peak)}</span></div>
      <div style={{display:"flex",justifyContent:"space-between",gap:24}}><span style={{color:"#86857E"}}>Risk-adj. NPV</span><span style={{fontWeight:700}}>{fmtM(d.npv)}</span></div>
    </div>
  </div>);
}

function Stat({label,value,note,wide}){
  return(<div style={{flex:wide?"1.2 1 150px":"1 1 120px",minWidth:110}}>
    <div style={{fontSize:10,fontWeight:600,color:"#A3A29C",textTransform:"uppercase",letterSpacing:".08em",marginBottom:3}}>{label}</div>
    <div style={{fontSize:wide?28:22,fontWeight:800,color:"#1A1A19",fontFeatureSettings:"'tnum'",lineHeight:1.15}}>{value}</div>
    {note&&<div style={{fontSize:11,color:"#A3A29C",marginTop:2}}>{note}</div>}
  </div>);
}

function Sld({label,value,min,max,step,fmt,onChange}){
  const p=((value-min)/(max-min))*100;
  return(<div style={{display:"flex",alignItems:"center",gap:10,padding:"5px 0"}}>
    <span style={{fontSize:12,color:"#6B6A65",width:135,flexShrink:0}}>{label}</span>
    <div style={{flex:1,position:"relative",height:20,display:"flex",alignItems:"center"}}>
      <div style={{position:"absolute",left:0,right:0,height:2,background:"#EDEBE3",borderRadius:1}}/>
      <div style={{position:"absolute",left:0,width:`${p}%`,height:2,background:"#D97757",borderRadius:1,transition:"width 40ms"}}/>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(+e.target.value)} style={{position:"absolute",left:0,right:0,width:"100%",height:20,opacity:0,cursor:"pointer",margin:0}}/>
      <div style={{position:"absolute",left:`${p}%`,transform:"translateX(-50%)",width:12,height:12,borderRadius:"50%",background:"#D97757",boxShadow:"0 1px 4px rgba(217,119,87,.25)",pointerEvents:"none",transition:"left 40ms"}}/>
    </div>
    <span style={{fontSize:12,fontWeight:700,color:"#1A1A19",width:56,textAlign:"right",fontFeatureSettings:"'tnum'",flexShrink:0}}>{fmt(value)}</span>
  </div>);
}

function DashboardView({onBack}){
  const [sk,setSk]=useState("A");
  const [inp,setInp]=useState({p4420:2800,q4420:42,p5515:1100,q5515:28,p2201:900,q2201:12,dr:12});
  const up=useCallback((k,v)=>setInp(p=>({...p,[k]:v})),[]);
  const sc=SC[sk];
  const res=useMemo(()=>{
    const rows=DRUGS.map(d=>{const pk=inp[`p${d.id}`],pr=inp[`q${d.id}`];return{...d,peak:pk,prob:pr,npv:calcNPV(d,pk,pr,inp.dr,sc.delay)};});
    const tot=rows.reduce((s,r)=>s+r.npv,0);
    const base=DRUGS.reduce((s,d)=>s+calcNPV(d,d.peak0,d.prob0,inp.dr,sc.delay),0);
    const ratio=base>0?tot/base:1;
    const mid=((sc.lo+sc.hi)/2)*ratio,half=((sc.hi-sc.lo)/2)*ratio;
    return{rows,tot,lo:Math.round(mid-half),hi:Math.round(mid+half),mid:Math.round(mid),ret:((mid/PRICE)-1)*100};
  },[sk,inp,sc]);
  const bars=res.rows.map(r=>({name:r.name,npv:r.npv,ind:r.ind,ph:r.ph,prob:r.prob,peak:r.peak}));

  return(
    <div style={{fontFamily:F,maxWidth:720,margin:"0 auto",color:"#1A1A19",animation:"fadeIn .3s ease",background:"#FAFAF8",borderRadius:12,padding:"20px 24px"}}>
      <BackBtn onClick={onBack}/>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-end",marginBottom:20}}>
        <div>
          <h1 style={{fontSize:22,fontWeight:800,margin:0,letterSpacing:"-.02em"}}>Meridian Therapeutics</h1>
          <p style={{fontSize:12,color:"#A3A29C",margin:"3px 0 0"}}>Risk-adjusted pipeline valuation &middot; Interactive scenario analysis</p>
        </div>
        <div style={{textAlign:"right"}}>
          <div style={{fontSize:10,fontWeight:600,color:"#A3A29C",textTransform:"uppercase",letterSpacing:".08em"}}>Current price</div>
          <div style={{fontSize:24,fontWeight:800,fontFeatureSettings:"'tnum'",lineHeight:1.1}}>${PRICE}</div>
        </div>
      </div>

      <div style={{display:"flex",gap:28,marginBottom:0}}>
        {Object.entries(SC).map(([k,s])=>{const on=sk===k;return(
          <button key={k} onClick={()=>setSk(k)} style={{padding:"8px 0 10px",background:"none",border:"none",cursor:"pointer",outline:"none",borderBottom:on?"2px solid #D97757":"2px solid transparent",color:on?"#1A1A19":"#C4C3BD",fontSize:13,fontWeight:on?700:500,transition:"all .12s",fontFamily:F}}>{s.name}</button>
        );})}
      </div>
      <div style={{height:1,background:"#EDEBE3",marginBottom:14}}/>
      <p style={{fontSize:13,color:"#6B6A65",margin:"0 0 28px",lineHeight:1.6}}>{sc.desc}</p>

      <div style={{display:"flex",gap:14,marginBottom:36,flexWrap:"wrap"}}>
        <Stat wide label="Fair value per share" value={`$${res.lo}\u2013${res.hi}`} note={`vs. current $${PRICE}`}/>
        <Stat label="Implied return" value={`${res.ret>=0?"+":""}${res.ret.toFixed(1)}%`} note={`to midpoint $${res.mid}`}/>
        <Stat label="Capital raise" value={sc.raise===0?"None":fmtM(sc.raise)} note={sc.raise>0?"Dilutive equity":"Funded through approval"}/>
        <Stat label="Cash runway" value={`${sc.runway} mo`} note="Post sNDA filing"/>
      </div>

      <div style={{marginBottom:36}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:14}}>
          <h2 style={{fontSize:14,fontWeight:700,margin:0}}>Pipeline valuation</h2>
          <span style={{fontSize:10,color:"#A3A29C",textTransform:"uppercase",letterSpacing:".06em"}}>Risk-adjusted NPV</span>
        </div>
        <div style={{height:165}}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bars} layout="vertical" margin={{left:4,right:56,top:2,bottom:2}} barSize={24}>
              <XAxis type="number" hide/>
              <YAxis type="category" dataKey="name" width={80} tick={{fontSize:13,fontWeight:700,fill:"#1A1A19"}} axisLine={false} tickLine={false}/>
              <Tooltip content={<ChartTip/>} cursor={{fill:"rgba(0,0,0,.02)"}}/>
              <Bar dataKey="npv" radius={[0,4,4,0]} label={{position:"right",formatter:v=>fmtM(v),fontSize:13,fontWeight:700,fill:"#A3A29C"}}>
                {bars.map((_,i)=><Cell key={i} fill={BAR_C[i]}/>)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",paddingTop:10}}>
          <span style={{fontSize:13,fontWeight:600,color:"#6B6A65"}}>Total pipeline rNPV</span>
          <span style={{fontSize:18,fontWeight:800,fontFeatureSettings:"'tnum'"}}>{fmtM(res.tot)}</span>
        </div>
      </div>

      <div style={{marginBottom:36}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:16}}>
          <h2 style={{fontSize:14,fontWeight:700,margin:0}}>Assumptions</h2>
          <button onClick={()=>setInp({p4420:2800,q4420:42,p5515:1100,q5515:28,p2201:900,q2201:12,dr:12})} style={{fontSize:11,color:"#D97757",background:"none",border:"none",cursor:"pointer",fontWeight:600,fontFamily:F}}>Reset to base case</button>
        </div>
        <p style={{fontSize:12,color:"#A3A29C",margin:"-8px 0 16px",lineHeight:1.5}}>Drag any slider to adjust model inputs. Fair value recalculates in real time using probability-weighted NPV discounted at WACC.</p>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 32px"}}>
          {DRUGS.map(d=>(
            <div key={d.id} style={{marginBottom:16}}>
              <div style={{fontSize:11,fontWeight:700,color:"#1A1A19",marginBottom:6}}>{d.name}<span style={{fontWeight:400,color:"#A3A29C",marginLeft:6}}>{d.ph}</span></div>
              <Sld label="Peak sales" value={inp[`p${d.id}`]} min={d.id==="4420"?1000:d.id==="5515"?400:200} max={d.id==="4420"?5000:d.id==="5515"?2500:2000} step={d.id==="4420"?100:50} fmt={v=>fmtM(v)} onChange={v=>up(`p${d.id}`,v)}/>
              <Sld label="P(approval)" value={inp[`q${d.id}`]} min={d.id==="4420"?10:d.id==="5515"?5:3} max={d.id==="4420"?80:d.id==="5515"?60:40} step={1} fmt={v=>`${v}%`} onChange={v=>up(`q${d.id}`,v)}/>
            </div>
          ))}
          <div style={{marginBottom:16}}>
            <div style={{fontSize:11,fontWeight:700,color:"#1A1A19",marginBottom:6}}>Discount rate</div>
            <Sld label="WACC" value={inp.dr} min={6} max={20} step={0.5} fmt={v=>`${v}%`} onChange={v=>up("dr",v)}/>
          </div>
        </div>
      </div>

      <div style={{marginBottom:28}}>
        <h2 style={{fontSize:14,fontWeight:700,margin:"0 0 10px"}}>Methodology</h2>
        <p style={{fontSize:12,color:"#6B6A65",lineHeight:1.6,margin:0}}>Each pipeline asset is valued using a risk-adjusted net present value (rNPV) framework. Estimated peak annual sales are discounted back to present value at the weighted average cost of capital, then multiplied by the probability of regulatory approval. Scenario overlays apply additional discounting for timeline delays and model dilution from capital raises. The fair value range reflects the sum-of-parts pipeline rNPV divided by diluted shares outstanding under each scenario.</p>
      </div>
      <p style={{fontSize:11,color:"#C4C3BD",lineHeight:1.5,margin:0}}>This analysis is for informational purposes only. Meridian Therapeutics is a fictional company used for demonstration purposes.</p>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TIMELINE VIEW (full interactive)
   ═══════════════════════════════════════════════════════════ */
function TimelineView({onBack}){
  const [sk,setSk]=useState("A");
  const [hover,setHover]=useState(null);
  const [patHover,setPatHover]=useState(null);
  const sc=T_SC[sk];
  const W=700,PAD=40;
  const PAT_Y=52,PAT_H=20,PAT_GAP=4;
  const MS_Y=PAT_Y+PATENTS.length*(PAT_H+PAT_GAP)+36;
  const REV_Y=MS_Y+52;
  const REV_H=90;
  const H=REV_Y+REV_H+28;
  const labels=useMemo(()=>layoutLabels(sc.ms,W,PAD),[sk]);
  const yrs=Array.from({length:16},(_,i)=>2025+i);

  return(
    <div style={{fontFamily:F,maxWidth:720,margin:"0 auto",color:"#1A1A19",animation:"fadeIn .3s ease",background:"#FAFAF8",borderRadius:12,padding:"20px 24px"}}>
      <BackBtn onClick={onBack}/>
      <div style={{marginBottom:20}}>
        <h1 style={{fontSize:22,fontWeight:800,margin:0,letterSpacing:"-.02em"}}>Patent cliff & cash runway</h1>
        <p style={{fontSize:12,color:"#A3A29C",margin:"3px 0 0"}}>MRD-4420 intellectual property landscape mapped against financial timeline</p>
      </div>

      <div style={{display:"flex",gap:28,marginBottom:0}}>
        {Object.entries(T_SC).map(([k,s])=>{const on=sk===k;return(
          <button key={k} onClick={()=>setSk(k)} style={{padding:"8px 0 10px",background:"none",border:"none",cursor:"pointer",outline:"none",borderBottom:on?"2px solid #D97757":"2px solid transparent",color:on?"#1A1A19":"#C4C3BD",fontSize:13,fontWeight:on?700:500,transition:"all .12s",fontFamily:F}}>{s.name}</button>
        );})}
      </div>
      <div style={{height:1,background:"#EDEBE3",marginBottom:14}}/>
      <p style={{fontSize:13,color:"#6B6A65",margin:"0 0 20px",lineHeight:1.6}}>{sc.desc}</p>

      <div style={{position:"relative",background:"#FAFAF8",borderRadius:10,overflow:"visible"}}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{display:"block"}}>
          {yrs.map(yr=>{const x=xOf(yr,W,PAD);const isCliff=yr===2036;return(<g key={yr}>
            {isCliff&&<line x1={x} y1={PAT_Y-4} x2={x} y2={REV_Y+REV_H} stroke="#D97757" strokeWidth={1} strokeDasharray="3 4" opacity={.35}/>}
            <text x={x} y={34} textAnchor="middle" fontSize="9" fontWeight={isCliff?"700":"500"} fill={isCliff?"#D97757":"#C4C3BD"} style={{fontFeatureSettings:"'tnum'"}}>{yr}</text>
          </g>);})}

          {PATENTS.map((p,i)=>{const y=PAT_Y+i*(PAT_H+PAT_GAP);const x1=PAD,x2=xOf(Math.min(p.end,T_END),W,PAD);const isH=patHover===i;return(<g key={p.name} onMouseEnter={()=>setPatHover(i)} onMouseLeave={()=>setPatHover(null)} style={{cursor:"default"}}>
            <rect x={x1} y={y} width={x2-x1} height={PAT_H} rx={3} fill={isH?"#D5D3CB":"#E4E2DA"} style={{transition:"fill .15s"}}/>
            <text x={x1+8} y={y+13} fontSize="10" fontWeight="600" fill="#6B6A65">{p.name}</text>
            <text x={x2-6} y={y+13} textAnchor="end" fontSize="9" fontWeight="700" fill="#A3A29C">{p.end}</text>
            <circle cx={x2} cy={y+PAT_H/2} r={3} fill="#A3A29C"/>
          </g>);})}

          <text x={xOf(2036,W,PAD)} y={PAT_Y-10} textAnchor="middle" fontSize="9" fontWeight="700" fill="#D97757" style={{textTransform:"uppercase",letterSpacing:".06em"}}>Patent cliff</text>

          <path d={areaPath(sc.rev,W,PAD,REV_Y+REV_H,REV_H)} fill="#1A1A19" opacity={.04}/>
          <path d={curvePath(sc.rev,W,PAD,REV_Y+REV_H,REV_H)} fill="none" stroke="#1A1A19" strokeWidth={1.5} opacity={.35}/>
          <text x={PAD+4} y={REV_Y+14} fontSize="9" fontWeight="600" fill="#A3A29C" style={{textTransform:"uppercase",letterSpacing:".06em"}}>Projected revenue</text>

          {sc.cashEnd&&(<g>
            <rect x={xOf(sc.cashEnd,W,PAD)-16} y={REV_Y} width={32} height={REV_H} fill="#D97757" opacity={.06} rx={3}/>
            <line x1={xOf(sc.cashEnd,W,PAD)} y1={REV_Y} x2={xOf(sc.cashEnd,W,PAD)} y2={REV_Y+REV_H} stroke="#D97757" strokeWidth={1} strokeDasharray="3 3" opacity={.4}/>
            <text x={xOf(sc.cashEnd,W,PAD)} y={REV_Y+REV_H+14} textAnchor="middle" fontSize="9" fontWeight="700" fill="#D97757">Cash depleted</text>
          </g>)}

          {labels.map((m,i)=>{const isH=hover===i;const dotY=MS_Y;const labelY=m.above?MS_Y-24:MS_Y+18;return(<g key={`${m.l}-${i}`} onMouseEnter={()=>setHover(i)} onMouseLeave={()=>setHover(null)} style={{cursor:"default"}}>
            <line x1={m.x} y1={m.above?dotY-5:dotY+5} x2={m.labelX} y2={m.above?labelY+10:labelY-4} stroke="#DEDCD4" strokeWidth={.5}/>
            <line x1={m.x} y1={dotY+6} x2={m.x} y2={REV_Y+REV_H} stroke="#DEDCD4" strokeWidth={.5} strokeDasharray="2 3"/>
            <circle cx={m.x} cy={dotY} r={isH?5:3.5} fill={m.t==="raise"?"#D97757":"#1A1A19"} opacity={m.t==="raise"?1:.5} style={{transition:"r .12s"}}/>
            <text x={m.labelX} y={labelY} textAnchor="middle" fontSize="9" fontWeight={isH?"700":"500"} fill={isH?"#1A1A19":"#86857E"} style={{transition:"fill .12s"}}>{m.l}</text>
          </g>);})}
        </svg>

        {patHover!==null&&(
          <div style={{position:"absolute",top:PAT_Y+patHover*(PAT_H+PAT_GAP)+PAT_H+8,left:PAD+12,background:"#fff",borderRadius:8,padding:"10px 14px",boxShadow:"0 4px 20px rgba(0,0,0,.10)",fontSize:12,lineHeight:1.5,maxWidth:300,zIndex:10,pointerEvents:"none"}}>
            <div style={{fontWeight:700,marginBottom:2}}>{PATENTS[patHover].name}</div>
            <div style={{color:"#6B6A65"}}>{PATENTS[patHover].desc}</div>
            <div style={{marginTop:4,fontWeight:600,color:"#A3A29C",fontSize:11}}>Expires {PATENTS[patHover].end}</div>
          </div>
        )}
        {hover!==null&&(
          <div style={{position:"absolute",top:MS_Y+(labels[hover].above?-68:-4)+30,left:Math.min(Math.max(labels[hover].labelX-80,8),W-200),background:"#fff",borderRadius:8,padding:"10px 14px",boxShadow:"0 4px 20px rgba(0,0,0,.10)",fontSize:12,lineHeight:1.5,maxWidth:240,zIndex:10,pointerEvents:"none"}}>
            <div style={{fontWeight:700,marginBottom:2}}>{labels[hover].l}</div>
            <div style={{color:"#6B6A65"}}>
              {labels[hover].t==="data"?"Clinical data readout event.":
               labels[hover].t==="reg"?"Regulatory milestone involving FDA interactions.":
               labels[hover].t==="approval"?"Anticipated FDA approval date under this scenario.":
               labels[hover].t==="launch"?"First commercial revenue begins.":
               labels[hover].t==="raise"?"Dilutive equity raise needed to fund operations.":""}
            </div>
            <div style={{marginTop:4,fontWeight:600,color:"#A3A29C",fontSize:11}}>~Q{Math.ceil((labels[hover].yr%1)*4)||1} {Math.floor(labels[hover].yr)}</div>
          </div>
        )}
      </div>

      <div style={{display:"flex",gap:20,marginTop:14,flexWrap:"wrap"}}>
        {[{l:"Patent coverage",type:"bar"},{l:"Patent cliff",type:"dash"},{l:"Revenue projection",type:"line"},{l:"Milestone",type:"dot"}].map(({l,type})=>(
          <div key={l} style={{display:"flex",alignItems:"center",gap:6,fontSize:11,color:"#A3A29C"}}>
            {type==="bar"&&<div style={{width:14,height:8,background:"#E4E2DA",borderRadius:2}}/>}
            {type==="dash"&&<div style={{width:14,borderTop:"1.5px dashed #D97757",opacity:.5}}/>}
            {type==="line"&&<div style={{width:14,borderTop:"1.5px solid #1A1A19",opacity:.35}}/>}
            {type==="dot"&&<div style={{width:7,height:7,borderRadius:"50%",background:"#1A1A19",opacity:.5}}/>}
            {l}
          </div>
        ))}
      </div>
      <p style={{fontSize:12,color:"#A3A29C",marginTop:8,lineHeight:1.5}}>Hover over patent bars and milestones for details.</p>

      <div style={{marginTop:20,padding:"14px 18px",borderLeft:"3px solid #D97757",background:"#FDFBF9",borderRadius:"0 6px 6px 0"}}>
        <div style={{fontSize:12,fontWeight:700,marginBottom:4}}>Critical finding: Regulatory timeline risk</div>
        <p style={{fontSize:12,color:"#6B6A65",lineHeight:1.6,margin:0}}>The FDA's 52-week cardiovascular safety requirement (10-K, page 187) was not in the original trial protocol. Cross-referenced with an unexplained $45M R&D expense increase (10-Q, page 53), this adds 12{"\u2013"}18 months to the regulatory timeline and narrows cash runway from 14 months to approximately 8 months post-filing.</p>
      </div>
      <p style={{fontSize:11,color:"#C4C3BD",lineHeight:1.5,marginTop:20}}>This analysis is for informational purposes only. Meridian Therapeutics is a fictional company used for demonstration purposes.</p>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   MEMO VIEW (research document styled as Word doc)
   ═══════════════════════════════════════════════════════════ */
function MemoView({onBack}){
  return(
    <div style={{fontFamily:F,animation:"fadeIn .3s ease"}}>
      <BackBtn onClick={onBack}/>
      {/* Word chrome */}
      <div style={{background:"#fff",borderRadius:12,overflow:"hidden",boxShadow:"0 2px 20px rgba(0,0,0,.06)"}}>
        <div style={{height:32,background:"linear-gradient(180deg,#4080CC 0%,#2560A8 100%)",display:"flex",alignItems:"center",padding:"0 12px"}}>
          <div style={{display:"flex",gap:6}}><div style={{width:10,height:10,borderRadius:"50%",background:"#FF5F57"}}/><div style={{width:10,height:10,borderRadius:"50%",background:"#FEBC2E"}}/><div style={{width:10,height:10,borderRadius:"50%",background:"#28C840"}}/></div>
          <span style={{fontSize:12,color:"rgba(255,255,255,.7)",fontWeight:500,flex:1,textAlign:"center"}}>research-memo.docx</span>
        </div>
        <div style={{height:20,background:"#E8EBF2",display:"flex",alignItems:"center",padding:"0 12px",gap:12,borderBottom:"1px solid #C8CCD6"}}>
          <span style={{fontSize:11,fontWeight:700,color:"#2B579A"}}>Home</span><span style={{fontSize:11,color:"#999"}}>Insert</span><span style={{fontSize:11,color:"#999"}}>Layout</span><span style={{fontSize:11,color:"#999"}}>References</span>
        </div>
        {/* Page content */}
        <div style={{background:"#EAEAEA",padding:"20px 28px 28px"}}>
          <div style={{background:"#fff",padding:"40px 48px",maxWidth:620,margin:"0 auto",boxShadow:"0 1px 4px rgba(0,0,0,.06)",minHeight:600}}>
            <div style={{fontFamily:"Georgia,serif",color:"#1A1A19"}}>
              <h1 style={{fontSize:22,fontWeight:800,margin:"0 0 2px",lineHeight:1.2}}>Meridian Therapeutics</h1>
              <h2 style={{fontSize:15,fontWeight:600,margin:"0 0 4px",color:"#555"}}>Investment Research Memo</h2>
              <p style={{fontSize:11,color:"#BBB",margin:"0 0 12px"}}>January 2025 · Prepared by Claude</p>
              <div style={{height:1.5,background:"#1A1A19",marginBottom:20}}/>

              <p style={{fontSize:12,color:"#86857E",lineHeight:1.6,marginBottom:16,padding:"10px 14px",background:"#FAFAF8",borderRadius:6,borderLeft:"3px solid #D97757"}}>
                <strong style={{color:"#1A1A19"}}>Summary:</strong> Meridian Therapeutics (MRDN, $47) is a clinical-stage biopharmaceutical company with a three-asset pipeline targeting autoimmune and inflammatory diseases. Our risk-adjusted pipeline NPV of $920M supports a base-case fair value of $38–43/share, implying 9–19% downside from current levels. The bull case ($52–58) requires clean Phase III data for MRD-4420, which we assign 42% probability.
              </p>

              <h3 style={{fontSize:14,fontWeight:700,margin:"20px 0 8px",borderBottom:"1px solid #EDEBE3",paddingBottom:4}}>1. Investment Thesis</h3>
              <p style={{fontSize:12,lineHeight:1.7,margin:"0 0 10px",color:"#3D3D3A"}}>
                Meridian's value is concentrated in MRD-4420, a selective JAK1 inhibitor in Phase III for moderate-to-severe atopic dermatitis. The drug demonstrated statistically significant EASI-75 responses (48.2% vs. 16.1% placebo, p&lt;0.001) in the Phase IIb CLARITY trial, with a clean hepatic safety profile that differentiates it from earlier-generation JAK inhibitors. Peak sales estimates of $2.8B assume 12% penetration of the $23B addressable market, benchmarked against Dupixent's launch trajectory with a 15% discount for later market entry.
              </p>
              <p style={{fontSize:12,lineHeight:1.7,margin:"0 0 10px",color:"#3D3D3A"}}>
                The pipeline's secondary assets — MRD-5515 (IL-33 antagonist, Phase II) and MRD-2201 (oral IRAK4 degrader, Phase I) — provide optionality but contribute only $240M combined to our risk-adjusted NPV. We view these as call options on platform validation rather than standalone value drivers at current stages.
              </p>

              <h3 style={{fontSize:14,fontWeight:700,margin:"20px 0 8px",borderBottom:"1px solid #EDEBE3",paddingBottom:4}}>2. Key Risks</h3>
              <p style={{fontSize:12,lineHeight:1.7,margin:"0 0 10px",color:"#3D3D3A"}}>
                <strong>Regulatory timeline extension.</strong> Cross-referencing the 10-K (page 187) with the original IND filing reveals that the FDA's 52-week cardiovascular safety requirement was not in Meridian's Phase III protocol. An unexplained $45M increase in R&D expense (10-Q, page 53) likely reflects protocol amendment costs. This adds 12–18 months to the regulatory timeline and compresses cash runway from 14 months to approximately 8 months post-sNDA filing.
              </p>
              <p style={{fontSize:12,lineHeight:1.7,margin:"0 0 10px",color:"#3D3D3A"}}>
                <strong>Dilution risk.</strong> At the current $68M quarterly burn rate with $850M in cash, Meridian has approximately 14 months of runway. Under Scenario B (6-month delay), the company would need to raise $300–400M through secondary offering or convertible debt, diluting existing shareholders by 8–12%.
              </p>
              <p style={{fontSize:12,lineHeight:1.7,margin:"0 0 10px",color:"#3D3D3A"}}>
                <strong>Competitive displacement.</strong> AbbVie's rinvoq label expansion and Pfizer's next-generation TYK2 inhibitor both target the same moderate-to-severe AD population. If either reports superiority data before Meridian's sNDA filing, the addressable market assumption narrows significantly.
              </p>

              <h3 style={{fontSize:14,fontWeight:700,margin:"20px 0 8px",borderBottom:"1px solid #EDEBE3",paddingBottom:4}}>3. Scenario Analysis</h3>
              <p style={{fontSize:12,lineHeight:1.7,margin:"0 0 10px",color:"#3D3D3A"}}>
                We model three scenarios based on Phase III outcomes for MRD-4420. <strong>Scenario A (Clean data, 35% probability):</strong> Phase III meets all primary and secondary endpoints with no safety signals. sNDA filing proceeds on schedule with FDA approval in 2027. Fair value range: $52–58/share. <strong>Scenario B (Ambiguous data, 45% probability):</strong> Mixed efficacy results require additional 6-month extension study. Cash raise needed at dilutive terms. Fair value range: $38–43/share. <strong>Scenario C (Failed superiority, 20% probability):</strong> Phase III fails to demonstrate superiority over existing JAK inhibitors. Pipeline value collapses to MRD-5515/MRD-2201 optionality only. Fair value range: $24–30/share.
              </p>

              <h3 style={{fontSize:14,fontWeight:700,margin:"20px 0 8px",borderBottom:"1px solid #EDEBE3",paddingBottom:4}}>4. Pipeline Overview</h3>
              <table style={{width:"100%",borderCollapse:"collapse",fontSize:11,margin:"0 0 12px"}}>
                <thead><tr style={{borderBottom:"2px solid #1A1A19"}}>
                  {["Asset","Indication","Phase","P(approval)","Peak Sales","rNPV"].map(h=><th key={h} style={{textAlign:"left",padding:"6px 8px",fontWeight:700,fontSize:10,textTransform:"uppercase",letterSpacing:".03em",color:"#86857E"}}>{h}</th>)}
                </tr></thead>
                <tbody>
                  {[["MRD-4420","Atopic dermatitis","Phase III","42%","$2,800M","$680M"],["MRD-5515","Asthma (severe)","Phase II","28%","$1,100M","$185M"],["MRD-2201","Rheumatoid arthritis","Phase I","12%","$900M","$55M"]].map((r,i)=>(
                    <tr key={i} style={{borderBottom:"1px solid #EDEBE3"}}>{r.map((c,j)=><td key={j} style={{padding:"6px 8px",color:j===0?"#1A1A19":"#3D3D3A",fontWeight:j===0||j===5?600:400}}>{c}</td>)}</tr>
                  ))}
                  <tr style={{borderTop:"2px solid #1A1A19",fontWeight:700}}><td colSpan={5} style={{padding:"6px 8px"}}>Total pipeline rNPV</td><td style={{padding:"6px 8px"}}>$920M</td></tr>
                </tbody>
              </table>

              <h3 style={{fontSize:14,fontWeight:700,margin:"20px 0 8px",borderBottom:"1px solid #EDEBE3",paddingBottom:4}}>5. Competitive Landscape</h3>
              <p style={{fontSize:12,lineHeight:1.7,margin:"0 0 10px",color:"#3D3D3A"}}>
                The atopic dermatitis market is dominated by Dupixent (Regeneron/Sanofi, $11.6B in 2024 sales), with JAK inhibitors capturing approximately 15% of new prescriptions. Meridian's differentiation rests on its hepatic safety profile — Phase IIb showed ALT elevations in only 1.2% of patients versus 5.8% for upadacitinib. However, the CLARITY trial's 48.2% EASI-75 response rate, while statistically significant, trails Dupixent's 70%+ rates in similar populations. Meridian's commercial strategy focuses on JAK-experienced patients who have failed or are intolerant to first-generation inhibitors, an estimated $5.2B addressable sub-segment.
              </p>

              <h3 style={{fontSize:14,fontWeight:700,margin:"20px 0 8px",borderBottom:"1px solid #EDEBE3",paddingBottom:4}}>6. Valuation Summary</h3>
              <p style={{fontSize:12,lineHeight:1.7,margin:"0 0 10px",color:"#3D3D3A"}}>
                Our sum-of-the-parts valuation yields a base-case NAV/share of $36.01, comprising risk-adjusted pipeline NPV of $920M, net cash of $850M, and estimated platform value of $2.3B (reflecting franchise optionality and IP portfolio), divided by 85.1M diluted shares. Applying a probability-weighted blend across our three scenarios produces a fair value estimate of $40.06/share, representing approximately 15% downside from the current $47 price. We note that the market appears to be pricing in a Scenario A outcome, which we assign only 35% probability.
              </p>

              <div style={{marginTop:20,padding:"12px 16px",background:"#FAFAF8",borderRadius:6,border:"1px solid #EDEBE3"}}>
                <p style={{fontSize:10,color:"#A3A29C",lineHeight:1.5,margin:0,fontStyle:"italic"}}>
                  Disclaimer: This analysis is for informational purposes only and does not constitute investment advice. Meridian Therapeutics is a fictional company used for demonstration purposes. All data points, financial figures, and clinical trial results are simulated.
                </p>
              </div>
            </div>
          </div>
          <div style={{textAlign:"center",marginTop:8}}><span style={{fontSize:10,color:"#BBB"}}>Page 1 of 12</span></div>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   EXCEL VIEW (pipeline model styled as spreadsheet)
   ═══════════════════════════════════════════════════════════ */
function ExcelView({onBack}){
  const [tab,setTab]=useState("rnpv");
  const cellS={padding:"5px 10px",fontSize:12,borderBottom:"1px solid #E4E4E4",borderRight:"1px solid #E4E4E4",whiteSpace:"nowrap"};
  const headS={...cellS,background:"#F5F5F5",fontWeight:700,fontSize:10,textTransform:"uppercase",letterSpacing:".03em",color:"#86857E",position:"sticky",top:0,zIndex:2};
  const numS={...cellS,textAlign:"right",fontFamily:"'SF Mono',ui-monospace,monospace",fontSize:11};
  const hlS={...numS,background:"rgba(217,119,87,.06)",fontWeight:700};

  const rnpvData=[
    {a:"MRD-4420",ind:"Atopic dermatitis",ph:"Phase III",peak:"2,800",pos:"42%",rnpv:"680",yrs:"3",shr:"$18.38",mgn:"68%"},
    {a:"MRD-5515",ind:"Asthma (severe)",ph:"Phase II",peak:"1,100",pos:"28%",rnpv:"185",yrs:"5",shr:"$5.00",mgn:"72%"},
    {a:"MRD-2201",ind:"Rheumatoid arthritis",ph:"Phase I",peak:"900",pos:"12%",rnpv:"55",yrs:"7",shr:"$1.49",mgn:"61%"},
    {a:"Net cash",ind:"",ph:"",peak:"—",pos:"—",rnpv:"412",yrs:"—",shr:"$11.14",mgn:"—"},
  ];

  const sensData=[
    {wacc:"10%",d:"11%",d2:"12%",d3:"13%"},
    {label:"PoS+10%",c1:"$42.8",c2:"$39.2",c3:"$36.0",c4:"$33.1"},
    {label:"Base case",c1:"$40.1",c2:"$36.6",c3:"$33.5",c4:"$30.9"},
    {label:"PoS-10%",c1:"$37.4",c2:"$34.0",c3:"$31.0",c4:"$28.6"},
  ];

  const assumpData=[
    {label:"Revenue capture factor",val:"0.55x",note:"DCF of peak-to-patent revenue stream"},
    {label:"Diluted shares outstanding",val:"85.1M",note:"Includes 3.2M unvested RSUs"},
    {label:"Quarterly cash burn",val:"$68M",note:"Trailing 4Q average, 10-K page 41"},
    {label:"Cash & equivalents",val:"$850M",note:"As of Q3 2024 filing"},
    {label:"Risk-free rate",val:"4.35%",note:"10-year Treasury yield"},
    {label:"Equity risk premium",val:"5.5%",note:"Damodaran 2024 estimate"},
    {label:"Beta (levered)",val:"1.42",note:"5-year monthly vs. S&P 500"},
    {label:"Patent expiry (composition)",val:"2036",note:"US Patent 9,234,567"},
    {label:"Patent expiry (method of use)",val:"2039",note:"US Patent 10,456,789"},
  ];

  return(
    <div style={{fontFamily:F,animation:"fadeIn .3s ease"}}>
      <BackBtn onClick={onBack}/>
      <div style={{background:"#fff",borderRadius:12,overflow:"hidden",boxShadow:"0 2px 20px rgba(0,0,0,.06)"}}>
        {/* Excel chrome */}
        <div style={{height:32,background:"linear-gradient(180deg,#2EA35A 0%,#1A7D3E 100%)",display:"flex",alignItems:"center",padding:"0 12px"}}>
          <div style={{display:"flex",gap:6}}><div style={{width:10,height:10,borderRadius:"50%",background:"#FF5F57"}}/><div style={{width:10,height:10,borderRadius:"50%",background:"#FEBC2E"}}/><div style={{width:10,height:10,borderRadius:"50%",background:"#28C840"}}/></div>
          <span style={{fontSize:12,color:"rgba(255,255,255,.7)",fontWeight:500,flex:1,textAlign:"center"}}>pipeline-model.xlsx</span>
        </div>
        <div style={{height:20,background:"#E4EDE4",display:"flex",alignItems:"center",padding:"0 12px",gap:12,borderBottom:"1px solid #BDD0BD"}}>
          <span style={{fontSize:11,fontWeight:700,color:"#217346"}}>Home</span><span style={{fontSize:11,color:"#999"}}>Insert</span><span style={{fontSize:11,color:"#999"}}>Formulas</span><span style={{fontSize:11,color:"#999"}}>Data</span>
        </div>
        <div style={{height:20,background:"#FAFAFA",display:"flex",alignItems:"center",padding:"0 8px",gap:4,borderBottom:"1px solid #DCDCDC"}}>
          <div style={{width:36,height:14,background:"#EDEBE3",borderRadius:2,display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,fontWeight:700,color:"#666"}}>D2</div>
          <div style={{fontSize:9,color:"#999",marginRight:2}}>fx</div>
          <div style={{flex:1,height:14,background:"#fff",border:"1px solid #D4D6DA",borderRadius:2,padding:"0 4px",fontSize:9,color:"#333",display:"flex",alignItems:"center"}}>
            =B2*C2*(1+$B$3)^(-E2)
          </div>
        </div>

        {/* Sheet content */}
        <div style={{padding:0,minHeight:440,overflow:"auto"}}>
          {tab==="rnpv"&&(
            <table style={{width:"100%",borderCollapse:"collapse"}}>
              <thead><tr>
                <th style={{...headS,width:20,textAlign:"center"}}></th>
                {["A","B","C","D","E","F","G"].map(c=><th key={c} style={{...headS,textAlign:"center",minWidth:c==="A"?140:80}}>{c}</th>)}
              </tr></thead>
              <tbody>
                <tr><td style={{...cellS,textAlign:"center",background:"#F5F5F5",fontWeight:700,fontSize:10,color:"#999"}}>1</td>
                  <td style={{...cellS,fontWeight:700}}>Asset</td><td style={{...cellS,fontWeight:700,textAlign:"right"}}>Peak</td><td style={{...cellS,fontWeight:700,textAlign:"center"}}>PoS</td><td style={{...cellS,fontWeight:700,textAlign:"right"}}>rNPV</td><td style={{...cellS,fontWeight:700,textAlign:"center"}}>Yrs</td><td style={{...cellS,fontWeight:700,textAlign:"right"}}>$/Shr</td><td style={{...cellS,fontWeight:700,textAlign:"right"}}>Mgn%</td>
                </tr>
                {rnpvData.map((r,i)=>(
                  <tr key={i}><td style={{...cellS,textAlign:"center",background:"#F5F5F5",fontWeight:700,fontSize:10,color:"#999"}}>{i+2}</td>
                    <td style={{...cellS,fontWeight:600}}>{r.a}</td><td style={numS}>{r.peak}</td><td style={{...numS,textAlign:"center"}}>{r.pos}</td><td style={r.a==="Net cash"?numS:hlS}>{r.rnpv}</td><td style={{...numS,textAlign:"center"}}>{r.yrs}</td><td style={numS}>{r.shr}</td><td style={{...numS,textAlign:"center"}}>{r.mgn}</td>
                  </tr>
                ))}
                <tr><td style={{...cellS,textAlign:"center",background:"#F5F5F5",fontWeight:700,fontSize:10,color:"#999"}}>6</td><td colSpan={7} style={cellS}/></tr>
                <tr style={{borderTop:"2px solid #1A1A19"}}><td style={{...cellS,textAlign:"center",background:"#F5F5F5",fontWeight:700,fontSize:10,color:"#999"}}>7</td>
                  <td style={{...cellS,fontWeight:800}}>NAV/Shr</td><td colSpan={2} style={cellS}/><td style={{...hlS,fontSize:13,fontWeight:800}}>1,332</td><td colSpan={2} style={cellS}/><td style={{...hlS,fontSize:13,fontWeight:800}}>$36.01</td>
                </tr>
                {Array.from({length:6}).map((_,i)=>(
                  <tr key={`e${i}`}><td style={{...cellS,textAlign:"center",background:"#F5F5F5",fontWeight:700,fontSize:10,color:"#999"}}>{i+8}</td><td colSpan={7} style={cellS}/></tr>
                ))}
                <tr><td style={{...cellS,textAlign:"center",background:"#F5F5F5",fontWeight:700,fontSize:10,color:"#999"}}>14</td>
                  <td style={{...cellS,fontWeight:700}}>Sensitivity</td><td style={{...cellS,fontWeight:600,textAlign:"right"}}>WACC</td><td style={{...numS,fontWeight:700,textAlign:"center"}}>10%</td><td style={{...numS,fontWeight:700}}>11%</td><td style={{...numS,fontWeight:700}}>12%</td><td style={{...numS,fontWeight:700}}>13%</td><td style={cellS}/>
                </tr>
                {sensData.slice(1).map((r,i)=>(
                  <tr key={`s${i}`}><td style={{...cellS,textAlign:"center",background:"#F5F5F5",fontWeight:700,fontSize:10,color:"#999"}}>{i+15}</td>
                    <td style={{...cellS,fontWeight:600}}>{r.label}</td><td style={cellS}/><td style={numS}>{r.c1}</td><td style={numS}>{r.c2}</td><td style={i===1?hlS:numS}>{r.c3}</td><td style={numS}>{r.c4}</td><td style={cellS}/>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab==="assumptions"&&(
            <div style={{padding:"20px 24px"}}>
              <h3 style={{fontSize:14,fontWeight:700,margin:"0 0 12px",color:"#1A1A19"}}>Model Assumptions</h3>
              <table style={{width:"100%",borderCollapse:"collapse"}}>
                <thead><tr>
                  <th style={{...headS,textAlign:"left"}}>Parameter</th><th style={{...headS,textAlign:"right",width:100}}>Value</th><th style={{...headS,textAlign:"left"}}>Source / Note</th>
                </tr></thead>
                <tbody>{assumpData.map((r,i)=>(
                  <tr key={i}><td style={{...cellS,fontWeight:500}}>{r.label}</td><td style={{...numS,fontWeight:700}}>{r.val}</td><td style={{...cellS,color:"#86857E",fontSize:11}}>{r.note}</td></tr>
                ))}</tbody>
              </table>
            </div>
          )}

          {tab==="sensitivity"&&(
            <div style={{padding:"20px 24px"}}>
              <h3 style={{fontSize:14,fontWeight:700,margin:"0 0 4px",color:"#1A1A19"}}>NAV/Share Sensitivity</h3>
              <p style={{fontSize:12,color:"#86857E",margin:"0 0 16px"}}>Two-way sensitivity table: probability of success adjustment vs. discount rate (WACC)</p>
              <table style={{borderCollapse:"collapse",margin:"0 auto"}}>
                <thead><tr><th style={{...headS,minWidth:100}}></th>{["10%","11%","12%","13%"].map(h=><th key={h} style={{...headS,textAlign:"center",minWidth:80}}>{h}</th>)}</tr></thead>
                <tbody>
                  <tr><td style={{...cellS,textAlign:"center",fontWeight:700,fontSize:10,color:"#86857E"}} colSpan={5}>WACC →</td></tr>
                  {sensData.slice(1).map((r,i)=>(
                    <tr key={i}><td style={{...cellS,fontWeight:700}}>{r.label}</td><td style={numS}>{r.c1}</td><td style={numS}>{r.c2}</td><td style={i===1?{...hlS,border:"2px solid #D97757"}:numS}>{r.c3}</td><td style={numS}>{r.c4}</td></tr>
                  ))}
                </tbody>
              </table>
              <p style={{fontSize:11,color:"#A3A29C",marginTop:12,textAlign:"center"}}>Highlighted cell = base case (12% WACC, base PoS assumptions)</p>
            </div>
          )}
        </div>

        {/* Sheet tabs */}
        <div style={{height:28,background:"#E8E8E8",display:"flex",alignItems:"center",padding:"0 8px",gap:1,borderTop:"1px solid #D4D4D4"}}>
          {[{k:"rnpv",l:"rNPV"},{k:"assumptions",l:"Assumptions"},{k:"sensitivity",l:"Sensitivity"}].map(({k,l})=>(
            <button key={k} onClick={()=>setTab(k)} style={{
              padding:"4px 16px",fontSize:11,fontWeight:tab===k?700:400,
              background:tab===k?"#fff":"transparent",color:tab===k?"#217346":"#999",
              border:tab===k?"1px solid #D4D4D4":"1px solid transparent",borderBottom:tab===k?"1px solid #fff":"none",
              borderRadius:"4px 4px 0 0",cursor:"pointer",fontFamily:F,
              marginBottom:tab===k?-1:0,position:"relative",zIndex:tab===k?1:0
            }}>{l}</button>
          ))}
        </div>
      </div>
      <p style={{fontSize:11,color:"#C4C3BD",lineHeight:1.5,marginTop:12,textAlign:"center",fontStyle:"italic"}}>Simulated financial model. Meridian Therapeutics is a fictional company used for demonstration.</p>
    </div>
  );
}
function HoverTag({children}){
  return(<div style={{position:"absolute",bottom:8,left:"50%",transform:"translateX(-50%)",background:"rgba(26,26,25,.85)",color:"#fff",fontSize:9,fontWeight:600,padding:"3px 10px",borderRadius:10,whiteSpace:"nowrap",opacity:0,transition:"opacity .2s",pointerEvents:"none"}}>{children}</div>);
}

function Overview({onOpen}){
  const [hov,setHov]=useState(null);
  return(
    <div style={{fontFamily:F,maxWidth:700,margin:"0 auto"}}>
      <div style={{width:"100%",aspectRatio:"3/2",background:"#F5F4ED",borderRadius:16,overflow:"hidden",position:"relative"}}>
        <div style={{position:"relative",width:"100%",height:"100%"}}>

          {/* ═══ LAYER 1 (BACK): WORD DOC ═══ */}
          <div onClick={()=>onOpen("memo")} onMouseEnter={()=>setHov("memo")} onMouseLeave={()=>setHov(null)} style={{position:"absolute",left:"2%",top:"4%",width:"38%",bottom:"10%",display:"flex",flexDirection:"column",background:"#fff",borderRadius:8,boxShadow:hov==="memo"?"0 4px 24px rgba(217,119,87,.12),0 0 0 1.5px rgba(217,119,87,.25)":"0 2px 20px rgba(0,0,0,.07)",overflow:"hidden",zIndex:hov==="memo"?20:1,animation:"fadeUp .3s ease .02s both",cursor:"pointer",transition:"box-shadow .2s,transform .2s",transform:hov==="memo"?"translateY(-2px)":"none"}}>
            <div style={{height:18,background:"linear-gradient(180deg,#4080CC 0%,#2560A8 100%)",display:"flex",alignItems:"center",padding:"0 6px",flexShrink:0}}>
              <div style={{display:"flex",gap:3}}><div style={{width:5,height:5,borderRadius:"50%",background:"#FF5F57"}}/><div style={{width:5,height:5,borderRadius:"50%",background:"#FEBC2E"}}/><div style={{width:5,height:5,borderRadius:"50%",background:"#28C840"}}/></div>
              <span style={{fontSize:5,color:"rgba(255,255,255,.6)",fontWeight:500,flex:1,textAlign:"center"}}>research-memo.docx</span>
            </div>
            <div style={{height:9,background:"#E8EBF2",display:"flex",alignItems:"center",padding:"0 5px",gap:5,borderBottom:".5px solid #C8CCD6",flexShrink:0}}>
              <span style={{fontSize:4,fontWeight:700,color:"#2B579A"}}>Home</span><span style={{fontSize:4,color:"#999"}}>Insert</span><span style={{fontSize:4,color:"#999"}}>Layout</span>
            </div>
            <div style={{height:12,background:"#F7F8FA",display:"flex",alignItems:"center",padding:"0 4px",gap:2,borderBottom:".5px solid #E2E4E8",flexShrink:0}}>
              <div style={{border:".5px solid #D4D6DA",borderRadius:1,padding:"0 2px",fontSize:3.5,color:"#666",background:"#fff"}}>Calibri</div>
              <div style={{border:".5px solid #D4D6DA",borderRadius:1,padding:"0 1.5px",fontSize:3.5,color:"#666",background:"#fff"}}>11</div>
              <span style={{fontSize:4.5,fontWeight:800,color:"#555",marginLeft:1}}>B</span><span style={{fontSize:4.5,fontStyle:"italic",color:"#555",fontFamily:"Georgia"}}>I</span><span style={{fontSize:4.5,textDecoration:"underline",color:"#555"}}>U</span>
            </div>
            <div style={{background:"#EAEAEA",padding:"3px 4px",flex:1,minHeight:0}}>
              <div style={{background:"#fff",padding:"6px 8px",height:"100%",boxShadow:"0 .5px 2px rgba(0,0,0,.05)",overflow:"hidden"}}>
                <div style={{fontSize:8,fontWeight:800,color:"#1A1A19",fontFamily:"Georgia,serif",lineHeight:1.1}}>Meridian Therapeutics</div>
                <div style={{fontSize:5,color:"#1A1A19",fontFamily:"Georgia,serif",fontWeight:600}}>Investment Research Memo</div>
                <div style={{fontSize:4,color:"#BBB",marginBottom:3,fontFamily:"Georgia,serif"}}>January 2025</div>
                <div style={{height:.5,background:"#1A1A19",marginBottom:4}}/>
                <div style={{fontSize:5,fontWeight:700,color:"#1A1A19",marginBottom:1.5,fontFamily:"Georgia,serif"}}>1. Investment Thesis</div>
                {[100,94,100,70,100,88,96,100,82].map((w,i)=>(<div key={i} style={{height:1.5,background:"#E8E6E0",borderRadius:.5,width:`${w}%`,marginBottom:1}}/>))}
                <div style={{fontSize:5,fontWeight:700,color:"#1A1A19",marginBottom:1.5,marginTop:2.5,fontFamily:"Georgia,serif"}}>2. Key Risks</div>
                {[100,88,96,60,100,90,84,100,76].map((w,i)=>(<div key={i} style={{height:1.5,background:"#E8E6E0",borderRadius:.5,width:`${w}%`,marginBottom:1}}/>))}
                <div style={{fontSize:5,fontWeight:700,color:"#1A1A19",marginBottom:1.5,marginTop:2.5,fontFamily:"Georgia,serif"}}>3. Scenario Analysis</div>
                {[100,95,88,72,96,100,85,92,78,100,90].map((w,i)=>(<div key={i} style={{height:1.5,background:"#E8E6E0",borderRadius:.5,width:`${w}%`,marginBottom:1}}/>))}
                <div style={{fontSize:5,fontWeight:700,color:"#1A1A19",marginBottom:1.5,marginTop:2.5,fontFamily:"Georgia,serif"}}>4. Pipeline Overview</div>
                {[100,92,100,86,94,100,78,88,100,96,90].map((w,i)=>(<div key={i} style={{height:1.5,background:"#E8E6E0",borderRadius:.5,width:`${w}%`,marginBottom:1}}/>))}
                <div style={{fontSize:5,fontWeight:700,color:"#1A1A19",marginBottom:1.5,marginTop:2.5,fontFamily:"Georgia,serif"}}>5. Competitive Landscape</div>
                {[100,90,96,82,100,88,94,76,100,92,86,100,90,78,96,100,84,92,100,88].map((w,i)=>(<div key={i} style={{height:1.5,background:"#E8E6E0",borderRadius:.5,width:`${w}%`,marginBottom:1}}/>))}
                <div style={{fontSize:5,fontWeight:700,color:"#1A1A19",marginBottom:1.5,marginTop:2.5,fontFamily:"Georgia,serif"}}>6. Valuation Summary</div>
                {[100,94,88,100,76,92,100,86,94,100,82,90,96,100,88,74,100,92,86,100,78,94,100,90,88].map((w,i)=>(<div key={i} style={{height:1.5,background:"#E8E6E0",borderRadius:.5,width:`${w}%`,marginBottom:1}}/>))}
              </div>
            </div>
            <div style={{height:9,background:"#2B579A",display:"flex",alignItems:"center",padding:"0 5px",justifyContent:"space-between",flexShrink:0}}>
              <span style={{fontSize:3.5,color:"rgba(255,255,255,.4)"}}>Page 1 of 12</span><span style={{fontSize:3.5,color:"rgba(255,255,255,.4)"}}>4,350 words</span>
            </div>
          </div>

          {/* ═══ LAYER 2: EXCEL ═══ */}
          <div onClick={()=>onOpen("excel")} onMouseEnter={()=>setHov("xlsx")} onMouseLeave={()=>setHov(null)} style={{position:"absolute",left:"14%",top:"14%",width:"38%",bottom:"30%",display:"flex",flexDirection:"column",background:"#fff",borderRadius:8,boxShadow:hov==="xlsx"?"0 4px 24px rgba(217,119,87,.12),0 0 0 1.5px rgba(217,119,87,.25)":"0 4px 24px rgba(0,0,0,.09)",overflow:"hidden",zIndex:hov==="xlsx"?20:2,animation:"fadeUp .3s ease .05s both",cursor:"pointer",transition:"box-shadow .2s,transform .2s",transform:hov==="xlsx"?"translateY(-2px)":"none"}}>
            <div style={{height:18,background:"linear-gradient(180deg,#2EA35A 0%,#1A7D3E 100%)",display:"flex",alignItems:"center",padding:"0 6px",flexShrink:0}}>
              <div style={{display:"flex",gap:3}}><div style={{width:5,height:5,borderRadius:"50%",background:"#FF5F57"}}/><div style={{width:5,height:5,borderRadius:"50%",background:"#FEBC2E"}}/><div style={{width:5,height:5,borderRadius:"50%",background:"#28C840"}}/></div>
              <span style={{fontSize:5,color:"rgba(255,255,255,.6)",fontWeight:500,flex:1,textAlign:"center"}}>pipeline-model.xlsx</span>
            </div>
            <div style={{height:9,background:"#E4EDE4",display:"flex",alignItems:"center",padding:"0 5px",gap:5,borderBottom:".5px solid #BDD0BD",flexShrink:0}}>
              <span style={{fontSize:4,fontWeight:700,color:"#217346"}}>Home</span><span style={{fontSize:4,color:"#999"}}>Insert</span><span style={{fontSize:4,color:"#999"}}>Formulas</span><span style={{fontSize:4,color:"#999"}}>Data</span>
            </div>
            <div style={{height:10,background:"#FAFAFA",display:"flex",alignItems:"center",borderBottom:".5px solid #DCDCDC",flexShrink:0}}>
              <div style={{minWidth:20,height:"100%",display:"flex",alignItems:"center",justifyContent:"center",borderRight:".5px solid #DDD",background:"#F5F5F5"}}><span style={{fontSize:4.5,fontWeight:600,color:"#555",fontFamily:"ui-monospace,monospace"}}>D2</span></div>
              <div style={{width:10,height:"100%",display:"flex",alignItems:"center",justifyContent:"center",borderRight:".5px solid #DDD"}}><span style={{fontSize:5,color:"#BBB",fontStyle:"italic"}}>fx</span></div>
              <span style={{fontSize:4,color:"#444",fontFamily:"ui-monospace,monospace",padding:"0 3px"}}>=B2*C2*(1+$B$3)^(-E2)</span>
            </div>
            {(()=>{const G="10px 2.2fr 1.2fr 1fr 1.2fr .8fr 1.2fr 1fr 1fr";return(
            <div style={{fontSize:4.5,fontFamily:"ui-monospace,monospace",lineHeight:1,flex:1,minHeight:0}}>
              <div style={{display:"grid",gridTemplateColumns:G,background:"#F2F5EF",borderBottom:".5px solid #D0D0D0"}}>
                <div style={{padding:"1.5px 1px",borderRight:".5px solid #DDD"}}></div>
                {["A","B","C","D","E","F","G","H"].map(c=>(<div key={c} style={{padding:"1.5px",textAlign:"center",color:"#666",fontWeight:600,borderRight:c!=="H"?".5px solid #DDD":"none"}}>{c}</div>))}
              </div>
              <div style={{display:"grid",gridTemplateColumns:G,borderBottom:"1px solid #B8CCB8",background:"#E8F0E3"}}>
                <div style={{padding:"1.5px 1px",textAlign:"center",color:"#AAA",borderRight:".5px solid #DDD",fontSize:3.5}}>1</div>
                {["Asset","Peak","PoS","rNPV","Yrs","$/Shr","Mgn%","%NAV"].map((h,i)=>(<div key={h} style={{padding:"1.5px 2px",fontWeight:700,color:"#333",textAlign:i>0?"right":"left",borderRight:i<7?".5px solid #DDD":"none",fontSize:4}}>{h}</div>))}
              </div>
              {[{n:"MRD-4420",p:"2,800",s:"42%",r:"680",y:"3",sh:"$18.38",m:"68%",pn:"51%",active:true},{n:"MRD-5515",p:"1,100",s:"28%",r:"185",y:"5",sh:"$5.00",m:"72%",pn:"14%"},{n:"MRD-2201",p:"900",s:"12%",r:"55",y:"7",sh:"$1.49",m:"61%",pn:"4%"},{n:"Net cash",p:"\u2014",s:"\u2014",r:"412",y:"",sh:"$11.14",m:"\u2014",pn:"31%",dim:true}].map((row,ri)=>(<div key={ri} style={{display:"grid",gridTemplateColumns:G,borderBottom:".5px solid #F0F0F0",background:ri%2?"#FCFCFB":"transparent"}}>
                <div style={{padding:"1.5px 1px",textAlign:"center",color:"#AAA",borderRight:".5px solid #E8E8E8",fontSize:3.5}}>{ri+2}</div>
                <div style={{padding:"1.5px 2px",color:row.dim?"#999":"#333",fontStyle:row.dim?"italic":"normal",borderRight:".5px solid #E8E8E8"}}>{row.n}</div>
                <div style={{padding:"1.5px 2px",color:row.dim?"#999":"#333",textAlign:"right",borderRight:".5px solid #E8E8E8"}}>{row.p}</div>
                <div style={{padding:"1.5px 2px",color:row.dim?"#999":"#333",textAlign:"right",borderRight:".5px solid #E8E8E8"}}>{row.s}</div>
                <div style={{padding:"1.5px 2px",color:row.dim?"#999":"#333",textAlign:"right",fontWeight:row.active?700:400,border:row.active?"1.5px solid #217346":"none",borderRight:row.active?undefined:".5px solid #E8E8E8",background:row.active?"#fff":undefined}}>{row.r}</div>
                <div style={{padding:"1.5px 2px",color:"#333",textAlign:"right",borderRight:".5px solid #E8E8E8"}}>{row.y}</div>
                <div style={{padding:"1.5px 2px",color:row.dim?"#999":"#333",textAlign:"right",borderRight:".5px solid #E8E8E8"}}>{row.sh}</div>
                <div style={{padding:"1.5px 2px",color:row.dim?"#999":"#666",textAlign:"right",borderRight:".5px solid #E8E8E8"}}>{row.m}</div>
                <div style={{padding:"1.5px 2px",color:row.dim?"#999":"#666",textAlign:"right"}}>{row.pn}</div>
              </div>))}
              <div style={{display:"grid",gridTemplateColumns:G,borderTop:"2px solid #217346",background:"#E8F0E3"}}>
                <div style={{padding:"2px 1px",textAlign:"center",color:"#AAA",borderRight:".5px solid #DDD",fontSize:3.5}}>6</div>
                <div style={{padding:"2px 2px",fontWeight:800,color:"#1A1A19",borderRight:".5px solid #DDD"}}>NAV/Shr</div><div style={{padding:"2px 2px",borderRight:".5px solid #DDD"}}></div><div style={{padding:"2px 2px",borderRight:".5px solid #DDD"}}></div>
                <div style={{padding:"2px 2px",fontWeight:800,color:"#1A1A19",textAlign:"right",borderRight:".5px solid #DDD"}}>1,332</div><div style={{padding:"2px 2px",borderRight:".5px solid #DDD"}}></div>
                <div style={{padding:"2px 2px",fontWeight:800,color:"#1A1A19",textAlign:"right",borderRight:".5px solid #DDD"}}>$36.01</div><div style={{padding:"2px 2px",borderRight:".5px solid #DDD"}}></div>
                <div style={{padding:"2px 2px",fontWeight:800,color:"#1A1A19",textAlign:"right"}}>100%</div>
              </div>
              {[7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30].map(r=>(<div key={r} style={{display:"grid",gridTemplateColumns:G,borderBottom:".5px solid #F0F0F0",background:r%2?"#FCFCFB":"transparent"}}>
                <div style={{padding:"1.5px 1px",textAlign:"center",color:"#AAA",borderRight:".5px solid #E8E8E8",fontSize:3.5}}>{r}</div>
                {r===8?<><div style={{padding:"1.5px 2px",fontWeight:700,color:"#333",borderRight:".5px solid #E8E8E8",fontSize:4}}>Sensitivity</div><div style={{padding:"1.5px 2px",fontWeight:600,color:"#333",textAlign:"right",borderRight:".5px solid #E8E8E8",fontSize:4}}>WACC</div><div style={{padding:"1.5px 2px",borderRight:".5px solid #E8E8E8"}}></div><div style={{padding:"1.5px 2px",color:"#666",textAlign:"right",borderRight:".5px solid #E8E8E8"}}>10%</div><div style={{padding:"1.5px 2px",color:"#666",textAlign:"right",borderRight:".5px solid #E8E8E8"}}>11%</div><div style={{padding:"1.5px 2px",color:"#666",textAlign:"right",borderRight:".5px solid #E8E8E8"}}>12%</div><div style={{padding:"1.5px 2px",color:"#666",textAlign:"right",borderRight:".5px solid #E8E8E8"}}>13%</div><div style={{padding:"1.5px 2px",color:"#666",textAlign:"right"}}>14%</div></>
                :r===9?<><div style={{padding:"1.5px 2px",color:"#666",borderRight:".5px solid #E8E8E8",fontSize:4}}>PoS+10%</div><div style={{padding:"1.5px 2px",borderRight:".5px solid #E8E8E8"}}></div><div style={{padding:"1.5px 2px",borderRight:".5px solid #E8E8E8"}}></div><div style={{padding:"1.5px 2px",color:"#333",textAlign:"right",borderRight:".5px solid #E8E8E8"}}>$42.8</div><div style={{padding:"1.5px 2px",color:"#333",textAlign:"right",borderRight:".5px solid #E8E8E8"}}>$39.2</div><div style={{padding:"1.5px 2px",color:"#333",textAlign:"right",fontWeight:700,borderRight:".5px solid #E8E8E8"}}>$36.0</div><div style={{padding:"1.5px 2px",color:"#333",textAlign:"right",borderRight:".5px solid #E8E8E8"}}>$33.1</div><div style={{padding:"1.5px 2px",color:"#333",textAlign:"right"}}>$31.2</div></>
                :r===10?<><div style={{padding:"1.5px 2px",color:"#666",borderRight:".5px solid #E8E8E8",fontSize:4}}>Base case</div><div style={{padding:"1.5px 2px",borderRight:".5px solid #E8E8E8"}}></div><div style={{padding:"1.5px 2px",borderRight:".5px solid #E8E8E8"}}></div><div style={{padding:"1.5px 2px",color:"#333",textAlign:"right",borderRight:".5px solid #E8E8E8"}}>$40.1</div><div style={{padding:"1.5px 2px",color:"#333",textAlign:"right",borderRight:".5px solid #E8E8E8"}}>$36.6</div><div style={{padding:"1.5px 2px",color:"#333",textAlign:"right",borderRight:".5px solid #E8E8E8"}}>$33.5</div><div style={{padding:"1.5px 2px",color:"#333",textAlign:"right",borderRight:".5px solid #E8E8E8"}}>$30.9</div><div style={{padding:"1.5px 2px",color:"#333",textAlign:"right"}}>$28.8</div></>
                :r===11?<><div style={{padding:"1.5px 2px",color:"#666",borderRight:".5px solid #E8E8E8",fontSize:4}}>PoS-10%</div><div style={{padding:"1.5px 2px",borderRight:".5px solid #E8E8E8"}}></div><div style={{padding:"1.5px 2px",borderRight:".5px solid #E8E8E8"}}></div><div style={{padding:"1.5px 2px",color:"#333",textAlign:"right",borderRight:".5px solid #E8E8E8"}}>$37.4</div><div style={{padding:"1.5px 2px",color:"#333",textAlign:"right",borderRight:".5px solid #E8E8E8"}}>$34.0</div><div style={{padding:"1.5px 2px",color:"#333",textAlign:"right",borderRight:".5px solid #E8E8E8"}}>$31.0</div><div style={{padding:"1.5px 2px",color:"#333",textAlign:"right",borderRight:".5px solid #E8E8E8"}}>$28.6</div><div style={{padding:"1.5px 2px",color:"#333",textAlign:"right"}}>$26.4</div></>
                :<>{Array(8).fill(0).map((_,i)=>(<div key={i} style={{padding:"1.5px 2px",borderRight:i<7?".5px solid #E8E8E8":"none"}}></div>))}</>}
              </div>))}
            </div>);})()}
            <div style={{height:11,background:"#F3F4F2",display:"flex",alignItems:"center",padding:"0 3px",borderTop:".5px solid #DDD",flexShrink:0}}>
              <div style={{padding:"1px 4px",background:"#fff",fontSize:4,color:"#217346",fontWeight:700,border:".5px solid #DDD",borderBottom:".5px solid #fff",borderRadius:"2px 2px 0 0"}}>rNPV</div>
              <div style={{padding:"1px 4px",fontSize:4,color:"#BBB"}}>Assumptions</div>
              <div style={{padding:"1px 4px",fontSize:4,color:"#BBB"}}>Sensitivity</div>
            </div>
          </div>

          {/* ═══ LAYER 3 (HERO): DASHBOARD — mirrors DashboardView ═══ */}
          <div onClick={()=>onOpen("dashboard")} onMouseEnter={()=>setHov("dash")} onMouseLeave={()=>setHov(null)}
            style={{
              position:"absolute",right:"1%",top:"3%",width:"42%",bottom:"16%",
              background:"#fff",borderRadius:8,cursor:"pointer",
              boxShadow:hov==="dash"?"0 16px 56px rgba(217,119,87,.18),0 0 0 1.5px rgba(217,119,87,.25)":"0 8px 32px rgba(0,0,0,.1), 0 2px 8px rgba(0,0,0,.05)",
              overflow:"hidden",zIndex:10,animation:"fadeUp .35s ease .08s both",
              transition:"box-shadow .2s,transform .2s",transform:hov==="dash"?"translateY(-2px)":"none",
            }}>
            <div style={{padding:"5px 8px 3px"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:1}}>
                <div><div style={{fontSize:8,fontWeight:800,color:"#1A1A19",letterSpacing:"-.01em"}}>Meridian Therapeutics</div><div style={{fontSize:3.5,color:"#A3A29C"}}>Risk-adjusted pipeline valuation · Interactive scenario analysis</div></div>
                <div style={{textAlign:"right"}}><div style={{fontSize:2.5,fontWeight:600,color:"#A3A29C",textTransform:"uppercase",letterSpacing:".08em"}}>Current</div><div style={{fontSize:9,fontWeight:800,color:"#1A1A19",lineHeight:1}}>$47</div></div>
              </div>
              <div style={{display:"flex",gap:4,marginBottom:1}}>
                <span style={{fontSize:4,fontWeight:700,color:"#1A1A19",paddingBottom:.5,borderBottom:"1.5px solid #D97757"}}>Clean data</span>
                <span style={{fontSize:4,color:"#C4C3BD"}}>Ambiguous data</span>
                <span style={{fontSize:4,color:"#C4C3BD"}}>Failed superiority</span>
              </div>
              <div style={{height:.4,background:"#EDEBE3",marginBottom:2}}/>
              <div style={{display:"flex",gap:3,marginBottom:3}}>
                {[{l:"Fair value",v:"$52–58",n:"vs. current $47",wide:true},{l:"Implied return",v:"+17.0%",n:"to midpoint $55"},{l:"Capital raise",v:"None",n:"Funded thru approval"},{l:"Cash runway",v:"14 mo",n:"Post sNDA filing"}].map(s=>(
                  <div key={s.l} style={{flex:s.wide?1.3:1,background:"#FAF9F5",borderRadius:2,padding:"2px 3px"}}>
                    <div style={{fontSize:2.5,fontWeight:600,color:"#A3A29C",textTransform:"uppercase",letterSpacing:".06em"}}>{s.l}</div>
                    <div style={{fontSize:s.wide?9:6.5,fontWeight:800,color:"#1A1A19",lineHeight:1,letterSpacing:"-.01em"}}>{s.v}</div>
                    <div style={{fontSize:2.5,color:"#C4C3BD"}}>{s.n}</div>
                  </div>
                ))}
              </div>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:1.5}}>
                <div style={{fontSize:5,fontWeight:700,color:"#1A1A19"}}>Pipeline valuation</div>
                <span style={{fontSize:2.5,color:"#A3A29C",textTransform:"uppercase",letterSpacing:".06em"}}>Risk-adjusted NPV</span>
              </div>
              {[{n:"MRD-4420",w:74,v:"$680M",c:"#2A2A28"},{n:"MRD-5515",w:20,v:"$185M",c:"#86857E"},{n:"MRD-2201",w:6,v:"$55M",c:"#C4C3BD"}].map(b=>(
                <div key={b.n} style={{display:"flex",alignItems:"center",gap:2,marginBottom:1.5}}>
                  <span style={{fontSize:4,fontWeight:700,color:"#1A1A19",width:28}}>{b.n}</span>
                  <div style={{flex:1,height:10,background:"#F5F4ED",borderRadius:"0 3px 3px 0",overflow:"hidden"}}><div style={{width:`${b.w}%`,height:"100%",background:b.c,borderRadius:"0 3px 3px 0"}}/></div>
                  <span style={{fontSize:3.5,fontWeight:700,color:"#A3A29C",width:18,textAlign:"right"}}>{b.v}</span>
                </div>
              ))}
              <div style={{display:"flex",justifyContent:"space-between",paddingTop:1.5,borderTop:".5px solid #EDEBE3",marginBottom:3}}>
                <span style={{fontSize:3.5,fontWeight:600,color:"#6B6A65"}}>Total pipeline rNPV</span>
                <span style={{fontSize:5,fontWeight:800,color:"#1A1A19"}}>$920M</span>
              </div>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:1.5}}>
                <div style={{fontSize:4.5,fontWeight:700,color:"#1A1A19"}}>Assumptions</div>
                <span style={{fontSize:3,color:"#D97757",fontWeight:600}}>Reset to base case</span>
              </div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0px 5px"}}>
                {[{g:"MRD-4420",items:[{n:"Peak sales",v:"$2.8B",pct:56},{n:"P(approval)",v:"42%",pct:52}]},{g:"MRD-5515",items:[{n:"Peak sales",v:"$1.1B",pct:33},{n:"P(approval)",v:"28%",pct:42}]},{g:"MRD-2201",items:[{n:"Peak sales",v:"$900M",pct:39},{n:"P(approval)",v:"12%",pct:24}]},{g:"Discount rate",items:[{n:"WACC",v:"12%",pct:43}]}].map(group=>(
                  <div key={group.g} style={{marginBottom:1}}>
                    <div style={{fontSize:3.5,fontWeight:700,color:"#1A1A19"}}>{group.g}<span style={{fontWeight:400,color:"#A3A29C",marginLeft:2,fontSize:3}}>{group.g.startsWith("MRD")?"Phase 3":""}</span></div>
                    {group.items.map(s=>(
                      <div key={s.n} style={{display:"flex",alignItems:"center",gap:1.5,marginBottom:.5}}>
                        <span style={{fontSize:2.5,color:"#A3A29C",width:20}}>{s.n}</span>
                        <div style={{flex:1,height:1.5,background:"#EDEBE3",borderRadius:2,position:"relative"}}><div style={{position:"absolute",left:`${s.pct}%`,top:-1.5,width:4.5,height:4.5,borderRadius:"50%",background:"#D97757",transform:"translateX(-50%)"}}></div></div>
                        <span style={{fontSize:2.5,fontWeight:600,color:"#6B6A65",width:12,textAlign:"right"}}>{s.v}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
              {/* Methodology — matches DashboardView */}
              <div style={{marginTop:3}}>
                <div style={{fontSize:4.5,fontWeight:700,color:"#1A1A19",marginBottom:1.5}}>Methodology</div>
                {[100,96,100,92,88,100,94,78,100,90,96,84,100,92,88,76,100,94].map((w,i)=>(<div key={i} style={{height:1.5,background:"#EDEBE3",borderRadius:.5,width:`${w}%`,marginBottom:.8}}/>))}
              </div>
              <div style={{marginTop:2}}>
                <div style={{fontSize:4,fontWeight:700,color:"#A3A29C",marginBottom:1}}>Disclaimer</div>
                {[100,90,72,100,88,94,80,100,86,92,76,100,90,84].map((w,i)=>(<div key={i} style={{height:1.2,background:"#F0EEE6",borderRadius:.5,width:`${w}%`,marginBottom:.8}}/>))}
              </div>
            </div>
            <div style={{position:"absolute",inset:0,background:"rgba(217,119,87,.03)",opacity:hov==="dash"?1:0,transition:"opacity .2s",pointerEvents:"none",borderRadius:5}}/>
          </div>

          {/* ═══ LAYER 4: TIMELINE — mirrors TimelineView ═══ */}
          <div onClick={()=>onOpen("timeline")} onMouseEnter={()=>setHov("time")} onMouseLeave={()=>setHov(null)}
            style={{
              position:"absolute",right:"3%",bottom:"3%",width:"48%",height:225,
              background:"#FAFAF8",borderRadius:8,cursor:"pointer",
              boxShadow:hov==="time"?"0 8px 32px rgba(217,119,87,.15),0 0 0 1.5px rgba(217,119,87,.25)":"0 6px 24px rgba(0,0,0,.08), 0 2px 8px rgba(0,0,0,.04)",
              overflow:"hidden",zIndex:12,animation:"fadeUp .35s ease .1s both",
              transition:"box-shadow .2s,transform .2s",transform:hov==="time"?"translateY(-2px)":"none",
            }}>
            <div style={{padding:"4px 7px 0"}}>
              <div style={{fontSize:6.5,fontWeight:800,color:"#1A1A19",letterSpacing:"-.01em"}}>Patent cliff & cash runway</div>
              <div style={{fontSize:3,color:"#A3A29C",marginBottom:1}}>MRD-4420 IP landscape mapped against financial timeline</div>
              <div style={{display:"flex",gap:4,marginBottom:1}}>
                <span style={{fontSize:3,fontWeight:700,color:"#1A1A19",paddingBottom:.5,borderBottom:"1px solid #D97757"}}>Clean data</span>
                <span style={{fontSize:3,color:"#C4C3BD"}}>Ambiguous data</span>
                <span style={{fontSize:3,color:"#C4C3BD"}}>Failed superiority</span>
              </div>
              <div style={{height:.3,background:"#EDEBE3",marginBottom:1}}/>
              <svg viewBox="0 0 280 92" width="100%" style={{display:"block"}}>
                {[2025,2028,2031,2034,2037,2040].map(yr=>{const x=8+((yr-2025)/15)*264;return(
                  <text key={yr} x={x} y="7" textAnchor="middle" fontSize="4" fontWeight={yr===2037?"700":"500"} fill="#C4C3BD" fontFamily="system-ui">{yr}</text>
                );})}
                {(()=>{const cx=8+((2036-2025)/15)*264;return(<><line x1={cx} y1="9" x2={cx} y2="92" stroke="#D97757" strokeWidth=".6" strokeDasharray="2 2.5" opacity=".35"/><text x={cx} y="15" textAnchor="middle" fontSize="3.5" fontWeight="700" fill="#D97757" fontFamily="system-ui" style={{letterSpacing:".05em"}}>PATENT CLIFF</text></>);})()}
                {[{n:"Composition of matter",end:2036,c:"#E4E2DA"},{n:"Method of use",end:2039,c:"#EDEBE3"},{n:"Formulation",end:2037,c:"#F0EEE6"}].map((p,i)=>{
                  const y=18+i*11;const x1=8;const x2=8+((Math.min(p.end,2040)-2025)/15)*264;
                  return(<g key={p.n}><rect x={x1} y={y} width={x2-x1} height={9} rx={1.5} fill={p.c}/><text x={x1+4} y={y+6.5} fontSize="3.5" fontWeight="600" fill="#6B6A65" fontFamily="system-ui">{p.n}</text><text x={x2-4} y={y+6.5} textAnchor="end" fontSize="3.5" fontWeight="700" fill="#A3A29C" fontFamily="system-ui">{p.end}</text><circle cx={x2} cy={y+4.5} r={2} fill="#A3A29C"/></g>);
                })}
                {[{yr:2025.5,l:"Ph3 data"},{yr:2026.3,l:"sNDA"},{yr:2027.5,l:"FDA appr."},{yr:2028.2,l:"Launch"}].map((m,i)=>{
                  const cx=8+((m.yr-2025)/15)*264;
                  return(<g key={i}><circle cx={cx} cy={52} r={2.5} fill="#1A1A19" opacity=".45"/><text x={cx} y={48} textAnchor="middle" fontSize="3.5" fontWeight="500" fill="#86857E" fontFamily="system-ui">{m.l}</text></g>);
                })}
                <text x="12" y="62" fontSize="3.5" fontWeight="600" fill="#A3A29C" fontFamily="system-ui" style={{letterSpacing:".05em"}}>PROJECTED REVENUE</text>
                {(()=>{
                  const pts=[[2027.5,92],[2028.5,84],[2029.5,73],[2030.5,61],[2031.5,50],[2032.5,41],[2033.5,34],[2034.5,29],[2035.5,27],[2036,28],[2036.5,34],[2037,44],[2037.5,55],[2038,67],[2039,80],[2040,92]];
                  const sm=pts.map(p=>[8+((p[0]-2025)/15)*264,p[1]]);
                  let sd=`M${sm[0][0]},${sm[0][1]}`;
                  for(let i=1;i<sm.length;i++){const cx=(sm[i-1][0]+sm[i][0])/2;sd+=` C${cx},${sm[i-1][1]} ${cx},${sm[i][1]} ${sm[i][0]},${sm[i][1]}`;}
                  const area=`${sd} L${sm[sm.length-1][0]},92 L${sm[0][0]},92 Z`;
                  return(<><path d={area} fill="#1A1A19" opacity=".04"/><path d={sd} fill="none" stroke="#1A1A19" strokeWidth="1" opacity=".35"/></>);
                })()}
              </svg>
              <div style={{display:"flex",gap:5,padding:"1px 0"}}>
                {[{l:"Patent coverage",el:<div style={{width:8,height:5,background:"#E4E2DA",borderRadius:1}}/>},{l:"Patent cliff",el:<div style={{width:8,borderTop:"1px dashed #D97757",opacity:.5}}/>},{l:"Revenue",el:<div style={{width:8,borderTop:"1px solid #1A1A19",opacity:.35}}/>},{l:"Milestone",el:<div style={{width:4,height:4,borderRadius:"50%",background:"#1A1A19",opacity:.5}}/>}].map(({l,el})=>(
                  <div key={l} style={{display:"flex",alignItems:"center",gap:2,fontSize:3,color:"#A3A29C"}}>{el}{l}</div>
                ))}
              </div>
            </div>
            <div style={{position:"absolute",inset:0,background:"rgba(217,119,87,.03)",opacity:hov==="time"?1:0,transition:"opacity .2s",pointerEvents:"none",borderRadius:5}}/>
          </div>

        </div>
      </div>
      <div style={{textAlign:"center",marginTop:14}}>
        <p style={{fontSize:12,color:"#A3A29C",margin:0,fontFamily:F}}>Click any window to explore</p>
        <p style={{fontSize:10,color:"#C4C3BD",margin:"6px 0 0",fontFamily:F,fontStyle:"italic"}}>Simulated outputs representative of what Claude can generate</p>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   MAIN APP
   ═══════════════════════════════════════════════════════════ */
const STYLE = `
  @keyframes fadeUp { from { opacity:0; transform:translateY(5px); } to { opacity:1; transform:translateY(0); } }
  @keyframes fadeIn { from { opacity:0; } to { opacity:1; } }
`;

export default function App(){
  const [view,setView]=useState("overview");
  return(
    <div style={{background:"#F5F4ED",minHeight:"100vh",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"20px 10px"}}>
      <div style={{maxWidth:720,width:"100%"}}>
      <style>{STYLE}</style>
      {view==="overview"&&<Overview onOpen={v=>setView(v)}/>}
      {view==="memo"&&<MemoView onBack={()=>setView("overview")}/>}
      {view==="excel"&&<ExcelView onBack={()=>setView("overview")}/>}
      {view==="dashboard"&&<DashboardView onBack={()=>setView("overview")}/>}
      {view==="timeline"&&<TimelineView onBack={()=>setView("overview")}/>}
      </div>
    </div>
  );
}