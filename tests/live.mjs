import {Team} from '../team.mjs'
import {mkdtempSync} from 'node:fs'
import os from 'node:os'
import path from 'node:path'
const root=mkdtempSync(path.join(os.tmpdir(),'market-check-'))
console.log(root)
const team=new Team(root,({current,busy})=>{
  const r=current.rounds.at(-1)
  console.log(new Date().toLocaleTimeString(),r.state, r.tasks.map(t=>t.role+' '+t.state+' ['+t.after+']').join(' / '))
  if(!busy&&r.state!=='queued'){console.log(JSON.stringify(r,null,2));if(r.state!=='done')process.exitCode=1}
})
team.act({type:'send',text:process.argv[2]||'测试任务：给一款书店用的帆布袋写一句标语，再根据这句标语做主图方案。请先由品牌策略师定标语，再交给营销设计师，只有这两人，各限60字。汇总也在60字内。'})
