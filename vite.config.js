import {defineConfig} from 'vite';
import {spawn} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {randomUUID} from 'node:crypto';

const etl = resolve(process.env.MFAPIS_ETL_DIR || '../MFAPIs-Credit-Card-ETL');
const python = process.env.MFAPIS_PYTHON || (existsSync(join(etl,'.venv/bin/python')) ? join(etl,'.venv/bin/python') : 'python3');
const data = resolve('.console');
const ready = existsSync(join(etl,'main.py'));
let run = {status:'Idle'};
let active = false;
function start(mode) {
  const output = join(data,mode,randomUUID());
  mkdirSync(output,{recursive:true});
  const args = ['main.py','--output',output];
  if (mode === 'sample') args.push('--sample','--sqlite',join(data,'sample.sqlite'));
  const child = spawn(python,args,{cwd:etl,stdio:['ignore','ignore','pipe']});
  active = true;
  run = {status:'Running', mode};
  let error = '';
  child.stderr.on('data',chunk => { error = (error + chunk).slice(-1600); });
  child.on('error',e => { error = e.message; });
  child.on('close',code => {
    try {
      const quality = JSON.parse(readFileSync(join(output,'quality.json'),'utf8'));
      const report = JSON.parse(readFileSync(join(output,quality.run_id+'.json'),'utf8'));
      const cards = JSON.parse(readFileSync(join(output,'cards.json'),'utf8'));
      run = {mode,status:code === 0 ? 'Completed' : 'Completed with errors',report,cards};
    } catch {
      run = {mode,status:'Failed',error:error || 'No complete export was produced. Check the Python environment and database settings.'};
    } finally { active = false; }
  });
}
export default defineConfig({
  plugins:[{name:'local-etl',configureServer(server){
    server.middlewares.use('/api', (req,res) => {
      const send = (code,value) => {
        res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});
        res.end(JSON.stringify(value));
      };
      if(req.method === 'GET' && req.url === '/state') return send(200,{ready,live:ready && Boolean(process.env.DATABASE_URL),run});
      const match = /^\/runs\/(sample|live)$/.exec(req.url);
      if(req.method !== 'POST' || !match) return send(404,{error:'Unknown operation'});
      if(req.headers.origin !== 'http://'+req.headers.host || req.headers['x-mfapis-console'] !== '1') return send(403,{error:'Open this console on localhost.'});
      if(active) return send(409,{error:'A run is already in progress.'});
      if(!ready || (match[1]==='live' && !process.env.DATABASE_URL)) return send(503,{error:'Configure the ETL environment first.'});
      try { start(match[1]); return send(202,{accepted:true}); }
      catch(e) { return send(500,{error:e.message}); }
    });
  }}]
});
