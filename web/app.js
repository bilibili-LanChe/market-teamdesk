'use strict'
const $=id=>document.getElementById(id)
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
function post(type,data={}){
  window.webkit.messageHandlers.market.postMessage({type,room:state?.current.id,...data})
}
const samples=[
  ['flag','从零开始','还没选好产品，帮我规划第一周该怎么做。','我想从零做电商，目前还没选好产品。请帮我比较 3 个适合小成本验证的方向，给出第一周每天的任务与停止条件。先问我最影响判断的 3 个问题。'],
  ['palette','品牌设计','从品牌定位、命名到包装，建立一套视觉风格。','我准备做一个品牌。请先明确顾客、使用场景和差异点，再给我 3 个品牌名、标语和一套配色、标志与包装方案。我的产品是'],
  ['speaker','新品营销','准备上新，策划商品主图、文案和推广节奏。','请为我的新品做一份 7 天上新计划，准备 2 版商品主图方案、可直接用的标题和种草文案，列出每天要跟踪的指标。新品和目标平台是']
]
let state=null, activeRoom='',drafts={},search=false,picture=false,files=[],sending=false,toastTimer,mentionPos=-1
const box=$('box'),feed=$('feed'),panel=$('panel')
const phases={queued:'排队中',planning:'总调度正在拆解任务',working:'成员协作中',reviewing:'总调度正在验收汇总',done:'已完成',stopped:'已停止',partial:'部分完成',failed:'待重试',waiting:'待开始',blocked:'等待补交'}
const roleN=name=>{const i=state.roster.findIndex(r=>r.name===name);return i<0?16:i}
const toast=(s,ms=3000)=>{
  clearTimeout(toastTimer);$('toast').textContent=s;$('toast').hidden=false
  toastTimer=setTimeout(()=>$('toast').hidden=true,ms)
}
function inline(s){
  return esc(s).replace(/\[([^\]]{1,180})\]\((https?:\/\/[^\s)]+)\)/g,'<a href="$2">$1</a>').replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/`([^`]+)`/g,'<code>$1</code>')
}
function md(text){
  if(!text)return ''
  const lines=text.split(/\r?\n/),out=[]
  for(let i=0;i<lines.length;i++){
    const l=lines[i]
    if(l.startsWith('```')){
      const code=[]
      while(++i<lines.length&&!lines[i].startsWith('```'))code.push(lines[i])
      out.push('<pre>'+esc(code.join('\n'))+'</pre>')
    }else if(l.includes('|')&&/^\s*\|?\s*:?-{2,}:?\s*\|/.test(lines[i+1]||'')){
      const row=(s,k)=>'<tr>'+s.trim().replace(/^\||\|$/g,'').split('|').map(x=>'<'+k+'>'+inline(x.trim())+'</'+k+'>').join('')+'</tr>'
      let table=row(l,'th');i++
      while(i+1<lines.length&&lines[i+1].includes('|'))table+=row(lines[++i],'td')
      out.push('<div class="table"><table>'+table+'</table></div>')
    }else if(/^#{1,6}\s/.test(l))out.push('<h3>'+inline(l.replace(/^#+\s+/,''))+'</h3>')
    else if(l.trim()&&!/^---+$/.test(l))out.push('<p>'+inline(l.replace(/^\s*[-*]\s+/,'• '))+'</p>')
  }
  return '<div class="markdown">'+out.join('')+'</div>'
}
function welcome(){
 return `<div class="welcome">${portrait()}<h1>今天，想让团队做什么？</h1><p>说出你的想法，总调度会拆解任务、安排成员协作，再把成果交给你。</p></div>
 <div class="samples">${samples.map(([icon,name,desc],i)=>`<button class="sample" data-action="sample" data-n="${i}"><span class="row"><i>${ico(icon,19)}</i>${name}${ico('arrow',16)}</span><small>${desc}</small></button>`).join('')}</div>`
}
const button=(action,label,icon,klass='mini',attrs='')=>`<button class="${klass}" data-action="${action}" ${attrs}>${icon?ico(icon,15):''}${label}</button>`
function postCard(name,badge,body,controls=''){
  return `<div class="post">${avatar(roleN(name),37)}<div><div class="who"><strong>${esc(name)}</strong>${badge?`<span class="badge">${badge}</span>`:''}<div class="actions">${controls}</div></div>${body}</div></div>`
}
function imageButton(t){
  const img=t.preview?'<img src="data:image/jpeg;base64,'+t.preview+'" alt="设计稿预览">':''
  return '<button class="design" data-action="roundFolder">'+img+'<span>'+ico('image',16)+' 在访达中查看原图</span></button>'
}
function round(r){
  const busy=['planning','queued','working','reviewing'].includes(r.state)
  const date=new Date(r.time).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})
  const copy=key=>button('copy','复制','copy','mini',`data-key="${key}"`)
  let html=`<div class="round" data-r="${r.id}"><div class="meta">${r.search?'联网调研　':''}${r.picture?'生成图片　':''}${date}　${r.operation?'自动经营':'我'}</div><div class="mine">${esc(r.text)}${r.files.map(f=>'<div class="file">'+esc(f.name)+'</div>').join('')}</div>`
  if(r.operation)html+='<div class="helper">本地草稿，未发布、未联系顾客、未执行资金操作。</div>'
  if(r.brief){
    const table=r.tasks.map(t=>`<div class="row">${avatar(roleN(t.role),22)}<span><strong>${esc(t.role)}${t.expertise?' · 临时':''}</strong>　${esc(t.mission)}${t.after.length?'<small>接收 '+esc(t.after.join('、'))+' 的成果后开始</small>':''}</span><i class="${t.state}">${t.state==='working'?'<em></em>'+esc(t.note||'工作中'):phases[t.state]}</i></div>`).join('')
    html+=postCard('总调度',table?'任务分工':'',md(r.brief)+(table?'<div class="assignment">'+table+'</div>':''),copy('brief'))
  }
  r.tasks.forEach((t,i)=>{
    if(!t.text&&!t.error)return
    const controls=(t.expertise?button('keep','查看临时身份','plus','mini',`data-n="${i}"`):'')+(t.text?copy(i):'')
    const body=md(t.text)+(t.error?'<div class="error">'+esc(t.error)+'</div>':'')+(t.images?.length?imageButton(t):'')
    html+=postCard(t.role,t.expertise?'临时成员':'',body,controls)
  })
  if(r.final)html+=postCard('总调度','最终交付',md(r.final),copy('final'))
  if(r.preview)html+='<div class="helper">交付文件 · 补充配图</div>'+imageButton(r)
  if(r.error||r.exportError)html+='<div class="error">'+esc(r.error||r.exportError)+'</div>'
  let controls=busy?button('stop','停止','stop','danger'):button('again','编辑重发','pen')
  if(['failed','stopped','partial'].includes(r.state))controls+=button('retry','继续未完成的工作','reload','secondary')
  if(r.operation&&r.state==='done')controls+=button('review',r.review==='read'?'已阅 · 撤销':'标为已阅','check','secondary')
  if(r.exported)controls+=button('roundFolder','交付文件','folder','secondary')
  return html+`<div class="status"><span class="${busy?'working':''}">${busy?'<em></em> ':''}${phases[r.state]}</span><span class="flex"></span>${controls}</div></div>`
}
function render(){
  const room=state.current,changed=room.id!==activeRoom
  if(changed){
    if(activeRoom)drafts[activeRoom]={text:box.value,files,search,picture}
    activeRoom=room.id
    const saved=drafts[activeRoom]||{}
    box.value=saved.text||'';files=saved.files||[];search=!!saved.search;picture=!!saved.picture
    closePicker()
  }
  $('roomTitle').innerHTML='<span>'+esc(room.title)+'</span>'+ico('pen',14)
  showOpStatus()
  $('count').textContent=state.roster.length
  $('profileDot').className=room.profile?'ok':''
  $('login').textContent=state.login;$('led').className=state.login==='Codex 已登录'?'ok':''
  $('members').innerHTML=`<span class="stack">${[2,6,1,0].map(i=>avatar(i,29)).join('')}</span>${state.roster.length} 位成员${ico('right',14)}`
  $('rooms').innerHTML=state.rooms.map(r=>`<button data-action="select" data-id="${r.id}" class="${r.id===activeRoom?'active':''}">${ico('chat',16)}<span>${esc(r.title)}</span>${r.busy?'<em></em>':''}</button>`).join('')
  const follow=changed||feed.scrollHeight-feed.clientHeight-feed.scrollTop<110
  const pos=feed.scrollTop
  feed.className=room.rounds.length?'':'empty'
  $('messages').innerHTML=room.rounds.length?room.rounds.map(round).join(''):welcome()
  feed.scrollTop=follow?feed.scrollHeight:pos
  sync()
  if(changed)box.focus()
}
function sync(){
  box.style.height='auto';box.style.height=Math.min(154,box.scrollHeight+1)+'px'
  $('search').classList.toggle('on',search);$('picture').classList.toggle('on',picture)
  $('send').disabled=!box.value.trim()||sending||!state
  const mentioned=state?.roster.some(a=>box.value.includes('@'+a.name)||box.value.includes('＠'+a.name))
  $('mode').textContent=state?.busy?'发送后排队':mentioned?'指定成员':'自动分工'
  $('attachments').innerHTML=files.map((f,n)=>button('remove',esc(f.name),'close','',`data-n="${n}"`)).join('')
}
function closePicker(){$('picker').hidden=true;mentionPos=-1}
function picker(query=''){
  const options=state.roster.map((a,n)=>({...a,n})).filter(a=>a.name.includes(query))
  $('picker').innerHTML=options.map(a=>`<button data-action="point" data-n="${a.n}">${avatar(a.n,27)}${esc(a.name)}<small>${esc(a.group)}</small></button>`).join('')
  $('picker').hidden=!options.length
}
function modal(title,content,wide=false){
  $('overlay').hidden=false;panel.className=wide?'wide':''
  panel.innerHTML=`<div class="head"><h2>${title}</h2>${button('close','','close','square')}</div>${content}`
}
function closeModal(){$('overlay').hidden=true;panel.innerHTML='';box.focus()}
function form(title,body,action){
  modal(title,`<div class="panelbody">${body}<div class="actions">${button('close','取消','','secondary')}${button(action,'保存','','primary')}</div></div>`)
  $('field').focus()
}
let editing,creating
function team(n=0,custom){
  const list=state.roster.map((a,i)=>`<button data-action="editRole" data-n="${i}" class="${i===n?'selected':''}">${avatar(i,27)}${esc(a.name)}<small>${esc(a.group)}</small></button>`).join('')
  const scroll=panel.querySelector('.list')?.scrollTop||0
  modal('成员与提示词',`<div class="split"><div class="list">${button('add','添加成员','plus')}${list}</div><div class="prompt" id="prompt"></div></div>`,true)
  panel.querySelector('.list').scrollTop=scroll
  creating=n<0;editing=n
  const a=custom||state.roster[n]||{name:'',desc:'',prompt:''}
  const about=creating?`<label>新成员的名字和职责</label><input id="name" maxlength="20" placeholder="例如 包装工艺师" value="${esc(a.name)}"><input maxlength="50" id="desc" placeholder="何时邀请这位成员" value="${esc(a.desc)}">`:`<div class="identity">${avatar(n,49)}<div><h3>${esc(a.name)}</h3><p>${esc(a.desc)}</p></div><span class="flex"></span>${button('useRole','点名','at','secondary')}</div>`
  const extra=Object.entries(state.guide).filter(([key])=>n===0?key!=='worker':['common','worker'].includes(key)).map(([key,val])=>`<details><summary>${({common:'通用协作规则',plan:'自动分工规则',worker:'成员执行规则',review:'验收汇总规则'})[key]}</summary><p>${esc(val)}</p></details>`).join('')
  $('prompt').innerHTML=about+`<label>身份提示词</label><textarea rows="7" maxlength="6000" id="roleText" placeholder="描述成员的专业身份、工作方法、交付标准和限制…">${esc(a.prompt)}</textarea>
  <p>临时成员可以在本群继续被点名。保存身份后，其他群聊也能使用。</p>
  <div class="actions">${!creating&&a.edited?button('reset','恢复默认','reload'):''}<span class="flex"></span>${button('copyRole','复制提示词','copy','secondary')}${button('saveRole',creating||a.temporary?'加入常驻团队':'保存修改','','primary')}</div>${extra}`
}
function help(){
  modal('使用说明',`<div class="panelbody">
    <h3>直接发任务</h3><p>写下目标、限制和想拿到的成品。可先填写「店铺档案」，它仅在当前群聊共享。每轮参考最近最多 10 轮的节选，关键事实建议放进档案。不同品牌可新建群聊。</p>
    <h3>按需分工</h3><p>默认由总调度选人，通常 1–4 位，自动分工最多 6 位，最多 3 人同时工作。点名一位可直达，点名多位会按依赖分工。多人完成后总调度统一验收。工作中追加的指令会排队，想改变当前任务可先停止再编辑重发。</p>
    <h3>参考资料与出图</h3><p>可加 5 份 JPG、PNG、WebP、PDF、TXT、MD、CSV。仅当轮使用附件，PDF 仅读取文字。设计默认给文字方案，开启「生成图片」后会尝试调用图片工具。联网调研只供执行成员使用。两项功能均取决于当前账号和网络。</p>
    <h3>隐私与额度</h3><p>对话、档案、提示词和附件副本保存在本机。发送会将本轮所需资料传给 Codex，联网可能向搜索服务发送查询。请提前移除密钥与顾客隐私。多人任务会多次使用账号额度。应用不会登录店铺、投放广告或代你付款。</p>
    <h3>查看成果</h3><p>点击「交付成果」在访达打开每轮的 Markdown 文件和已收到的图片。关闭窗口仍可继续工作，退出应用将中断任务。</p>
  </div>`)
}
function insertMention(name){
  box.focus()
  const start=mentionPos>=0?mentionPos:box.selectionStart
  box.setRangeText('@'+name+' ',start,box.selectionEnd,'end');closePicker();sync()
}
function send(){
  if($('send').disabled)return
  closePicker();sending=true;sync()
  post('send',{text:box.value,files,search,picture})
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-action]')
  if(!e.target.closest('#picker,[data-action="mention"]'))closePicker()
  if(e.target===$('overlay'))closeModal()
  if(!el||!state)return
  const a=el.dataset.action,n=Number(el.dataset.n),r=state.current.rounds.find(x=>x.id===el.closest('[data-r]')?.dataset.r)
  switch(a){
    case 'new':case 'pick':case 'folder':post(a);break
    case 'check':post(a);toast('已重新检测 Codex 登录状态');break
    case 'select':post(a,{room:el.dataset.id});break
    case 'ops':operations();break
    case 'operate':post('operate',{kind:$('business').value,text:$('goal').value});break
    case 'inspect':case 'intake':post(a);break
    case 'watch':post('watch',{enabled:!state.current.watch});closeModal();break
    case 'review':post('review',{id:r.id,value:r.review==='read'?'pending':'read'});break
    case 'readDraft':closeModal();document.querySelector('[data-r="'+el.dataset.id+'"] .status')?.scrollIntoView({block:'center'});break
    case 'help':help();break
    case 'team':team();break
    case 'editRole':team(n);break
    case 'add':team(-1);break
    case 'useRole':closeModal();insertMention(state.roster[editing].name);break
    case 'copyRole':post('copy',{text:$('roleText').value});toast('已复制身份提示词');break
    case 'saveRole':{
      const name=(creating?$('name').value:state.roster[editing].name).trim(),prompt=$('roleText').value.trim()
      if(!/^[\p{L}\p{N}·_-]{2,20}$/u.test(name)||!prompt)return toast('请填写 2–20 字的成员名和身份提示词')
      if(creating&&state.roster.some(x=>x.name===name&&!x.temporary))return toast('同名成员已存在')
      post('role',{name,prompt,create:creating,desc:$('desc')?.value});closeModal();toast('成员设置已保存');break
    }
    case 'reset':post('reset',{name:state.roster[editing].name});closeModal();toast('已恢复默认提示词');break
    case 'keep':{
      const t=r.tasks[n];team(roleN(t.role));break
    }
    case 'profile':form('店铺档案',`<p>这里记录当前群聊要长期沿用的事实。未确定的内容可以留空。</p><textarea id="field" rows="11" maxlength="6000" placeholder="品牌与主营商品&#10;目标客户和地区&#10;平台与销售阶段&#10;定价、成本和预算&#10;供应链与可用资源&#10;品牌风格和禁用表达&#10;本月目标">${esc(state.current.profile)}</textarea><p>仅当前群聊使用。请勿填写密码、密钥或顾客隐私。</p>`,'saveProfile');break
    case 'rename':form('修改群聊名',`<input id="field" maxlength="48" value="${esc(state.current.title)}">`,'saveTitle');$('field').select();break
    case 'saveTitle':case 'saveProfile':post(a==='saveTitle'?'rename':'profile',{text:$('field').value});closeModal();toast('已保存');break
    case 'close':closeModal();break
    case 'sample':box.value=samples[n][3];sync();box.focus();break
    case 'mention':if(!$('picker').hidden)closePicker();else{box.focus();picker()}break
    case 'point':insertMention(state.roster[n].name);break
    case 'search':search=!search;sync();break
    case 'picture':picture=!picture;sync();if(picture)toast('本轮将尝试生成一张图片，可能需要几分钟');break
    case 'remove':files.splice(n,1);sync();break
    case 'send':send();break
    case 'stop':case 'retry':post(a,{id:r.id});break
    case 'copy':{
      const key=el.dataset.key;post('copy',{text:['brief','final'].includes(key)?r[key]:r.tasks[Number(key)].text});toast('已复制');break
    }
    case 'roundFolder':post('folder',{id:r.id});break
    case 'again':box.value=r.text;files=[...r.files];search=r.search;picture=r.picture;sync();box.focus();break
  }
})
document.addEventListener('mousedown',e=>{if(e.target.closest('.grip'))post('drag')})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){if(!$('picker').hidden)closePicker();else if(!$('overlay').hidden)closeModal()}
})
box.addEventListener('input',()=>{
  sync()
  const match=box.value.slice(0,box.selectionStart).match(/[@＠]([^\s@＠]{0,20})$/u)
  if(match){mentionPos=box.selectionStart-match[0].length;picker(match[1])}else closePicker()
})
box.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){
    e.preventDefault()
    if(!$('picker').hidden)$('picker').querySelector('button')?.click()
    else send()
  }
})
window.receive=m=>{
  if(m.type==='state'){state=m.state;render()}
  if(m.type==='started'&&m.room===activeRoom){closeModal();feed.scrollTop=feed.scrollHeight}
  if(m.type==='error'||m.type==='fatal'){sending=false;sync();toast(m.message,m.type==='fatal'?3600000:5000)}
  if(m.type==='accepted'){
    sending=false
    if(activeRoom===m.room){box.value='';files=[];picture=false;search=false;sync();feed.scrollTop=feed.scrollHeight;box.focus()}
    else delete drafts[m.room]
  }
  if(m.type==='picked'&&m.room===activeRoom){
    if(files.length+m.files.length>5)return toast('每次最多携带 5 份附件')
    files.push(...m.files);sync();box.focus()
  }
}
document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=ico(el.dataset.i))
$('logo').innerHTML=mark
post('init')
