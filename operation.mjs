import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'

const task=(role,mission,after=[])=>({role,mission,after,state:'waiting',expertise:''})
export const presets={
  digital:{name:'数字产品首发',brief:'先比较真实使用场景，按首测款准备试用方法、商品页与成本测算，最后检查交付条件。',steps:()=>[
    task('选品经理','依据店主目标，按同一标准比较 3 个原创数字产品。区分可验证的需求假设和事实，结合已有资源选一个低成本样品，写明验证与淘汰标准。'),
    task('商品文案','按指定样品或首选款写一份可直接审核的商品页草稿，包括标题、试用案例、交付文件、使用步骤和不适用情形。功能只写明确提供的部分。',['选品经理']),
    task('利润分析师','以测试定价演算收入与保本单量，明确假设、平台费未知项和首月支出上限，禁止未经确认的花费。',['选品经理']),
    task('客服主管','写三条可审核的售前或下载疑难回复，给出无法打开与计算异常的复现步骤，避免索要个人信息。',['商品文案']),
    task('店铺运营','审查原创权属、文件下载测试、示例与商品承诺一致性。写出七天零投放验证计划、平台待核项及必须经店主确认的动作。',['商品文案','利润分析师','客服主管'])
  ]},
  launch:{name:'开店筹备',brief:'先验证需求和成本，再制定开店路径与第一周行动。',steps:()=>[
    task('选品经理','从店铺档案和目标出发。品类未定则给 3 个小成本可测方向并推荐一个，写出最可能失败的原因和验证动作。已有商品则只评估其首发款，列规格与试卖门槛。'),
    task('供应链经理','针对首选款输出可复制的询价单、样品检查表和不囤货的供货方案。数字商品改做交付和版权清单。',['选品经理']),
    task('利润分析师','核对预算和成本，做可代入的单件贡献、保本价和试卖上限表，不虚构供应商报价。',['选品经理','供应链经理']),
    task('商业规划师','按前序结论选渠道，明确开店资料待核项，给出七天验证日程与放弃条件，最多列三件需要店主决定的事。',['利润分析师','选品经理'])
  ]},
  product:{name:'商品上新',brief:'基于已知商品事实，统一品牌、定价、图文、售前与发布前检查，全部保存为草稿。',steps:()=>[
    task('品牌策略师','确定该商品的客群、场景、品牌语气以及应避免的承诺。保留已有品牌名。'),
    task('利润分析师','核对实际成本、优惠叠加和单笔贡献。缺少成本则输出待填项和最低成交价的计算式，不直接报未经确认的价格。'),
    task('商品文案','输出可粘贴的标题、规格、卖点、详情页逐屏文案，未知参数留待填标记。',['品牌策略师','利润分析师']),
    task('营销设计师','交付与标题一致的主图、细节图构图及出图提示词，不虚构产品特征。',['品牌策略师','商品文案']),
    task('客服主管','写首发商品售前问答、物流咨询和售后话术。无政策依据的时效和赔偿不要承诺。',['商品文案']),
    task('合规审核员','逐项检查商品文案、价格和视觉方案，给出可直接替换的文本和阻止发布的缺失证据。',['商品文案','营销设计师','客服主管','利润分析师'])
  ]},
  growth:{name:'内容与推广',brief:'制作一周内容、脚本和测试方案，列明成本限制与复盘方法。',steps:()=>[
    task('内容编导','给出 7 天内容排期，并完成首日笔记、短视频逐镜脚本和直播开场。'),
    task('营销设计师','按首日内容交付封面设计和两版只改变一个变量的广告画面。',['内容编导']),
    task('投放经理','根据已有利润和预算给测试方案、数据跟踪表及暂停条件。没有可用预算时只做自然流量，不编造业绩。',['内容编导','营销设计师']),
    task('合规审核员','审核内容、素材、价格和承诺，提供替换文案，列上线前待证实项。',['内容编导','投放经理','营销设计师'])
  ]},
  support:{name:'客服与售后',brief:'将脱敏咨询和售后问题分级，按案例输出回复草稿、处理步骤与升级条件。',steps:()=>[
    task('客服主管','按匿名案例编号输出紧急程度、待查证据、对应回复草稿和跟进点。不要处理真实退款，不索要隐私。'),
    task('店铺运营','按原因归类，输出每个案例的后台核验项和内部处理步骤，提取商品页需修改的内容。',['客服主管']),
    task('合规审核员','核对政策、措辞与承诺风险，给出可以审核的最终回复文本。',['客服主管','店铺运营'])
  ]},
  report:{name:'经营巡检',brief:'依据本次数字商品汇总检查访问、成交、交付异常、售后和经营贡献，按优先级分派并交付处置清单。',steps:stats=>{
    const list=[task('店铺运营','先检查付费下载和交付异常，核对浏览和成交的口径，列出后台核查步骤。浏览次数不能当作独立访客。只根据报告中的口径，不自行推断平台时限。')]
    if(stats.cases)list.push(task('客服主管','按交付异常和待售后量排查优先级，两者可能重合，提供无需顾客隐私的通用首次回复草稿、证据和人工升级条件。'))
    if(stats.finance)list.push(task('利润分析师','核对经营贡献和有亏损的商品，区分退款后实收、成本、广告和固定支出。防止重复扣费，列待核项。'))
    if(stats.loss&&stats.ads)list.push(task('投放经理','先把有投放且经营贡献为负的款按损失排序，给出调整建议和复核条件，不操作广告账户。',['利润分析师']))
    return list
  }}
}
export function workflow(kind,stats={},picture=false){
  if(!Object.hasOwn(presets,kind))throw Error('请选择经营流程。')
  const p=presets[kind],tasks=p.steps(stats)
  if(picture){const designer=tasks.find(t=>t.role==='营销设计师');if(designer)designer.picture=true}
  return {planned:true,operation:kind,brief:p.brief,tasks,picture:tasks.some(t=>t.picture)}
}

const fields='日期,商品编码,浏览次数,支付订单,支付金额,退款金额,平台费用,推广费用,其他变动成本,交付异常,待售后'
const dateCN=now=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(now)
const cash=f=>(f/100).toFixed(2)
export function parseDaily(input){
  const lines=input.replace(/^\uFEFF/,'').trim().split(/\r?\n/).filter(l=>l.trim())
  if(lines.length<2||lines.length>101)throw Error('请提供同一天的 1 至 100 条商品汇总数据。')
  const split=l=>l.split(/[,\t]/).map(x=>x.trim().replace(/^"([^"]*)"$/,'$1'))
  if(split(lines.shift()).join(',')!==fields)throw Error('报表表头不符。请使用模板，不能含顾客或订单明细。')
  let day,seen=new Set(),facts=[],stats={cases:0,finance:true,loss:false,ads:false}
  const total=Array(9).fill(0)
  for(const [i,l] of lines.entries()){
    const [d,sku,...rest]=split(l)
    const invalid=msg=>{throw Error('第 '+(i+2)+' 行'+msg)}
    if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d||day&&day!==d)invalid('请填同一天的日期，格式为 YYYY-MM-DD。')
    day=d
    if(!/^[a-zA-Z][a-zA-Z0-9_-]{0,23}$/.test(sku)||seen.has(sku))invalid('商品编码须以字母开头，最长 24 位，且不能重复。')
    seen.add(sku)
    if(rest.length!==9)invalid('列数不符。')
    const nums=rest.map((s,j)=>{
      const amount=j>=2&&j<=6
      if(!(amount?/^\d{1,9}(\.\d{1,2})?$/:/^\d{1,9}$/).test(s))invalid('需要完整的非负数，金额可保留两位小数，未知请先核对。')
      const v=amount?Math.round(Number(s)*100):Number(s)
      total[j]+=v;return v
    })
    const [pv,orders,paid,refund,fee,ad,other,issues,service]=nums
    const margin=paid-refund-fee-ad-other
    stats.cases+=service+issues;stats.loss||=margin<0;stats.ads||=ad>0
    facts.push([sku,pv,orders,...nums.slice(2,7).map(cash),issues,service,cash(margin)].join(','))
  }
  const [pv,orders,paid,refund,fee,ad,other,issues,service]=total
  const margin=paid-refund-fee-ad-other
  const brief=day+' 数字商品日报，共 '+facts.length+' 款。浏览 '+pv+' 次，支付 '+orders+' 单，支付金额 '+cash(paid)+' 元，退款 '+cash(refund)+' 元，平台费 '+cash(fee)+' 元，推广费 '+cash(ad)+' 元，其他变动成本 '+cash(other)+' 元，经营贡献 '+cash(margin)+' 元（未扣固定成本、人工与税费）。交付异常 '+issues+'，待售后 '+service+'。'
  const details=fields.slice(3)+',经营贡献\n'+facts.sort().join('\n')
  const hash=createHash('sha256').update(day+'\n'+details).digest('hex')
  return {day,hash,brief,details,stats}
}
export function reportDir(team,room){
  const dir=path.join(team.exports,'巡店数据',room.id)
  fs.mkdirSync(dir,{recursive:true,mode:0o700})
  const template=path.join(dir,'空白模板.csv')
  if(!fs.existsSync(template))fs.writeFileSync(template,'\uFEFF'+fields+'\n',{mode:0o600})
  const help=path.join(dir,'填报说明.txt')
  if(!fs.existsSync(help))fs.writeFileSync(help,'复制空白模板为 经营日报.csv，UTF-8 保存。每天每个商品一行，编码以英文字母开头，如 DEMO01。仅同一自然日的汇总，日期为 YYYY-MM-DD。支付金额填扣退款前的实付，平台费、推广费及其他支出不要重复计入。按当日退款金额填写，数量必须是整数。没有填 0，未知请先核查。禁填顾客资料和订单号。开启后应用自动分析当天或昨天的报表，每个数据日期自动执行一次。更正当日数据后可在应用手动分析。',{mode:0o600})
  return dir
}
export function readDaily(team,room){
  const file=path.join(reportDir(team,room),'经营日报.csv')
  if(!fs.existsSync(file))return null
  const info=fs.lstatSync(file)
  if(!info.isFile()||info.size>60000)throw Error('请放入小于 60 KB 的普通 CSV 日报。')
  return parseDaily(fs.readFileSync(file,'utf8'))
}
export function inspectDaily(team,room,auto=true,now=new Date()){
  if(auto&&!room.watch)return
  if(room.rounds.some(r=>r.operation==='report'&&['working','reviewing','queued','planning'].includes(r.state)))return
  const data=readDaily(team,room)
  if(!data){
    if(!auto)throw Error('还没收到经营日报.csv，请先打开报表目录查看模板。')
    return '等待经营日报.csv'
  }
  const records=room.rounds.filter(r=>r.operation==='report')
  if(records.some(r=>r.digest===data.hash)){
    if(!auto)throw Error('此版本已处理，请查看群聊记录，失败可直接重试。')
    return data.day+' 已收件'
  }
  if(data.day>dateCN(now))throw Error('不能分析未来日期的报表。')
  if(auto&&data.day<dateCN(new Date(+now-86400000)))return '报表较早，手动分析或更新日期'
  if(auto&&records.some(r=>r.dataDay===data.day))return '当天报表有更新，可手动分析'
  team.act({type:'operate',room:room.id,kind:'report',daily:data})
  return data.day+' 已收件'
}
export function pollReports(team){
  for(const room of team.data.rooms.filter(r=>r.watch)){
    let next
    try{next=inspectDaily(team,room)}catch(e){next=e.message}
    if(next&&next!==room.intake){room.intake=next;team.save()}
  }
}
