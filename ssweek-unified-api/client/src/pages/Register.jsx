import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { request } from "../api";

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "", nickname: "" });
  const [error, setError] = useState("");

  const submit = async e => {
    e.preventDefault();

    try {
      await request("/auth/register", {
        method: "POST",
        body: JSON.stringify(form)
      });
      alert("회원가입이 완료되었습니다.");
      navigate("/login");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className="auth-card">
      <span className="badge">REGISTER</span>
      <h2>회원가입</h2>
      <form onSubmit={submit}>
        <input placeholder="닉네임" value={form.nickname} onChange={e => setForm({ ...form, nickname: e.target.value })} />
        <input type="email" placeholder="이메일" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
        <input type="password" placeholder="비밀번호" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
        {error && <div className="error">{error}</div>}
        <button className="primary-button">회원가입</button>
      </form>
      <p>이미 계정이 있나요? <Link to="/login">로그인</Link></p>
    </section>
  );
}
