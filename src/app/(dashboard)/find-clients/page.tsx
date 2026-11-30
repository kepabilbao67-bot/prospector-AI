"use client";
import {useEffect,useState,type FormEvent} from "react";
import Link from "next/link";
import {SALES_TARGETS,isSalesTargetId} from "@/lib/sales-targets";
const cities=["Bilbao","Barakaldo","Getxo","Durango","Portugalete","Santurtzi","Basauri","Galdakao","Leioa","Sestao","Erandio","Balmaseda","Mungia","Gernika-Lumo","Bermeo","Amorebieta-Etxano","Bizkaia","Álava","Gipuzkoa","Cantabria","La Rioja","Navarra","Madrid","Toda España"];
export default function FindClientsPage(){
 const [target,setTarget]=useState("general"),[sector,setSector]=useState("empresas"),[city,setCity]=useState("Bilbao"),[size,setSize]=useState("any"),[need,setNeed]=useState("digitalización automatización CRM"),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const selected=SALES_TARGETS.find(t=>t.id===target)||SALES_TARGETS[0];
 useEffect(()=>{
  const requested=new URLSearchParams(window.location.search).get("product");
  if(requested&&isSalesTargetId(requested))choose(requested);
  // Read only once on initial navigation; user changes remain under manual control.
 },[]);
 function choose(id:string){setTarget(id);const item=SALES_TARGETS.find(t=>t.id===id);if(item){setSector(item.sector);setNeed(item.need);}}
 const sizeLabel=size==="solo"?"autónomos o empresa unipersonal":size==="micro"?"microempresas de 2 a 9 empleados":size==="small"?"empresas de 10 a 49 empleados":size==="medium"?"empresas de 50 a 249 empleados":size==="large"?"empresas de 250 o más empleados":"";
 const query=[sector,need,sizeLabel,city].filter(Boolean).join(" ");
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const form=e.currentTarget,fd=new FormData(form);setBusy(true);setMessage("");
  try{
   const response=await fetch("/api/contacts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({firstName:fd.get("name"),company:fd.get("name"),email:fd.get("email"),phone:fd.get("phone"),profileUrl:fd.get("source"),network:fd.get("network"),salesProduct:target,salesFilters:{city,sector,size,need},notes:["Proyecto: "+selected.name,"Propuesta: "+selected.offer,"Sector buscado: "+sector,"Zona: "+city,"Tamaño orientativo: "+size,"Necesidad a verificar: "+need,"Siguiente acción: "+fd.get("nextAction")].join("\n")})});
   const data=await response.json();if(!response.ok||!data?.id)throw new Error([data?.error,data?.duplicate?.name?"Ficha existente: "+data.duplicate.name:null].filter(Boolean).join(" " )||"El servidor no confirmó el guardado.");
   setMessage("Oportunidad guardada en el CRM y clasificada para "+selected.name+".");form.reset();
  }catch(err){setMessage(err instanceof Error?err.message:"No se pudo guardar.");}finally{setBusy(false);}
 }
 return <div className="mx-auto max-w-5xl space-y-6">
  <header><p className="text-xs font-bold uppercase tracking-widest text-indigo-600">Prospector IA 360 · Ventas</p><h1 className="mt-2 text-3xl font-extrabold text-slate-900">Encontrar clientes para cada proyecto</h1><p className="mt-2 text-sm text-slate-600">Define el producto, tipo de empresa, zona y necesidad que quieres resolver.</p></header>
  <section className="space-y-5 rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm">
   <h2 className="text-lg font-bold">1. Filtros de prospección</h2>
   <div className="flex justify-end"><button type="button" onClick={()=>{setTarget("general");setSector("pymes y empresas");setCity("Bilbao");setSize("any");setNeed("digitalización automatización CRM");}} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50">Restablecer búsqueda</button></div>
   <div className="grid gap-4 md:grid-cols-2">
    <label className="text-sm font-semibold">Producto o proyecto<select value={target} onChange={e=>choose(e.target.value)} className="mt-2 w-full rounded-lg border p-3">{SALES_TARGETS.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
    <label className="text-sm font-semibold">Localidad / provincia<input list="prospector-locations" value={city} onChange={e=>setCity(e.target.value)} placeholder="Escribe cualquier municipio o provincia" className="mt-2 w-full rounded-lg border p-3"/><datalist id="prospector-locations">{cities.map(x=><option key={x} value={x}/>)}</datalist></label>
    <label className="text-sm font-semibold">Sector / actividad<input value={sector} onChange={e=>setSector(e.target.value)} className="mt-2 w-full rounded-lg border p-3"/></label>
    <label className="text-sm font-semibold">Tamaño objetivo<select value={size} onChange={e=>setSize(e.target.value)} className="mt-2 w-full rounded-lg border p-3"><option value="any">Cualquier tamaño</option><option value="solo">Autónomo / 1 persona</option><option value="micro">Microempresa · 2–9 empleados</option><option value="small">Pequeña · 10–49 empleados</option><option value="medium">Mediana · 50–249 empleados</option><option value="large">Grande · 250 o más empleados</option></select></label>
   </div>
   <label className="block text-sm font-semibold">Necesidad / problema<input value={need} onChange={e=>setNeed(e.target.value)} className="mt-2 w-full rounded-lg border p-3"/></label>
   <div className="rounded-xl bg-indigo-50 p-4 text-sm text-indigo-950"><p><strong>Qué ofrecer:</strong> {selected.offer}</p><p className="mt-2 text-xs"><strong>Madurez del producto:</strong> {selected.state}</p></div>
   <p className="break-words text-xs text-slate-500"><strong>Consulta a buscar:</strong> {query}</p>
   <div className="flex flex-wrap gap-3"><a target="_blank" rel="noopener noreferrer" href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(query)} className="rounded-lg bg-indigo-700 px-4 py-3 text-sm font-semibold text-white">Buscar en Maps ↗</a><a target="_blank" rel="noopener noreferrer" href={"https://www.linkedin.com/search/results/companies/?keywords="+encodeURIComponent(query)} className="rounded-lg border px-4 py-3 text-sm font-semibold">Buscar en LinkedIn ↗</a><a target="_blank" rel="noopener noreferrer" href={"https://www.google.com/search?q="+encodeURIComponent(query+" contacto empresa")} className="rounded-lg border px-4 py-3 text-sm font-semibold">Buscar en Google ↗</a></div>
   <p className="text-xs text-amber-800">Los enlaces realizan búsquedas externas. Tamaño y necesidad son criterios orientativos y deben confirmarse en la ficha de cada empresa; todavía no hay importación automática ni radio geográfico real.</p>
  </section>
  <form onSubmit={save} className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm">
   <h2 className="text-lg font-bold">2. Guardar empresa verificada en CRM</h2>
   <label className="block text-sm">Nombre de empresa<input name="name" required maxLength={120} className="mt-1 block w-full rounded-lg border p-3"/></label>
   <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm">Correo público (opcional)<input name="email" type="email" className="mt-1 block w-full rounded-lg border p-3"/></label><label className="text-sm">Teléfono público (opcional)<input name="phone" type="tel" className="mt-1 block w-full rounded-lg border p-3"/></label></div>
   <label className="block text-sm">Web o ficha de origen<input name="source" required type="url" placeholder="https://" className="mt-1 block w-full rounded-lg border p-3"/></label>
   <label className="block text-sm">Origen<select name="network" className="mt-1 block w-full rounded-lg border p-3"><option value="other">Maps / Web</option><option value="linkedin">LinkedIn</option></select></label>
   <label className="block text-sm">Siguiente acción<textarea name="nextAction" required placeholder="Revisar web y solicitar una reunión" className="mt-1 block w-full rounded-lg border p-3"/></label>
   <button disabled={busy} className="rounded-lg bg-cyan-700 px-5 py-3 font-semibold text-white disabled:opacity-50">{busy?"Guardando…":"Guardar oportunidad clasificada"}</button>
   {message&&<p role="status" className="text-sm">{message}</p>}
   <Link href="/contacts" className="block text-sm font-semibold text-indigo-700">Abrir CRM y filtrar por proyecto →</Link>
  </form>
 </div>;
}
