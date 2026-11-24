/* SVG 원본을 그대로 표시하고 투명한 클릭 영역으로 화면 이동을 연결합니다. */
(()=>{'use strict';
const svgFiles=["01_관리자_로그인.svg", "02_분석_로그_목록.svg", "03_로그_상세_보기.svg", "04_AI_모델_규칙_관리.svg", "05_규칙_상세_보기.svg"];
const logData=[
{id:'LOG-001',at:'2026-11-08 10:20',type:'처리',result:'일정 후보',status:'성공',ms:'120ms',version:'rule-v1',extracted:'날짜: 11/09, 시간: 15:00, 장소: 도서관',approval:'미확정',error:'없음'},
{id:'LOG-002',at:'2026-11-08 10:22',type:'처리',result:'일정 아님',status:'성공',ms:'85ms',version:'rule-v1',extracted:'없음',approval:'해당 없음',error:'없음'},
{id:'LOG-003',at:'2026-11-08 10:25',type:'오류',result:'분석 실패',status:'실패',ms:'2000ms',version:'rule-v1',extracted:'없음',approval:'해당 없음',error:'DEMO_TIMEOUT'},
{id:'LOG-004',at:'2026-11-08 10:30',type:'오류',result:'추출값 누락',status:'실패',ms:'300ms',version:'rule-v1',extracted:'시간 미확인',approval:'미확정',error:'DEMO_MISSING_FIELD'}];
let page=0,selectedLog=logData[0];
const viewport=document.querySelector('.viewport');
const art=document.querySelector('.page-art');
function hit(x,y,w,h,label,fn){const b=document.createElement('button');b.type='button';b.className='hotspot';b.setAttribute('aria-label',label);Object.assign(b.style,{left:x/1440*100+'%',top:y/900*100+'%',width:w/1440*100+'%',height:h/900*100+'%'});b.addEventListener('click',fn);viewport.appendChild(b)}
const loginForm=document.getElementById('loginForm');
const username=document.getElementById('username');
const password=document.getElementById('password');
const loginError=document.getElementById('loginError');
loginForm.addEventListener('submit',e=>{
 e.preventDefault();
 if(username.value.trim()==='admin' && password.value==='demo1234'){
   loginError.textContent=''; password.value=''; go(1);
 }else{
   loginError.textContent='아이디 또는 비밀번호를 확인하세요.';
 }
});
function go(n){page=n;art.src=svgFiles[n];art.alt=['관리자 로그인','분석 로그 목록','로그 상세 보기','AI 모델·규칙 관리','규칙 상세 보기'][n];viewport.querySelectorAll('.hotspot').forEach(e=>e.remove());loginForm.hidden=n!==0;if(n===0){username.value='';password.value='';loginError.textContent='';return;}

 hit(18,115,190,48,'로그 확인',()=>go(1));hit(18,173,190,50,'AI 모델·규칙 관리',()=>go(3));hit(1320,27,105,55,'로그아웃',()=>go(0));
 if(n===1||n===2){hit(975,147,74,50,'검색',()=>alert('원본 SVG는 고정된 예시 데이터입니다. 실제 검색은 별도 구현이 필요합니다.'));hit(1062,147,130,50,'새로고침',()=>go(1));
 if(n===1){[0,1,2,3].forEach((i)=>hit(1180,337+i*51,110,44,logData[i].id+' 상세 보기',()=>{selectedLog=logData[i];go(2);if(i!==0)alert('SVG 원본은 LOG-001 상세 화면으로 고정되어 있습니다. 선택한 '+selectedLog.id+'의 데이터로 화면을 바꾸려면 SVG를 변경해야 합니다.') }));}
 if(n===2){[0,1].forEach((i)=>hit(1180,338+i*53,110,45,'로그 상세 보기',()=>{selectedLog=logData[i];go(2)}));hit(1130,517,260,55,'Excel 다운로드 (제안)',downloadLog);}
 }
 if(n===3||n===4){[0,1].forEach((i)=>hit(1180,n===3?484+i*42:470+i*44,110,45,'규칙 상세 보기',()=>go(4)));if(n===3){hit(1275,145,140,50,'새로고침',()=>alert('실제 API는 아직 연결되지 않았습니다.'));hit(1160,606,255,48,'평가 결과 새로고침',()=>alert('실제 평가 결과 API는 아직 연결되지 않았습니다.'))}}
}
function downloadLog(){const d=selectedLog;const lines=[['항목','값'],['로그 ID',d.id],['발생 시각',d.at],['유형',d.type],['분석 결과',d.result],['처리 상태',d.status],['처리 시간',d.ms],['버전',d.version],['추출값',d.extracted],['승인 상태',d.approval],['오류 코드',d.error],[],['처리 이력','실제 처리 이력 데이터 미연동']];const csv='\uFEFF'+lines.map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=d.id+'_분석로그.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
go(0);
})();