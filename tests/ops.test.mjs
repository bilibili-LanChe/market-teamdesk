import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Team} from '../team.mjs'
import {workflow,parseDaily,pollReports,inspectDaily,reportDir} from '../operation.mjs'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
const dir=()=>fs.mkdtempSync(path.join(os.tmpdir(),'digital-desk-'))
const ready=async t=>{for(let i=0;i<200&&t.jobs.size;i++)await wait(5);assert.equal(t.jobs.size,0)}
const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date())
const header='日期,商品编码,浏览次数,支付订单,支付金额,退款金额,平台费用,推广费用,其他变动成本,交付异常,待售后'
const csv=header+'\r\n'+day+',DEMO01,50,4,40.00,10.00,2.50,30,1.5,1,2'
test('daily contribution and invalid or identifying fields',()=>{
 const data=parseDaily(csv)
 assert.match(data.brief,/-4.00 元/)
 assert.match(data.details,/商品编码,浏览次数/)
 assert.deepEqual(workflow('report',data.stats).tasks.map(t=>t.role),['店铺运营','客服主管','利润分析师','投放经理'])
 for(const bad of [csv.replace('浏览次数','手机号'),csv.replace('DEMO01','1'.repeat(11)),csv.replace('2.50,',','),csv.replace('DEMO01','=1+1'),csv+'\n'+csv.split('\n')[1]])assert.throws(()=>parseDaily(bad))
})
test('auto import runs once, local review does not send, retry correction and isolation',async()=>{
 const root=dir(),calls=[]
 const t=new Team(root,()=>{},async m=>{calls.push(m.prompt);return {text:'草稿'}})
 const room=t.room()
 t.act({type:'watch',enabled:true});pollReports(t);assert.equal(room.rounds.length,0)
 const target=path.join(reportDir(t,room),'经营日报.csv')
 fs.writeFileSync(target,csv)
 pollReports(t);pollReports(t);await ready(t);pollReports(t)
 assert.equal(room.rounds.length,1)
 assert.equal(calls.length,5)
 assert.ok(calls.every(x=>x.includes('DEMO01')))
 assert.equal(room.rounds[0].state,'done')
 t.act({type:'review',id:room.rounds[0].id,value:'read'})
 assert.equal(calls.length,5)
 fs.writeFileSync(target,csv.replace('40.00','80.00'));pollReports(t);assert.equal(room.rounds.length,1)
 inspectDaily(t,room,false);await ready(t)
 assert.equal(room.rounds.length,2)
 t.act({type:'new'});assert.equal(t.room().rounds.length,0)
 const other=new Team(root,()=>{});pollReports(other);assert.equal(other.room(room.id).rounds.length,2)
})
test('workflow bindings, duplicate prevention, stale data',async()=>{
 const t=new Team(dir(),()=>{},async()=>({text:'内部草稿'}))
 t.act({type:'operate',kind:'digital',text:'给我的商品准备试卖方案'})
 assert.throws(()=>t.act({type:'operate',kind:'digital',text:'重复'}))
 await ready(t);assert.equal(t.room().rounds[0].tasks.length,5)
 t.act({type:'watch',enabled:true})
 fs.writeFileSync(path.join(reportDir(t,t.room()),'经营日报.csv'),csv.replace(day,'2001-01-01'))
 pollReports(t);assert.equal(t.room().rounds.length,1)
 assert.match(t.room().intake,/较早/)
})
