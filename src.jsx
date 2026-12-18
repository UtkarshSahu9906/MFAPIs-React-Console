import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';

const money = value => value == null ? 'Unknown' : '₹'+Number(value).toLocaleString('en-IN');
function App(){
  const [snapshot,setSnapshot]=useState([]), [service,setService]=useState(null), [error,setError]=useState('');
  const [query,setQuery]=useState(''),[issuer,setIssuer]=useState(''),[busy,setBusy]=useState(false);
  const run=service?.run;
  const cards=run?.cards ?? snapshot;
  const issuers=[...new Set(cards.map(c=>c.issuer))].sort();
  const rows=cards.filter(c=>(!issuer||issuer===c.issuer)&&(c.card_name+' '+c.issuer).toLowerCase().includes(query.trim().toLowerCase()));
  useEffect(()=>{fetch('./sample.json').then(r=>r.json()).then(setSnapshot).catch(()=>setError('Could not load the sample catalog.'));},[]);
  useEffect(()=>{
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
    <div className="actions"><button disabled={running||!service?.ready} onClick={()=>start('sample')}>Run sample</button><button disabled={running||!service?.live} onClick={()=>start('live')}>Run live refresh</button></div></section>
    <section className="status" aria-live="polite"><b>Pipeline</b> {run?.status || 'Snapshot viewer'} {run?.mode && '· '+run.mode}
    {!service?.ready && <p>To run the pipeline, connect a local ETL checkout using the setup in README.md.</p>}
    {service?.ready && !service.live && <p>Live refresh requires a configured DATABASE_URL.</p>}
    {(error||run?.error)&&<p role="alert">{error||run.error}</p>}
    {run?.report&&<details><summary>Run results · {Object.entries(run.report.counts).map(([k,v])=>v+' '+k).join(' / ')}</summary><pre>{JSON.stringify(run.report.events,null,2)}</pre></details>}</section>
    <div className="filters"><input aria-label="Search cards" placeholder="Search card or issuer" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Filter by issuer" value={issuer} onChange={e=>setIssuer(e.target.value)}><option value="">All issuers</option>{issuers.map(i=><option key={i}>{i}</option>)}</select></div>
    <p>{rows.length} matching cards</p><div className="cards">{rows.map(c=><article key={c.card_id}><small>{c.issuer}</small><h2>{c.card_name}</h2><dl><div><dt>Joining fee</dt><dd>{money(c.joining_fee)}</dd></div><div><dt>Annual fee</dt><dd>{money(c.annual_fee)}</dd></div></dl><details><summary>Evidence and details</summary><p><a href={c.source_url} target="_blank" rel="noreferrer">Issuer source ↗</a></p><pre>{JSON.stringify(c,null,2)}</pre></details></article>)}</div>{!rows.length&&<p>No cards match the current filters.</p>}
    </main></>;
}
createRoot(document.getElementById('root')).render(<App/>);
