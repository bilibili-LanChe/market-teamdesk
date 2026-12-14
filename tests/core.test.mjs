import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Team,normalize,roles} from '../team.mjs'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
const temp=()=>fs.mkdtempSync(path.join(os.tmpdir(),'market-unit-'))
const untilIdle=async team=>{for(let i=0;i<200&&team.jobs.size;i++)await wait(5);assert.equal(team.jobs.size,0)}
const job=(role,after=[],expertise='')=>({role,after,expertise,mission:'完成'+role+'任务'})
const plan={brief:'验证',tasks:[job('品牌设计师'),job('商品文案'),job('纸张工艺师',['品牌设计师','商品文案'],'纸张打样规范')]}
test('first launch creates one empty room and keeps automatic analysis off',t=>{
 const root=temp()
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const team=new Team(root,()=>{},()=>assert.fail('first launch must not dispatch work'))
 const state=team.snapshot()
 assert.equal(state.rooms.length,1)
 assert.equal(state.current.profile,'')
 assert.deepEqual(state.current.rounds,[])
 assert.ok(!state.current.watch)
 assert.equal(state.roster.length,16)
 assert.equal(state.busy,false)
})
test('reject circular or invented dependencies and constrain mentions',()=>{
 const bad={brief:'x',tasks:[job('商品文案',['选品经理']),job('商品文案'),job('选品经理',['商品文案']),job('未知'),job('../file',[],'test')]}
 assert.deepEqual(normalize(bad,roles,[],false).tasks.map(t=>[t.role,t.after]),[['商品文案',[]],['选品经理',['商品文案']]])
 assert.deepEqual(normalize(bad,roles,['店铺运营'],false).tasks.map(t=>t.role),['店铺运营'])
})
test('independent parallel work, blocked dependent, retry only missing, export & persist',async()=>{
 let fail=true,parallel=0,high=0,seen=[]
 const team=new Team(temp(),()=>{},async({prompt,plan:isPlan})=>{
   if(isPlan)return {text:JSON.stringify(plan)}
   const role=prompt.match(/\n身份：([^\n]+)/)[1]
   seen.push(role); high=Math.max(high,++parallel);await wait(14);parallel--
   if(role==='商品文案'&&fail)throw Error('network')
   if(role==='纸张工艺师'){assert.match(prompt,/品牌设计师已完成/);assert.match(prompt,/商品文案已完成/)}
   return {text:role+'已完成'}
 })
 team.act({type:'send',text:'测试'})
 await untilIdle(team)
 const r=team.room().rounds[0]
 assert.equal(r.state,'partial');assert.equal(r.tasks[2].state,'blocked');assert.equal(high,2)
 fail=false;team.act({type:'retry',id:r.id});await untilIdle(team)
 assert.equal(r.state,'done');assert.equal(seen.filter(x=>x==='品牌设计师').length,1)
 assert.ok(fs.readFileSync(path.join(team.folder(r),'交付记录.md'),'utf8').includes('纸张工艺师已完成'))
 assert.equal(new Team(team.root,()=>{}).room().rounds[0].final,'总调度已完成')
})
test('queue, stop, direct @, images, room isolation, edited prompt',async()=>{
 let calls=[]
 const team=new Team(temp(),()=>{},async({prompt,signal,plan:isPlan})=>{
   calls.push(prompt);await wait(15);signal.throwIfAborted()
   return {text:isPlan?JSON.stringify(plan):'收到'}
 })
 team.act({type:'profile',text:'样品牌号'})
 team.act({type:'role',name:'选品经理',prompt:'自定义提示词'})
 team.act({type:'send',text:'@选品经理 样品'})
 const r=team.room().rounds[0]
 team.act({type:'new'});team.act({type:'send',text:'@商品文案 撰写标题'})
 team.act({type:'stop',room:team.data.rooms[1].id,id:r.id})
 await untilIdle(team)
 assert.equal(r.state,'stopped');assert.ok(calls[0].includes('自定义提示词'))
 assert.ok(!calls[1].includes('样品牌号'))
 assert.equal(team.room().rounds[0].state,'done')
 assert.equal(normalize(plan,roles,[],true).tasks.filter(t=>t.picture).length,1)
})
test('temporary role stays in its room, accepts @, and can join the permanent team',async()=>{
 let last=''
 const team=new Team(temp(),()=>{},async({prompt,plan:isPlan})=>{
   if(isPlan)return {text:JSON.stringify({brief:'测验',tasks:[job('纺织工艺师',[],'先检查纤维成分')]})}
   last=prompt;return {text:'收到'}
 })
 team.act({type:'send',text:'打样'})
 await untilIdle(team)
 const room=team.room()
 assert.equal(team.members(room).at(-1).name,'纺织工艺师')
 team.act({type:'send',text:'@纺织工艺师 继续'})
 await untilIdle(team)
 assert.match(last,/先检查纤维成分/)
 assert.equal(room.rounds[1].tasks[0].role,'纺织工艺师')
 team.act({type:'new'})
 assert.equal(team.snapshot().roster.length,roles.length)
 team.act({type:'role',name:'纺织工艺师',create:true,prompt:'检查原料'})
 assert.equal(team.members(room).length,roles.length+1)
 assert.equal(team.snapshot().roster.at(-1).prompt,'检查原料')
})
