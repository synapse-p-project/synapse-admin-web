import {useEffect,useState} from 'react';
import {request} from '../api';
export default function Calendar(){
 const [events,setEvents]=useState([]),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 const [form,setForm]=useState({title:'',date:'',startTime:'14:00',endTime:'15:00',location:''});
 async function load(){try{setLoading(true);const r=await request('/events');setEvents(r.data||[]);setError('')}
 catch(e){setError(e.message)}finally{setLoading(false)}}
 useEffect(()=>{load()},[]);
 async function add(e){e.preventDefault();try{await request('/events',{method:'POST',body:JSON.stringify(form)});setForm({...form,title:'',location:''});await load()}
 catch(err){setError(err.message)}}
 async function remove(item){if(!window.confirm(`'${item.title}' 일정을 삭제할까요?`))return;
 try{await request(`/events/${item.id}`,{method:'DELETE'});await load()}catch(e){setError(e.message)}}
 return <section className="page"><span className="badge">CALENDAR</span><h2>내 일정</h2>
 <form onSubmit={add} className="result-card" style={{display:'grid',gap:12}}>
  <h3>일정 직접 등록</h3>
  <input required placeholder="일정 제목" value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/>
  <label>날짜 <input type="date" required value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/></label>
  <div style={{display:'flex',gap:10,flexWrap:'wrap'}}><label>시작 <input type="time" required value={form.startTime} onChange={e=>setForm({...form,startTime:e.target.value})}/></label><label>종료 <input type="time" required value={form.endTime} onChange={e=>setForm({...form,endTime:e.target.value})}/></label></div>
  <input placeholder="장소 (선택)" value={form.location} onChange={e=>setForm({...form,location:e.target.value})}/>
  <button type="submit" className="primary-button">일정 추가</button>
 </form>
 {error&&<div className="error">{error}</div>}
 {loading?<p>불러오는 중...</p>:events.length===0?<div className="empty">등록된 일정이 없습니다.</div>:<div className="schedule-list">{events.map(item=><article className="schedule-card" key={item.id}><div className="date">{item.date}</div><div><h3>{item.title}</h3><p>{item.startTime}~{item.endTime}{item.location?` · ${item.location}`:''}</p>{item.description&&<small>{item.description}</small>}</div><button type="button" onClick={()=>remove(item)}>삭제</button></article>)}</div>}
 </section>
}
