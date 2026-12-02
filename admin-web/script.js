/* Admin API integration, no demo username/password or hard-coded log records. */
(() => {'use strict';
 const BASE='/api/v1/admin';
 const $=(id)=>document.getElementById(id);
 const state={token:sessionStorage.getItem('ssweekAdminToken'),page:1,size:20,total:0,view:'logs'};
 const set=(id,value)=>{const el=$(id);if(el)el.textContent=value??'—'};
 function showError(message){const el=$('globalError');el.textContent=message||'';el.hidden=!message}
 function loginMode(){state.token=null;sessionStorage.removeItem('ssweekAdminToken');$('loginPage').hidden=false;$('appPage').hidden=true;set('loginError','');}
 function appMode(user){$('loginPage').hidden=true;$('appPage').hidden=false;set('loggedInUser',`${user.username} · 관리자`);showView(state.view);}
 async function api(path,options={}){
   const h={'Content-Type':'application/json',...(state.token?{Authorization:`Bearer ${state.token}`}:{})};
   let response;
   try{response=await fetch(`${BASE}${path}`,{...options,headers:{...h,...options.headers}})}
   catch{throw new Error('서버에 연결할 수 없습니다. 서버 실행 상태를 확인해주세요.')}
   const json=await response.json().catch(()=>({}));
   if(!response.ok){if(response.status===401 && !path.includes('/auth/login'))loginMode();
     throw new Error(json?.error?.message||json?.message||(typeof json?.detail==='string'?json.detail:'')||`요청 실패 (${response.status})`)}
   return json;
 }
 $('loginForm').addEventListener('submit',async(e)=>{
   e.preventDefault();set('loginError','');
   try{
     const result=await api('/auth/login',{method:'POST',body:JSON.stringify({username:$('username').value,password:$('password').value})});
     state.token=result.token||result.data?.token;sessionStorage.setItem('ssweekAdminToken',state.token);
     $('password').value='';appMode(result.admin||result.data.admin);
   }catch(err){set('loginError',err.message)}
 });
 $('logoutButton').addEventListener('click',async()=>{
   try{await api('/auth/logout',{method:'POST'})}catch{}
   loginMode();
 });
 function showView(name){state.view=name;showError('');$('logsView').hidden=name!=='logs';$('analysisView').hidden=name!=='analysis';
   document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('nav-active',b.dataset.view===name));
   if(name==='logs')loadLogs();else loadAnalysis();}
 document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));
 const fmt=(s)=>s?new Date(s).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'—';
 function emptyRow(message){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=7;td.textContent=message;tr.append(td);return tr}
 async function loadLogs(){
   const body=$('logRows');body.replaceChildren(emptyRow('불러오는 중...'));
   $('detailPanel').hidden=true;showError('');
   try{
     const q=new URLSearchParams({page:String(state.page),size:String(state.size)});
     for(const key of ['targetType','status','logId']){const val=$(key).value.trim();if(val)q.set(key,val)}
     const data=await api(`/logs?${q}`);
     state.total=Number(data.total||0);
     set('logSummary',`총 ${state.total}건`);set('pageLabel',`${data.page} / ${Math.max(1,Math.ceil(state.total/state.size))}`);
     $('prevPage').disabled=state.page<=1;$('nextPage').disabled=state.page*state.size>=state.total;
     body.replaceChildren();
     if(!data.logs.length){body.append(emptyRow('해당하는 분석 로그가 없습니다.'));return}
     for(const log of data.logs){
       const tr=document.createElement('tr');
       for(const value of [log.logId,fmt(log.createdAt),log.targetType==='todo'?'할 일':log.targetType==='schedule'?'일정':'—',log.result,log.status,log.analysisVersion]){
         const td=document.createElement('td');td.textContent=value??'—';tr.append(td);
       }
       const td=document.createElement('td'),b=document.createElement('button');b.type='button';b.textContent='상세 보기';b.addEventListener('click',()=>loadDetail(log.logId));td.append(b);tr.append(td);body.append(tr);
     }
   }catch(e){body.replaceChildren(emptyRow('조회 실패'));showError(e.message)}
 }
 async function loadDetail(id){
   showError('');try{
     const log=await api(`/logs/${encodeURIComponent(id)}`);
     const fields={logId:'로그 ID',createdAt:'발생 시간',eventType:'이벤트',targetType:'대상 유형',result:'분석 결과',status:'처리 상태',analysisVersion:'분석 버전',processingTimeMs:'처리 시간(ms)',approvalStatus:'승인 상태',userRef:'사용자 참조',errorCode:'오류 코드',errorMessage:'오류 내용'};
     const dl=$('detailItems');dl.replaceChildren();
     for(const [key,label] of Object.entries(fields)){
       const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');
       dt.textContent=label;dd.textContent=key==='createdAt'?fmt(log[key]):(log[key]??'—');div.append(dt,dd);dl.append(div);
     }
     set('extracted',log.extracted?JSON.stringify(log.extracted,null,2):'저장된 추출 결과 없음');
     $('detailPanel').hidden=false;$('detailPanel').scrollIntoView({behavior:'smooth',block:'start'});
   }catch(e){showError(e.message)}
 }
 function fillDl(id,fields,obj){const dl=$(id);dl.replaceChildren();for(const [key,label] of Object.entries(fields)){
   const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=obj?.[key]??'—';div.append(dt,dd);dl.append(div);
 }}
 async function loadAnalysis(){showError('');$('rulesList').replaceChildren();
   try{
     const [active,evaluation,rules]=await Promise.all([api('/analysis/active'),api('/analysis/evaluation'),api('/rules')]);
     fillDl('activeFields',{name:'분석 이름',analysisType:'분석 방식',version:'버전',status:'상태',description:'설명'},active);
     const metrics=$('evaluationFields');metrics.replaceChildren();
     const fields={evaluationStatus:'평가 상태',macroF1:'전체 F1',scheduleF1:'일정 F1',todoF1:'할 일 F1',extractionAccuracy:'일정 추출 정확도',todoExtractionAccuracy:'할 일 추출 정확도'};
     for(const [key,label] of Object.entries(fields)){
       const item=document.createElement('div'),l=document.createElement('span'),v=document.createElement('strong');item.className='metric';l.textContent=label;
       const val=key==='evaluationStatus'?evaluation[key]:evaluation.metrics?.[key];v.textContent=val===null||val===undefined?'미측정':String(val);
       item.append(l,v);metrics.append(item);
     }
     const list=$('rulesList');if(!rules.rules.length){const p=document.createElement('p');p.className='muted';p.textContent='현재 서버에 등록된 규칙 메타데이터가 없습니다.';list.append(p)}
     for(const r of rules.rules){const row=document.createElement('div'),name=document.createElement('span'),btn=document.createElement('button');
       row.className='rule-item';name.textContent=`${r.name} · ${r.version}`;btn.textContent='상세';btn.addEventListener('click',async()=>{
         try{const full=await api(`/rules/${encodeURIComponent(r.ruleId)}`);window.alert(`${full.name}\n키워드: ${(full.keywords||[]).join(', ')||'없음'}`)}catch(e){showError(e.message)}
       });row.append(name,btn);list.append(row)}
   }catch(e){showError(e.message)}
 }
 $('filters').addEventListener('submit',e=>{e.preventDefault();state.page=1;loadLogs()});
 $('refreshLogs').addEventListener('click',loadLogs);
 $('closeDetail').addEventListener('click',()=>$('detailPanel').hidden=true);
 $('prevPage').addEventListener('click',()=>{if(state.page>1){state.page--;loadLogs()}});
 $('nextPage').addEventListener('click',()=>{if(state.page*state.size<state.total){state.page++;loadLogs()}});
 $('refreshAnalysis').addEventListener('click',loadAnalysis);
 if(state.token)api('/auth/me').then(r=>appMode(r.data||r)).catch(()=>loginMode());
 else loginMode();
})();
