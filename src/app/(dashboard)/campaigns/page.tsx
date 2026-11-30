"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import { SALES_TARGETS } from "@/lib/sales-targets";

interface Campaign {
 id:string;name:string;description:string|null;network:string;status:string;stats:string;settings:string;
 steps:{id:string;order:number;type:string;network:string;delayHours:number}[];
 campaignContacts:{id:string;contactId?:string;status?:string}[];
}
const networkLabels:Record<string,string>={linkedin:"LinkedIn",fiverr:"Fiverr",twitter:"Twitter",instagram:"Instagram",email:"Email",whatsapp:"WhatsApp",multi:"Multicanal",other:"Otro"};
const statusLabels:Record<string,string>={draft:"Borrador",paused:"Pausada",active:"Activa",completed:"Completada"};
const stepLabels:Record<string,string>={visit_profile:"Visitar perfil",connection_request:"Solicitud de conexión",message:"Mensaje preparado",follow:"Seguimiento",like:"Interacción",wait:"Esperar",condition:"Condición"};
function safeStats(raw:string){try{const v=JSON.parse(raw||"{}");return {sent:Number(v.sent)||0,replied:Number(v.replied)||0,converted:Number(v.converted)||0};}catch{return {sent:0,replied:0,converted:0};}}\nfunction campaignProduct(raw:string){try{const settings=JSON.parse(raw||"{}");return SALES_TARGETS.find(item=>item.id===settings.salesProduct)?.name||"Sin proyecto asignado";}catch{return "Proyecto sin clasificar";}}
export default function CampaignsPage(){
 const [campaigns,setCampaigns]=useState<Campaign[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState<string|null>(null);
 const [saving,setSaving]=useState<string|null>(null);
 const [notice,setNotice]=useState<string|null>(null);
 async function loadCampaigns(){
  setLoading(true);setError(null);
  try{
   const response=await fetch("/api/campaigns");
   const data=await response.json();
   if(!response.ok)throw new Error(data?.error||`No se pudieron cargar las campañas (HTTP ${response.status}).`);
   if(!Array.isArray(data?.campaigns))throw new Error("Respuesta de campañas no válida.");
   setCampaigns(data.campaigns);
  }catch(e){setError(e instanceof Error?e.message:"No se pudieron consultar tus campañas.");}
  finally{setLoading(false);}
 }
 useEffect(()=>{void loadCampaigns();},[]);
 async function pauseCampaign(campaign:Campaign){
  if(campaign.status!=="active")return;
  setSaving(campaign.id);setNotice(null);setError(null);
  try{
   const response=await fetch(`/api/campaigns/${encodeURIComponent(campaign.id)}`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({status:"paused"})});
   const data=await response.json();
   if(!response.ok||data?.id!==campaign.id||data.status!=="paused")throw new Error(data?.error||"La API no confirmó la pausa.");
   setCampaigns(items=>items.map(item=>item.id===campaign.id?data:item));
   setNotice("Campaña pausada. No se han enviado mensajes.");
  }catch(e){setError(e instanceof Error?e.message:"No se pudo pausar la campaña.");}
  finally{setSaving(null);}
 }
 return <div className="space-y-6">
  <header className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-indigo-600">Publicidad 360</p><h1 className="mt-1 text-2xl font-extrabold text-slate-900">Campañas</h1><p className="mt-1 text-sm text-slate-500">Borradores persistentes y seguimiento bajo tu cuenta · {campaigns.length} registros</p></div><Link href="/wizard" className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700">Nueva campaña</Link></header>
  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><strong>Modo seguro:</strong> las campañas se guardan como borradores. La activación, los envíos y las publicaciones externas están deshabilitados hasta terminar la revisión de permisos y canales.</div>
  {notice&&<p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
  {error&&<p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
  {loading?<div className="py-16 text-center text-sm text-slate-500">Cargando tus borradores…</div>:error?<div className="rounded-xl border border-slate-200 bg-white p-5"><button onClick={()=>void loadCampaigns()} className="rounded-lg border px-4 py-2 text-sm font-semibold">Reintentar</button></div>:campaigns.length===0?<div className="rounded-xl border border-slate-200 bg-white p-10 text-center"><h2 className="font-semibold text-slate-900">Todavía no tienes borradores</h2><p className="mt-2 text-sm text-slate-500">Puedes crear una campaña, vincularla a un contacto del CRM y guardarla sin activar envíos.</p><Link href="/wizard" className="mt-4 inline-block text-sm font-semibold text-indigo-700">Abrir asistente de campañas →</Link></div>:<div className="grid gap-4 xl:grid-cols-2">{campaigns.map(campaign=>{
   const stats=safeStats(campaign.stats);
   return <article key={campaign.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><h2 className="font-bold text-slate-900">{campaign.name}</h2>{campaign.description&&<p className="mt-1 text-xs text-slate-500">{campaign.description}</p>}<div className="mt-3 flex flex-wrap items-center gap-2"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">{statusLabels[campaign.status]||campaign.status}</span><span className="text-xs text-slate-500">{networkLabels[campaign.network]||campaign.network}</span><span className="text-xs text-slate-500">{campaign.steps?.length||0} pasos</span><span className="text-xs text-indigo-700">{campaignProduct(campaign.settings)}</span><span className="text-xs text-slate-500">{campaign.campaignContacts?.length||0} contactos vinculados</span></div></div>{campaign.status==="active"&&<button disabled={saving===campaign.id} onClick={()=>void pauseCampaign(campaign)} className="rounded-lg bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-900 disabled:opacity-50">{saving===campaign.id?"Pausando…":"Pausar campaña"}</button>}</div>
    <div className="mt-4 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4">{[{label:"Envíos",value:stats.sent},{label:"Respuestas",value:stats.replied},{label:"Conversiones",value:stats.converted}].map(s=><div key={s.label}><p className="text-lg font-bold tabular-nums text-slate-900">{s.value}</p><p className="text-[11px] text-slate-500">{s.label}</p></div>)}</div>
    {campaign.steps?.length>0&&<div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">{campaign.steps.map(step=><span key={step.id} className="rounded-md bg-indigo-50 px-2.5 py-1.5 text-[11px] text-indigo-800">{stepLabels[step.type]||step.type}</span>)}</div>}
   </article>;
  })}</div>}
 </div>;
}
