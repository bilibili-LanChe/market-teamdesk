import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawn, execFileSync } from 'node:child_process'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
const schema = fileURLToPath(new URL('plan.json',import.meta.url))
const home=os.homedir()
const bundled='/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex'
const candidates=[bundled,'/Applications/Codex.app/Contents/Resources/codex',home+'/.local/bin/codex',home+'/.local/node/bin/codex','/opt/homebrew/bin/codex','/usr/local/bin/codex',...(process.env.PATH||'').split(':').filter(d=>d.startsWith('/')).map(d=>path.join(d,'codex'))]
const cli=candidates.find(p=>{try{fs.accessSync(p,fs.constants.X_OK);return true}catch{return false}})
function clientEnv(){
  const env={HOME:home,PATH:process.env.PATH||'/usr/bin:/bin',USER:os.userInfo().username,LANG:'en_US.UTF-8',TMPDIR:os.tmpdir(),RUST_LOG:'error',NO_PROXY:'localhost,127.0.0.1,::1'}
  // The CLI launched by Finder can miss the Mac's local HTTP proxy.
  try{
    const proxy=execFileSync('/usr/sbin/scutil',['--proxy'],{encoding:'utf8',timeout:2000})
    for(const key of ['HTTP','HTTPS']){
      const read=field=>proxy.match(new RegExp('^ *'+key+field+' : (.*)$','m'))?.[1].trim()
      const host=read('Proxy'),port=Number(read('Port'))
      if(read('Enable')==='1' && ['127.0.0.1','localhost','::1'].includes(host) && port>0 && port<=65535) env[key+'_PROXY']='http://'+(host==='::1'?'[::1]':host)+':'+port
    }
  }catch{}
  return env
}
export function checkLogin(){
  if(!cli)return '未找到 Codex CLI，请检查 ChatGPT 安装'
  try{execFileSync(cli,['login','status'],{env:clientEnv(),stdio:'pipe',timeout:6000});return 'Codex 已登录'}
  catch{return '请先在终端运行 codex login 登录'}
}
function humanError(s){
  if(/401|unauthorized|sign in|token.*expired|login required/i.test(s))return 'Codex 登录已失效，请在终端运行 codex login 后重试。'
  if(/usage.limit|rate.limit|quota|429/i.test(s))return 'Codex 当前额度或请求频率受限，请稍后重试。'
  if(/timeout|timed out|disconnect|network|reconnect|request failed|connection|transport/i.test(s))return '连接 Codex 失败，请检查网络和 Mac 的本地代理后重试。'
  return 'Codex 未正常返回。'+s.replace(/(Bearer\s+|sk-)[^\s"]+/gi,'[已隐藏]').slice(-320)
}
export function invoke({prompt,plan=false,search=false,picture=false,files=[],signal,status}){
  if(!cli)throw Error('未找到 Codex CLI')
  signal.throwIfAborted()
  const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'market-team-'))
  const args=['--no-daemon',...(search?['--search']:[]),'exec','--ignore-user-config','--ephemeral','--skip-git-repo-check','--sandbox','read-only','-C',cwd,'-c','approval_policy="never"','-c','model_reasoning_effort="'+(plan?'low':'medium')+'"','--disable','shell_tool','--disable','multi_agent','--disable','apps','--disable','plugins','--json']
  if(!search)args.push('-c','web_search="disabled"')
  if(!picture)args.push('--disable','image_generation')
  if(plan)args.push('--output-schema',schema)
  for(const file of files)args.push('-i',file)
  args.push('-')
  return new Promise((resolve,reject)=>{
    const proc=spawn(cli,args,{env:clientEnv(),cwd,stdio:'pipe',detached:true})
    let answer='',last='',err='',thread='',failed='',timeout=false,hardKill
    const kill=sig=>{if(proc.pid)try{process.kill(-proc.pid,sig)}catch{}}
    const stop=()=>{kill('SIGTERM'); hardKill=setTimeout(()=>kill('SIGKILL'),1800)}
    const timer=setTimeout(()=>{timeout=true;stop()},(picture?15:search?9:5)*60000)
    signal.addEventListener('abort',stop,{once:true})
    proc.on('error',e=>{failed=e.message})
    proc.stdin.on('error',()=>{})
    proc.stderr.on('data',chunk=>{err=(err+chunk).slice(-1800)})
    const lines=createInterface({input:proc.stdout})
    lines.on('line',line=>{
      let ev;try{ev=JSON.parse(line)}catch{return}
      if(ev.type==='thread.started' && /^[a-f0-9-]{32,40}$/.test(ev.thread_id))thread=ev.thread_id
      if(ev.type==='turn.failed')failed=ev.error?.message||'服务返回错误'
      if(ev.type==='error'){err=ev.message||err;status?.('连接重试中')}
      if(ev.type==='item.started'&&ev.item?.type==='web_search')status?.('正在查找资料')
      if(ev.type==='item.completed'&&ev.item?.type==='agent_message'){
        last=ev.item.text||''
        if(ev.item.phase==='final_answer'||!ev.item.phase)answer=last
      }
    })
    proc.on('close',code=>{
      signal.removeEventListener('abort',stop);clearTimeout(timer);clearTimeout(hardKill)
      fs.rmSync(cwd,{recursive:true,force:true})
      if(signal.aborted)return reject(Error('已停止'))
      if(timeout)return reject(Error('本次等待超时，可重试此步骤。'))
      if(code!==0||failed)return reject(Error(humanError(failed||err||'请检查 Codex CLI。')))
      const images=[]
      if(picture&&thread){
        const dir=path.join(home,'.codex','generated_images',thread)
        if(fs.existsSync(dir))for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
          if(entry.isFile()&&/\.(png|webp|jpe?g)$/i.test(entry.name))images.push(path.join(dir,entry.name))
        }
      }
      if(!answer&&!last&&!images.length)return reject(Error('没有收到成员的答复，请重试。'))
      resolve({text:answer||last||'图片见本轮交付目录。',images})
    })
    proc.stdin.end(prompt)
  })
}
