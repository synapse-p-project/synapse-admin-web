import {useState} from 'react';
import {request} from '../api';
export default function Upload(){
 const [text,setText]=useState(''),[result,setResult]=useState(null),[loading,setLoading]=useState(false),[message,setMessage]=useState('');
 async function analyze(){if(!text.trim()){setMessage('대화 내용을 먼저 입력해주세요.');return}
  setLoading(true);setMessage('');setResult(null);
  try{const data=await request('/analysis',{method:'POST',body:JSON.stringify({text})});setResult(data.result)}
  catch(e){setMessage(e.message)}finally{setLoading(false)}
 }
 async function save(){
  if(!result?.date||!result.startTime||!result.endTime){setMessage('등록하려면 날짜와 시작·종료 시간을 모두 확인해 주세요.');return}
  try{await request('/events',{method:'POST',body:JSON.stringify({title:result.title,date:result.date,startTime:result.startTime,endTime:result.endTime,location:result.location,description:result.description})});
   setMessage('일정이 저장되었습니다. 캘린더에서 확인하세요.')}catch(e){setMessage(e.message)}
 }
 function change(key,value){setResult(r=>({...r,[key]:value}))}
 return <section className="page"><span className="badge">RULE-BASED MVP</span><h2>대화에서 일정 후보 찾기</h2>
 <p className="muted">현재는 텍스트의 명시적 날짜와 시간을 규칙으로 분석합니다. 이미지 OCR과 외부 AI 모델은 아직 연결되지 않았습니다.</p>
 <textarea value={text} onChange={e=>setText(e.target.value)} placeholder="예: 2026년 11월 25일 오후 2시에 학교에서 회의"/>
 <button className="primary-button" onClick={analyze} disabled={loading}>{loading?'분석 중...':'일정 후보 분석'}</button>
 {message&&<p role="status">{message}</p>}
 {result&&<div className="result-card"><h3>분석된 일정 후보 (등록 전 확인)</h3>
 {result.needsReview&&<p className="muted">날짜 또는 시간이 불명확합니다. 반드시 확인해 주세요.</p>}
 <div className="result-grid">
  <label>제목<input value={result.title||''} onChange={e=>change('title',e.target.value)}/></label>
  <label>날짜<input type="date" value={result.date||''} onChange={e=>change('date',e.target.value)}/></label>
  <label>시작 시간<input type="time" value={result.startTime||''} onChange={e=>change('startTime',e.target.value)}/></label>
  <label>종료 시간<input type="time" value={result.endTime||''} onChange={e=>change('endTime',e.target.value)}/></label>
  <label>장소<input value={result.location||''} onChange={e=>change('location',e.target.value)}/></label>
 </div>
 <button className="primary-button" onClick={save}>확인 후 캘린더에 등록</button></div>}
 </section>
}
