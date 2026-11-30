"use client";
import {Suspense,useEffect,useState,type FormEvent} from "react";
import {useRouter,useSearchParams} from "next/navigation";
type Health={status:string;reason?:string|null;database:{configured:boolean;reachable:boolean};auth:{providerSetting:string;implementation:string;compatible:boolean}};
function LoginForm(){
 const router=useRouter(),params=useSearchParams(),from=params.get("from")||"/";
 const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[error,setError]=useState(""),[loading,setLoading]=useState(false),[health,setHealth]=useState<Health|null>(null),[healthLoading,setHealthLoading]=useState(true);\n useEffect(()=>{let active=true;fetch("/api/health",{cache:"no-store"}).then(async response=>{const data=await response.json();if(active)setHealth(data as Health);}).catch(()=>{if(active)setHealth({status:"blocked",reason:"health_unavailable",database:{configured:false,reachable:false},auth:{providerSetting:"unknown",implementation:"unknown",compatible:false}});}).finally(()=>{if(active)setHealthLoading(false);});return()=>{active=false;};},[]);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setError("");setLoading(true);
  try{
   const response=await fetch("/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({email,password})});
   if(!response.ok)throw new Error(response.status===401?"Credenciales inválidas":"Servicio de autenticación no disponible");
   const result=await response.json();if(result?.ok!==true)throw new Error("No se pudo verificar el acceso");
   // Limit navigation to a relative, local pathname. Reject URL schemes, backslashes and auth loops.
   const safe=from.startsWith("/")&&!from.startsWith("//")&&!from.includes("\\")&&!from.includes("\r")&&!from.includes("\n")&&!from.startsWith("/login")?from:"/";
   router.replace(safe);router.refresh();
  }catch(e){setError(e instanceof Error?e.message:"Error de conexión");setLoading(false);}
 }
 return <form onSubmit={submit} className="space-y-4">\n  {healthLoading&&<p role="status" className="rounded-lg border border-slate-700 bg-slate-800 p-3 text-xs text-slate-300">Comprobando la conexión segura y la base de datos…</p>}\n  {!healthLoading&&health?.status!=="ready"&&<div role="alert" className="space-y-1 rounded-lg border border-amber-700 bg-amber-950/60 p-3 text-sm text-amber-100"><p className="font-bold">Acceso temporalmente bloqueado: el servidor no está preparado.</p><p className="text-xs text-amber-200">{health?.reason==="auth_provider_mismatch"?"La autenticación configurada no coincide con el proveedor que usa esta versión.":health?.reason==="database_unreachable"?"La base de datos está configurada, pero el servidor no consigue conectar.": "Falta una base de datos persistente configurada para esta versión de pruebas."} No es un error de tu contraseña. No envíes el formulario hasta que se resuelva.</p></div>}
  {error&&<p role="alert" className="rounded-lg border border-rose-700 bg-rose-950 p-3 text-sm text-rose-200">{error}</p>}
  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-300">Correo del operador<input className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm text-white" type="email" required autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)}/></label>
  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-300">Contraseña<input className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm text-white" type="password" required autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
  <button disabled={loading||healthLoading||health?.status!=="ready"} className="w-full rounded-lg bg-indigo-600 p-3 text-sm font-bold text-white disabled:opacity-50">{healthLoading?"Comprobando servidor…":loading?"Verificando sesión…":health?.status==="ready"?"Iniciar sesión segura":"Acceso bloqueado por configuración"}</button>
 </form>;
}
export default function LoginPage(){
 return <main className="flex min-h-screen items-center justify-center bg-slate-950 p-5 text-white"><section className="w-full max-w-md space-y-6 rounded-2xl border border-slate-800 bg-slate-900 p-7 shadow-2xl">
  <div className="border-b border-slate-700 pb-5"><p className="text-xs font-bold uppercase tracking-widest text-indigo-400">Prospector IA 360 + Publicidad 360</p><h1 className="mt-3 text-2xl font-extrabold">Acceso protegido</h1><p className="mt-2 text-sm text-slate-400">Solo usuarios existentes. Sesión firmada en cookie HttpOnly; acceso a datos sujeto a autorización del servidor.</p></div>
  <Suspense fallback={<p className="text-sm text-slate-400">Cargando formulario…</p>}><LoginForm/></Suspense>
  <p className="border-t border-slate-700 pt-4 text-xs text-slate-500">Protección por defecto · No existe registro público</p>
 </section></main>;
}
