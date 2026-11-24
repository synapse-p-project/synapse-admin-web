import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { request } from "../api";

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const login = async e => {
    e.preventDefault();

    try {
      const data = await request("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password })
      });

      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      navigate("/");
      location.reload();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className="auth-card">
      <span className="badge">LOGIN</span>
      <h2>로그인</h2>
      <form onSubmit={login}>
        <input type="email" placeholder="이메일" value={email} onChange={e => setEmail(e.target.value)} />
        <input type="password" placeholder="비밀번호" value={password} onChange={e => setPassword(e.target.value)} />
        {error && <div className="error">{error}</div>}
        <button className="primary-button">로그인</button>
      </form>
      <p>계정이 없나요? <Link to="/register">회원가입</Link></p>
    </section>
  );
}
