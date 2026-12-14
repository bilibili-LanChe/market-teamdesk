function operations(){
 const r=state.current
 const queue=r.rounds.filter(t=>t.operation&&t.review==='pending'&&t.state==='done')
 const buttons=queue.slice(-4).reverse().map(t=>button('readDraft',esc(t.text.slice(0,28))+'…','right','review-link','data-id="'+t.id+'"')).join('')
 modal('自动经营',`<div class="panelbody op">
 <div class="opintro"><strong>当前群聊　${esc(r.title)}</strong><p>团队自动分工、检查并保存草稿。发布、回复顾客和资金操作均未授权，标记已阅不会触发执行。</p></div>
 ${queue.length?'<h3>待查看的草稿（'+queue.length+'）</h3>'+buttons:''}
 <h3>委派整套工作</h3>
 <select id="business"><option value="digital">数字产品首发　选品、试价、商品页、交付与售后</option><option value="product">商品上新　品牌、定价、图文、客服与审核</option><option value="growth">内容与推广　七天排期、首日成稿与广告测试</option><option value="support">客服与售后　案例分级、回复草稿与升级步骤</option><option value="launch">开店筹备　选品、供货、利润与试卖日程</option></select>
 <textarea id="goal" rows="3" maxlength="6000" placeholder="补充本轮目标、商品特点或脱敏案例，留空则使用店铺档案。"></textarea>
 <div class="row"><span class="helper">每轮会调用多位 Codex 成员</span><span class="flex"></span>${button('operate','开始筹备','star','primary')}</div>
 <div class="reportbox"><div class="row"><h3>数字店铺巡检</h3><span class="flex"></span><span id="inStatus">${esc(r.watch?r.intake||'等待报表':'已暂停')}</span></div>
 <p>尚未直连商家后台。打开报表目录，按模板放入脱敏的「经营日报.csv」。应用运行期间自动读取今天或昨天的新日报，每个数据日期自动分析一次。只在收到合格报表后调用 Codex。</p>
 <div class="actions">${button('intake','报表目录','folder','secondary')}${button('inspect','立即分析','reload','secondary')}${button('watch',r.watch?'暂停自动分析':'开启自动分析','','primary')}</div></div>
 </div>`)
}
function showOpStatus(){
 const r=state.current, pending=r.rounds.filter(t=>t.operation&&t.state==='done'&&t.review==='pending').length
 $('opCount').textContent=pending?pending+' 待看':r.watch?'已开启':''
 if($('inStatus'))$('inStatus').textContent=r.watch?r.intake||'等待报表':'已暂停'
}
