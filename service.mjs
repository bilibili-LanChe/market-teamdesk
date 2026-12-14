import {pollReports,reportDir} from './operation.mjs'
import { Team } from './team.mjs'
import { checkLogin } from './codex.mjs'
import { createInterface } from 'node:readline'
import path from 'node:path'
import os from 'node:os'
const root=path.join(os.homedir(),'Library','Application Support','电商工作群')
const emit=o=>process.stdout.write(JSON.stringify(o)+'\n')
const error=s=>emit({type:'error',message:s})
let login='正在检测 Codex'
const team=new Team(root,state=>emit({type:'state',state:{...state,login}}))
const poll=setInterval(()=>pollReports(team),45000)
const refresh=()=>{login=checkLogin();team.update(team.snapshot())}
const input=createInterface({input:process.stdin})
input.on('line',line=>{
  try{
    const m=JSON.parse(line)
    if(m.type==='init'||m.type==='check')return refresh()
    if(m.type==='intake')return emit({type:'reveal',path:reportDir(team,team.room(m.room))})
    if(m.type==='folder'){
      const round=team.room(m.room).rounds.find(r=>r.id===m.id)
      if(m.id&&(!round||!round.folder))throw Error('本轮还没有交付文件。')
      return emit({type:'reveal',path:round?team.folder(round):team.exports})
    }
    team.act(m)
    if(m.type==='watch')pollReports(team)
    if(['operate','inspect'].includes(m.type))emit({type:'started',room:m.room})
    if(m.type==='send')emit({type:'accepted',room:m.room})
  }catch(e){error(e.message)}
})
function quit(){
  clearInterval(poll);team.pending=[]
  for(const ctrl of team.jobs.values())ctrl.abort()
  input.close()
  setTimeout(()=>process.exit(),2300).unref()
}
input.on('close',quit)
process.on('SIGTERM',quit)
