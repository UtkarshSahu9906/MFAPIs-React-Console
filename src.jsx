import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';

const money = value => value == null ? 'Unknown' : '₹'+Number(value).toLocaleString('en-IN');
const label = key => key.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase());
const filled = value => value != null && value !== '' && (typeof value !== 'object' || Object.keys(value).length > 0);
const groups = [
  ['Fees',['joining_fee','annual_fee','fee_schedule']],
  ['Eligibility',['employment_type','minimum_age','maximum_age','minimum_monthly_salary','minimum_annual_income','eligibility_rules','eligibility_notes']],
  ['Rewards and benefits',['rewards','reward_notes','benefits','merchant_offers']],
  ['Sources and evidence',['source_url','field_sources','evidence','terms','terms_links','application_links']]
];
function Value({value,field}){
  if(!filled(value)) return <span className="muted">Unknown</span>;
  if(Array.isArray(value)) return <ul>{value.map((v,i)=><li key={i}><Value value={v}/></li>)}</ul>;
  if(typeof value==='object') return <dl className="facts">{Object.entries(value).map(([k,v])=><React.Fragment key={k}><dt>{label(k)}</dt><dd><Value value={v} field={k}/></dd></React.Fragment>)}</dl>;
  if(typeof value==='string' && /^https?:\/\//i.test(value))return <a href={value} target="_blank" rel="noreferrer">{new URL(value).hostname} ↗</a>;
  if(typeof value==='number' && ['joining_fee','annual_fee','minimum_annual_income','minimum_monthly_salary'].includes(field))return money(value);
  return String(value);
}
function CardDetail({card}){
  const known = new Set(['card_name','issuer',...groups.flatMap(([,keys])=>keys)]);
  return <div className="detail">{[...groups,['Record details',Object.keys(card).filter(k=>!known.has(k))]].map(([heading,keys])=>{
    const fields=keys.filter(k=>filled(card[k]));
    return <section key={heading}><h3>{heading}</h3>{fields.length ? <Value value={Object.fromEntries(fields.map(k=>[k,card[k]]))}/> : <p className="muted">No details recorded.</p>}</section>;
  })}</div>;
}
function App({offlineRun}){
  const [snapshot,setSnapshot]=useState([]), [service,setService]=useState(null), [error,setError]=useState('');
  const [query,setQuery]=useState(''),[issuer,setIssuer]=useState(''),[busy,setBusy]=useState(false);
  const [expanded,setExpanded]=useState(null);
  const run=offlineRun ?? service?.run;
  const cards=run?.cards ?? snapshot;
  const issuers=[...new Set(cards.map(c=>c.issuer))].sort();
  const rows=cards.filter(c=>(!issuer||issuer===c.issuer)&&(c.card_name+' '+c.issuer).toLowerCase().includes(query.trim().toLowerCase()));
  useEffect(()=>{if(offlineRun)return;fetch('./sample.json').then(r=>r.json()).then(setSnapshot).catch(()=>setError('Could not load the sample catalog.'));},[]);
  useEffect(()=>{
    if(offlineRun)return;
    let alive=true,timer;
    async function poll(){
      try {const r=await fetch('/api/state'); const state=await r.json(); if(alive)setService(state);}
      catch {if(alive)setService(null);}
      if(alive) timer=setTimeout(poll,2500);
    }
    poll(); return ()=>{alive=false;clearTimeout(timer);};
  },[]);
  async function start(mode){
    if(mode==='live' && !window.confirm('Refresh live issuer data in the configured PostgreSQL database?'))return;
    setBusy(true);setError('');
    try{
      const r=await fetch('/api/runs/'+mode,{method:'POST',headers:{'X-MFAPIs-Console':'1'}});
      if(!r.ok)throw Error((await r.json()).error);
      setService(await (await fetch('/api/state')).json());setIssuer('');
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  const running=busy || run?.status==='Running';
  return <><header><b>MFAPIs</b><span>Operator console</span></header><main>
    <section className="hero"><div><small>CREDIT CARD ETL</small><h1>Card catalog</h1><p>{run?.cards ? (run.mode==='live'?'Live issuer export':'Sample replay export') : 'Historical sample export'} · {cards.length} cards across {issuers.length} issuers</p></div>
    {!offlineRun && <div className="actions"><button disabled={running||!service?.ready} onClick={()=>start('sample')}>Run sample</button><button disabled={running||!service?.live} onClick={()=>start('live')}>Run live refresh</button></div>}</section>
    <section className="status" aria-live="polite"><b>Pipeline</b> {run?.status || 'Snapshot viewer'} {run?.mode && '· '+run.mode}
    {!offlineRun && !service?.ready && <p>To run the pipeline, connect a local ETL checkout using the setup in README.md.</p>}
    {service?.ready && !service.live && <p>Live refresh requires a configured DATABASE_URL.</p>}
    {(error||run?.error)&&<p role="alert">{error||run.error}</p>}
    {run?.report&&<details><summary>Run results · {Object.entries(run.report.counts).map(([k,v])=>v+' '+k).join(' / ')}</summary><div className="events">{run.report.events.map((e,i)=><details key={i}><summary>{e.card_name || e.product || e.source_url || ("Observation "+(i+1))} · {e.result}</summary><Value value={e}/></details>)}</div></details>}</section>
    <div className="filters"><input aria-label="Search cards" placeholder="Search card or issuer" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Filter by issuer" value={issuer} onChange={e=>setIssuer(e.target.value)}><option value="">All issuers</option>{issuers.map(i=><option key={i}>{i}</option>)}</select></div>
    <p>{rows.length} matching cards</p><div className="tablewrap"><table><thead><tr><th>Card name</th><th>Issuer</th><th>Joining fee</th><th>Annual fee</th></tr></thead><tbody>
    {rows.map(c=><React.Fragment key={c.card_id}><tr><th scope="row"><button className="cardlink" aria-expanded={expanded===c.card_id} onClick={()=>setExpanded(expanded===c.card_id?null:c.card_id)}>{expanded===c.card_id?'▾':'▸'} {c.card_name}</button></th><td>{c.issuer}</td><td>{money(c.joining_fee)}</td><td>{money(c.annual_fee)}</td></tr>
    {expanded===c.card_id && <tr><td colSpan="4"><CardDetail card={c}/></td></tr>}</React.Fragment>)}</tbody></table></div>{!rows.length&&<p>No cards match the current filters.</p>}
    </main></>;
}
createRoot(document.getElementById('root')).render(<App offlineRun={window.MFAPIS_OFFLINE_RUN}/>);
