import {BrowserRouter,Link,Route,Routes} from 'react-router-dom';
import Home from './pages/Home';
import Calendar from './pages/Calendar';
import Upload from './pages/Upload';
import Login from './pages/Login';
import Register from './pages/Register';
export default function App(){
 const user=JSON.parse(localStorage.getItem('user')||'null');
 const logout=()=>{localStorage.removeItem('token');localStorage.removeItem('user');location.href='/login'};
 return <BrowserRouter><header className="header"><div className="header-inner"><Link to="/" className="logo">SSWEEK</Link>
 <nav><Link to="/">홈</Link><Link to="/calendar">캘린더</Link><Link to="/upload">일정 후보 분석</Link>
 <a href="http://localhost:4000/admin-web/" target="_blank" rel="noreferrer">관리자 웹</a>
 {user?<button className="nav-button" onClick={logout}>로그아웃</button>:<Link to="/login">로그인</Link>}</nav></div></header>
 <main className="container"><Routes><Route path="/" element={<Home/>}/><Route path="/calendar" element={<Calendar/>}/><Route path="/upload" element={<Upload/>}/><Route path="/login" element={<Login/>}/><Route path="/register" element={<Register/>}/></Routes></main></BrowserRouter>
}
