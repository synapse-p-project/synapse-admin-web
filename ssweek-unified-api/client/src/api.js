// Shared contract with the Express server. Keep URLs under /api/v1.
export const API = import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1';
export async function request(path,options={}){
  const token=localStorage.getItem('token');
  const headers={...(options.body instanceof FormData?{}:{'Content-Type':'application/json'}),
    ...(token?{Authorization:`Bearer ${token}`}:{}),...(options.headers||{})};
  let response;
  try{response=await fetch(`${API}${path}`,{...options,headers})}
  catch{throw new Error('서버 연결에 실패했습니다. 서버 실행 여부를 확인해주세요.')}
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error?.message||data.message||'요청에 실패했습니다.');
  return data;
}
