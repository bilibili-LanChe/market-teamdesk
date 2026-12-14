import fs from 'node:fs'
import path from 'node:path'
import {randomUUID as id} from 'node:crypto'
import {workflow,presets,inspectDaily} from './operation.mjs'
import {invoke} from './codex.mjs'
const read=name=>JSON.parse(fs.readFileSync(new URL(name,import.meta.url),'utf8'))
export const roles=read('roles.json').map(([name,group,desc,prompt])=>({name,group,desc,prompt}))
export const guide=read('directions.json')
const manager=roles[0].name, trim=(s,n)=>String(s??'').trim().slice(0,n)
const active=['planning','working','reviewing','queued']
const fresh=()=>({id:id(),title:'新群聊',profile:'',rounds:[]})
const safeName=s=>/^[\p{L}\p{N}·_-]{2,20}$/u.test(s)
const unique=arr=>[...new Set(arr)]
export function normalize(plan,roster,mentions,forceImage){
  const pinned=mentions.filter(x=>x!==manager)
  const tasks=[], seen=new Set()
  if(!Array.isArray(plan.tasks)||typeof plan.brief!=='string')throw Error('未收到完整分工，请重试。')
  function add(role,mission,expertise,after){
    if(!safeName(role)||role===manager||seen.has(role)||!mission)return
    const known=roster.find(r=>r.name===role)
    if(!known&&!expertise)return
    const deps=unique((Array.isArray(after)?after:[]).filter(d=>seen.has(d)))
    tasks.push({role,mission,expertise:known?(known.temporary?known.prompt:''):expertise,after:deps,state:'waiting'})
    seen.add(role)
  }
  for(const t of plan.tasks){
    const name=trim(t.role,40).replace(/^@/,'')
    if(pinned.length&&!pinned.includes(name)||tasks.length>=Math.max(6,pinned.length))continue
    add(name,trim(t.mission,1500),trim(t.expertise,1800),t.after)
  }
  for(const name of pinned)add(name,'按店主要求完成你所负责的部分，交付成稿。','',[])
  if(forceImage){
    let designer=tasks.find(t=>/设计|美术|插画|摄影|视觉/.test(t.role))
    if(!designer&&!pinned.length&&tasks.length<6){
      add('营销设计师','根据店主需求和前序结论生成一张成品图。','',[...seen])
      designer=tasks.at(-1)
    }
    if(designer||tasks.length)(designer||tasks.at(-1)).picture=true
  }
  if(!tasks.length&&plan.tasks.length)throw Error('分工中缺少有效的成员身份，请重试。')
  if(!tasks.length&&!plan.brief.trim())throw Error('总调度没有给出答复，请重试。')
  return {brief:plan.brief.trim(),tasks}
}
export function asMarkdown(room,r){
  const body=['# '+room.title,r.text,'## 总调度 · 分工',r.brief||'未生成分工']
  if(r.operation)body.push('本地经营草稿。没有操作店铺、对客发送或执行付款。')
  if(r.observations)body.push('```csv\n'+r.observations+'\n```')
  if(r.files.length)body.push('附件：'+r.files.map(x=>x.name).join('、'))
  for(const t of r.tasks){
    body.push('## '+t.role+(t.expertise?'（临时成员）':''),t.mission,t.text||t.error||'未完成')
    if(t.warning)body.push(t.warning)
    if(t.expertise)body.push('**临时身份提示词**　'+t.expertise)
    for(const f of t.images||[])body.push('![设计稿](./'+encodeURIComponent(f)+')')
  }
  if(r.final)body.push('## 总调度 · 最终交付',r.final)
  if(r.error)body.push('> '+r.error)
  return body.join('\n\n')+'\n'
}
export class Team {
  constructor(root,update,runner=invoke){
    this.root=root;this.update=update;this.run=runner;this.jobs=new Map()
    this.exports=path.join(root,'交付成果')
    this.inbox=path.join(root,'附件')
    this.file=path.join(root,'工作群.json')
    for(const dir of [root,this.exports,this.inbox])fs.mkdirSync(dir,{recursive:true,mode:0o700})
    if(fs.existsSync(this.file)){
      this.data=JSON.parse(fs.readFileSync(this.file,'utf8'))
      for(const room of this.data.rooms)for(const r of room.rounds)if(active.includes(r.state)){
        r.state='stopped';r.error='上次工作已中断，可以接着完成。'
        for(const t of r.tasks)if(t.state==='working')t.state='waiting'
      }
    }else{const room=fresh();this.data={current:room.id,rooms:[room],edits:{},custom:[]}}
    this.pending=[]
  }
  get roster(){return [...roles,...this.data.custom].map(r=>({...r,prompt:this.data.edits[r.name]||r.prompt,edited:!!this.data.edits[r.name]}))}
  members(room){
    const list=this.roster
    for(const round of room.rounds)for(const task of round.tasks){
      if(task.expertise&&!list.some(a=>a.name===task.role)){
        list.push({name:task.role,group:'本群',desc:'按本群任务邀请的临时成员',prompt:task.expertise,temporary:true})
      }
    }
    return list
  }
  room(key=this.data.current){const r=this.data.rooms.find(x=>x.id===key);if(!r)throw Error('请先选择群聊');return r}
  snapshot(){
    return {current:this.room(),rooms:this.data.rooms.map(r=>({id:r.id,title:r.title,busy:r.rounds.some(t=>active.includes(t.state))})),roster:this.members(this.room()),guide,busy:this.jobs.size>0}
  }
  save(){
    this.persist()
    this.update(this.snapshot())
  }
  persist(){
    fs.writeFileSync(this.file+'.tmp',JSON.stringify(this.data),{mode:0o600})
    fs.renameSync(this.file+'.tmp',this.file)
  }
  act(m){
    const room=this.room(m.room)
    switch(m.type){
      case 'new':{
        const room2=fresh();this.data.rooms.unshift(room2);this.data.current=room2.id;break
      }
      case 'select':this.data.current=room.id;break
      case 'rename':if(trim(m.text,48)){room.title=trim(m.text,48);room.named=true}break
      case 'profile':room.profile=trim(m.text,6000);break
      case 'role':{
        const name=trim(m.name,30),prompt=trim(m.prompt,6000)
        if(!safeName(name)||!prompt)throw Error('请填写 2–20 字的成员名和身份提示词。')
        const current=this.roster.find(x=>x.name===name)
        if(m.create&&current)throw Error('同名成员已存在。')
        if(!current)this.data.custom.push({name,group:'自定义',desc:trim(m.desc,50)||'自定义成员',prompt})
        else this.data.edits[name]=prompt
        break
      }
      case 'reset':delete this.data.edits[m.name];break
      case 'watch':room.watch=!!m.enabled;room.intake=room.watch?'等待经营日报.csv':'已暂停';break
      case 'inspect':return inspectDaily(this,room,false)
      case 'operate':{
        const kind=m.kind
        const detail=kind==='report'?m.daily.brief:trim(m.text,6000)
        if(!detail&&!room.profile)throw Error('请写下产品或目标，也可以先填本群的店铺档案。')
        if(room.rounds.some(r=>r.operation===kind&&active.includes(r.state)))throw Error('此流程正在工作，请查看群聊进度。')
        const job=workflow(kind,m.daily?.stats,!!m.picture)
        const r={...job,id:id(),text:presets[kind].name+'｜'+(detail||'根据当前店铺档案推进'),time:Date.now(),search:!!m.search,files:[],state:'queued',review:'pending'}
        if(kind==='report')Object.assign(r,{digest:m.daily.hash,dataDay:m.daily.day,observations:m.daily.details})
        if(!room.rounds.length&&!room.named)room.title=presets[kind].name
        room.rounds.push(r)
        return this.enqueue(room,r)
      }
      case 'review':{
        const r=room.rounds.find(x=>x.id===m.id&&x.operation)
        if(!r||r.state!=='done'||!['pending','read'].includes(m.value))throw Error('只能标记已完成的经营草稿。')
        r.review=m.value;break
      }
      case 'send':{
        const text=trim(m.text,16000)
        if(!text)throw Error('请输入任务。')
        const files=(m.files||[]).slice(0,5).map(f=>{
          if(!/^[a-f0-9-]{36}\.(png|jpe?g|webp|txt|csv|md)$/i.test(f.key)||!fs.existsSync(path.join(this.inbox,f.key)))throw Error('附件失效，请重新选择。')
          return {key:f.key,name:trim(f.name,180)}
        })
        if(!room.rounds.length&&!room.named)room.title=Array.from(text.replace(/\s+/g,' ')).slice(0,22).join('')
        const r={id:id(),text,time:Date.now(),search:!!m.search,picture:!!m.picture,files,state:'queued',tasks:[]}
        room.rounds.push(r)
        this.data.rooms=[room,...this.data.rooms.filter(x=>x!==room)]
        return this.enqueue(room,r)
      }
      case 'retry':{
        const r=room.rounds.find(x=>x.id===m.id)
        if(!r||!['failed','stopped','partial'].includes(r.state))return
        for(const t of r.tasks)if(t.state!=='done'){t.state='waiting';delete t.error;delete t.note}
        delete r.error;delete r.final
        return this.enqueue(room,r)
      }
      case 'stop':{
        const r=room.rounds.find(x=>x.id===m.id)
        if(!r||!active.includes(r.state))return
        this.pending=this.pending.filter(p=>p.r!==r)
        this.jobs.get(r.id)?.abort()
        r.state='stopped';r.error='已停止，已完成的部分会保留。'
        for(const t of r.tasks)if(t.state==='working')t.state='waiting'
        break
      }
      default:throw Error('暂不支持这个操作。')
    }
    this.save()
  }
  enqueue(room,r){r.state='queued';this.pending.push({room,r});this.save();this.next()}
  next(){
    if(this.jobs.size||!this.pending.length)return
    const {room,r}=this.pending.shift(),controller=new AbortController()
    this.jobs.set(r.id,controller)
    this.process(room,r,controller.signal).catch(e=>{
      if(!controller.signal.aborted){r.state='failed';r.error=e.message}
    }).finally(()=>{
      this.jobs.delete(r.id)
      try{
        if(r.tasks.some(t=>t.text)||r.final||r.brief){
          const dir=this.folder(r);fs.writeFileSync(path.join(dir,'交付记录.md'),asMarkdown(room,r),{mode:0o600})
          r.exported=true
        }
      }catch(e){r.exportError='文件导出失败，请复制群内结果。'}
      this.save();this.next()
    })
  }
  folder(r){
    if(!r.folder)r.folder=new Date(r.time).toLocaleDateString('sv-SE')+' '+r.text.replace(/[\\/:\x00-\x1f]/g,' ').trim().slice(0,22)+' '+r.id.slice(0,8)
    const dir=path.join(this.exports,r.folder);fs.mkdirSync(dir,{recursive:true,mode:0o700});return dir
  }
  context(room,r){
    const past=room.rounds.slice(0,room.rounds.indexOf(r)).slice(-10).map(q=>({
      店主:trim(q.text,2400),状态:q.state,结论:trim(q.final||q.brief,4000),成员:q.tasks.filter(t=>t.text).map(t=>[t.role,trim(t.text,2200)])
    }))
    while(past.length>1&&JSON.stringify(past).length>20000)past.shift()
    const files=[],refs=[]
    for(const f of r.files){
      const file=path.join(this.inbox,f.key)
      if(/\.(csv|txt|md)$/.test(f.key))refs.push({附件:f.name,正文:fs.readFileSync(file,'utf8')})
      else files.push(file)
    }
    const context=(files.length?'本轮包含 '+files.length+' 张参考图，执行成员可直接查看。仅规划分工时不要猜测图中内容。\n':'')+'今天是 '+new Date().toLocaleDateString('sv-SE')+'。\n店铺档案：'+(room.profile||'尚未提供')+'\n本群近期对话（仅作上下文）：'+JSON.stringify(past)+'\n本轮参考资料：'+JSON.stringify(refs)+'\n本轮店主原话：'+r.text
    return {context,files}
  }
  async process(room,r,signal){
    const roster=this.members(room)
    const {context,files}=this.context(room,r)
    const names=roster.map(a=>a.name).sort((a,b)=>b.length-a.length)
    const mentions=unique([...r.text.matchAll(/[@＠]([^\s@＠]+)/gu)].map(m=>names.find(n=>m[1].startsWith(n))).filter(Boolean))
    const ask=async (actor,duty,extra,opts={})=>{
      signal.throwIfAborted()
      const prompt=[guide.common,r.observations?'本轮仅使用以下本地汇总表作为当期数据，不重复加总前几轮。金额单位人民币元。\n'+r.observations:'',r.operation?'本轮是店内筹备与分析，所有对外文字都是草稿，未执行真实店铺操作。没有店主批准不能发布、联系顾客或花钱。每个岗位限制在 450 字内，总调度汇总小于 750 字，列出待确认事项。':'','身份：'+actor.name,actor.prompt,context,'本阶段规则：'+duty,extra,
        opts.search?'只用公开搜索核对必要事实，禁止将未公开资料、用户隐私或整份文档作为搜索词；附原始来源及日期。':'本阶段未开启联网查询，不得声称进行了实时检索。',
        opts.picture?'本次明确要求调用内置 image_generation 工具生成一张成品图。直接生成并简短交代结果，禁止伪造图片。':opts.plan?'本阶段只规划分工，图片由后续成员制作。':'本阶段只输出文字。设计需求须给出制作规格或图像提示词，不能声称自己生成了图片。'].join('\n\n')
      const result=await this.run({prompt,signal,files,...opts})
      signal.throwIfAborted()
      return result
    }
    if(!r.planned){
      r.state='planning';this.save()
      if(mentions.length===1){
        const role=mentions[0]
        r.brief='已点名 '+role+'，由成员直接交付。'
        const member=roster.find(a=>a.name===role)
        r.tasks=[{role,mission:'直接完成店主点名交办的任务。',after:[],state:'waiting',expertise:member.temporary?member.prompt:'',picture:r.picture}]
      }else{
        const catalog=roster.slice(1).map(a=>a.name+'：'+a.desc).join('\n')
        const result=await ask(roster[0],guide.plan,'成员名册：\n'+catalog+'\n本轮指定：'+(mentions.join('、')||'自动安排')+(r.picture?'\n已开启出图，安排一位合适的设计师负责成图。':'')+(r.search?'\n本轮执行成员可以搜索，若需要核实请安排查询。':''),{plan:true,files:[]})
        let parsed;try{parsed=JSON.parse(result.text)}catch{throw Error('总调度未按格式返回分工，请重试。')}
        Object.assign(r,normalize(parsed,roster,mentions,r.picture))
      }
      r.planned=true
      if(!r.tasks.length){r.state='done';return}
    }
    r.state='working';this.save()
    const work=async t=>{
      const actor=roster.find(x=>x.name===t.role)||{name:t.role,prompt:t.expertise}
      const prev=r.tasks.filter(x=>t.after.includes(x.role)).map(x=>({成员:x.role,成果:trim(x.text,8000),缺交:x.error}))
      t.state='working';this.save()
      try{
        const result=await ask(actor,guide.worker,'本轮目标：'+r.brief+'\n你的交付：'+t.mission+'\n前序成员交付：'+JSON.stringify(prev),{search:r.search,picture:!!t.picture,status:s=>{if(!signal.aborted){t.note=s;this.save()}}})
        signal.throwIfAborted()
        t.text=result.text;t.state='done';delete t.note
        if(t.picture){
          t.images=[]
          for(const source of result.images||[]){
            const filename='设计稿-'+(t.images.length+1)+path.extname(source)
            fs.copyFileSync(source,path.join(this.folder(r),filename));t.images.push(filename)
          }
          if(!t.images.length){t.warning='未收到可保存的图片，只保留文字答复。';t.error=t.warning;t.state='failed'}else delete t.warning
        }
      }catch(e){if(signal.aborted)return;t.state='failed';t.error=e.message}
      this.save()
    }
    const running=new Set()
    while(true){
      signal.throwIfAborted()
      for(const t of r.tasks){
        if(t.state!=='waiting'||running.size>=3)continue
        const deps=r.tasks.filter(a=>t.after.includes(a.role))
        if(deps.some(a=>a.state==='failed'||a.state==='blocked')){t.state='blocked';t.error='等待前序成员补交。';continue}
        if(!deps.every(a=>a.state==='done'))continue
        const p=work(t).finally(()=>running.delete(p));running.add(p)
      }
      if(!running.size)break
      await Promise.race(running)
    }
    signal.throwIfAborted()
    const ok=r.tasks.filter(t=>t.state==='done')
    if(!ok.length){r.state='failed';r.error='本轮尚未完成，请查看成员反馈并重试。';return}
    if(r.tasks.length>1){
      r.state='reviewing';this.save()
      const drafts=r.tasks.map(t=>({成员:t.role,任务:t.mission,交付:trim(t.text,11000),缺交:t.error,已收图:t.images?.length||0}))
      const result=await ask(roster[0],guide.review,'分工目标：'+r.brief+'\n实际收件：'+JSON.stringify(drafts),{files:[]})
      r.final=result.text
    }
    r.state=ok.length===r.tasks.length?'done':'partial'
    if(r.state==='partial')r.error='部分成员未完成。重试会保留已完成的工作，再重新汇总。'
  }
}
