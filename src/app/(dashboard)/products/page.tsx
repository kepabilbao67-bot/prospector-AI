"use client";
import Link from "next/link";
import {SALES_TARGETS} from "@/lib/sales-targets";
export default function ProductsPage(){
 return <div className="space-y-6">
  <header className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-indigo-600">Cartera Kepa 360</p><h1 className="mt-1 text-2xl font-extrabold text-slate-900">Herramientas y proyectos</h1><p className="mt-1 text-sm text-slate-500">{SALES_TARGETS.length} soluciones catalogadas · precios no definidos aquí</p></div><Link href="/find-clients" className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white">Buscar clientes →</Link></header>
  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><strong>Catálogo de trabajo:</strong> estos nombres y propuestas proceden del inventario de proyectos. El estado indica si la herramienta está validada, en QA o pendiente; no es una promesa comercial de entrega. No se asignan precios ni plazos ficticios.</div>
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{SALES_TARGETS.map(item=><article key={item.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
   <div className="flex-1"><h2 className="font-bold text-slate-900">{item.name}</h2><p className="mt-2 text-sm leading-relaxed text-slate-600">{item.offer}</p><p className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-600"><strong>Cliente objetivo:</strong> {item.sector}</p></div>
   <div className="mt-4 border-t border-slate-100 pt-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Madurez</p><p className="mt-1 text-xs text-slate-700">{item.state}</p><Link href={"/find-clients?product="+encodeURIComponent(item.id)} className="mt-4 inline-flex text-sm font-semibold text-indigo-700">Buscar clientes para esta solución →</Link></div>
  </article>)}</div>
 </div>;
}
