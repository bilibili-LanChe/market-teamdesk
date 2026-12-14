const paths={
plus:'M12 5v14M5 12h14',team:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 .01 0M22 21v-2a4 4 0 0 0-3-3.87M16 3.1a4 4 0 0 1 0 7.8',
store:'M4 10v10h16V10M2 9l2-6h16l2 6M2 9q0 6 5 2 3 3 5 0 3 3 5 0 5 4 5-2M9 20v-5h6v5',
folder:'M3 19V5a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1ZM3 10h18',
chat:'M21 12a9 8.5 0 0 1-12.6 7.8L3 21l1.3-5A9 8.5 0 1 1 21 12Z',
help:'M12 22a10 10 0 1 0-.01 0M9.2 9a3 3 0 1 1 4.6 2.6Q12 12.5 12 14m0 3h.01',
right:'m9 6 6 6-6 6',down:'m6 9 6 6 6-6',up:'M12 20V4m-7 7 7-7 7 7',arrow:'M5 12h14m-6-6 6 6-6 6',
clip:'m20 11-8.6 8.6a5.6 5.6 0 0 1-8-8l9-9a4 4 0 0 1 5.6 5.7l-9 9a2.1 2.1 0 1 1-3-3l8.8-8.8',
at:'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm0-4v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-5 8.66',
globe:'M12 22a10 10 0 1 0-.01 0M2 12h20M12 2q8 10 0 20-8-10 0-20Z',
image:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm-2 14 6-6 5 5 3-3 4 4M15 9a1.4 1.4 0 1 1 .01 0',
pen:'m4 15 12-12q1-1 2 0l3 3q1 1 0 2L9 20l-6 1zM14 5l5 5',
flag:'M5 22V3q4-2 8 0t8 0v11q-4 2-8 0t-8 0',
palette:'M20 13q4-3 0-8C12-2 1 3 2 13a10 10 0 0 0 10 9q5 0 3-4-2-4 2-4zM7 11h.25M10 7h.25M15 7.5h.25M8 15h.25',
speaker:'M14 6 21 3v16l-7-3-10-2q-3-3 0-6zM7 15l2 6h4l-2-6M14 6v10',
close:'M6 6l12 12M6 18 18 6',check:'M4 12l5 5L20 6',copy:'M9 9h12v12H9zM15 5V3H3v12h2',
stop:'M6 6h12v12H6z',reload:'M3 4v6h6M3 10a9 9 0 1 1 1 7',star:'m12 2 2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6Z',
box:'M12 2 2 7v10l10 5 10-5V7zM2 7l10 5 10-5M12 12v10M7 4.5l10 5'
}
function ico(name,size=18){return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`}
const mark=`<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="18" fill="#6555ED"/><path fill="white" d="M13 24q0-4 5-4h28q5 0 5 4l2 20q0 5-5 5H30l-11 6v-6h-3q-5 0-5-5z"/><path d="M23 22v-3a9 9 0 0 1 18 0v3M24 35q8 10 16 0" stroke-width="3.7" stroke-linecap="round" stroke="#6555ED" fill="none"/><path d="M23 19a9 9 0 0 1 18 0" stroke="#fff" fill="none" stroke-width="3.5"/></svg>`
const colors=[['#DAD6FF','#6654EC'],['#FFDFBE','#EC8952'],['#BEEAD9','#388D85'],['#C6E2FE','#507CCF'],['#FBD6D4','#D76471'],['#FFE6A4','#D98E31'],['#F8CFE3','#DB629E'],['#C3E8FA','#448DCD']]
function avatar(i,size=36){
  const [bg,shirt]=colors[i%colors.length],style=[0,1,2,3,4,5,4,5,1,2,3,0,5,4,2,1,3][i]??i%6
  const hair=['#282440','#633D36','#262732','#492E38','#242139','#8D5140'][style]
  const face=['#FFD7B5','#FFE0C5','#D8956B','#F4B082','#FFE0BF','#FAC094'][style]
  const glasses=style===0||style===3
  const bangs=[
    'M16 29Q10 12 28 10Q39 5 47 17L51 16Q51 22 46 30L42 22Q30 24 24 19L20 29Z',
    'M16 35Q9 14 26 11Q42 5 49 25L47 38L43 27L32 19Q29 26 21 27L18 37Z',
    'M15 30C9 27 11 20 15 19Q13 9 23 11Q27 4 34 9Q43 4 46 14Q56 18 48 28L45 33L42 21Q34 24 23 20L19 31Z',
    'M16 31Q10 19 18 16Q24 5 37 10Q46 8 49 17Q51 27 46 32L42 21Q36 21 31 17L22 22L19 31Z',
    'M15 30Q10 11 29 10Q47 6 50 29L46 36L42 24L40 27L35 19L35 26L21 25L18 36Z',
    'M15 32Q7 15 22 12Q35 4 46 17Q51 18 48 32L45 29L40 19Q34 26 21 23L18 32Z'
  ][style]
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 64 64" class="avatar">
  <rect width="64" height="64" fill="${bg}"/>
  ${[1,4].includes(style)?`<path fill="${hair}" d="M13 31Q11 11 31 10Q51 9 51 32L56 53H8Z"/>`:''}
  ${style===4?`<circle fill="${hair}" cx="34" cy="11" r="10"/>`:''}
  <path fill="${shirt}" d="M7 68Q9 48 31 48Q55 48 57 68Z"/><path fill="#fff" opacity=".93" d="M21 50L32 61 43 50Z"/>
  <rect x="26" y="40" width="12" height="14" rx="6" fill="${face}"/>
  <g fill="${face}"><circle cx="17" cy="33" r="4"/><circle cx="47" cy="33" r="4"/><rect x="17" y="13" width="30" height="35" rx="15"/></g>
  <path d="${bangs}" fill="${hair}"/>
  <g fill="#302431"><ellipse cx="25.6" cy="32" rx="1.35" ry="2"/><ellipse cx="38.6" cy="32" rx="1.35" ry="2"/></g>
  <path d="M28.7 39Q32 42.5 35.4 39" fill="none" stroke="#833E36" stroke-width="1.65" stroke-linecap="round"/>
  <g fill="#F07B70" opacity=".5"><ellipse cx="22.6" cy="36.7" rx="2.7" ry="1.45"/><ellipse cx="41.6" cy="36.7" rx="2.7" ry="1.45"/></g>
  ${glasses?'<g fill="none" stroke="#2C2440" stroke-width="1.65"><circle cx="25" cy="32.2" r="5.3"/><circle cx="39" cy="32.2" r="5.3"/><path d="M30 32h4"/></g>':''}
  ${style===1||style===4?'<circle cx="16" cy="37" r="1.8" fill="#fff"/><circle cx="48" cy="37" r="1.8" fill="#fff"/>':''}
  </svg>`
}
function portrait(){
 return `<div class="portrait">
 <svg class="orbit" viewBox="0 0 400 114"><path d="M55 81Q-3 32 62 48T139 40M276 28Q354 73 370 22" fill="none" stroke="#BCB5F8" stroke-width="1.7" stroke-dasharray="4 5"/>
 <path d="m349 17 34-9-18 29-3-13z" fill="#A39BFF"/><path d="m361 24 22-16-21 21" fill="#7666E9"/>
 <g fill="#F6B449"><path d="m123 2 3 9 9 3-9 3-3 9-3-9-9-3 9-3Z"/><circle cx="341" cy="77" r="3.5"/></g>
 <path d="m65 21 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#9389F8"/><circle cx="266" cy="10" r="4" fill="#BDB2FF"/></svg>
 ${[2,6,0,1,7].map((i,n)=>`<span class="person p${n}">${avatar(i,[57,70,86,70,57][n])}</span>`).join('')}
 </div>`
}
