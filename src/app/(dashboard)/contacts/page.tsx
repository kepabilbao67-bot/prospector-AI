"use client";

import { useEffect, useState } from "react";
import { SALES_TARGETS, productTag, salesFilterTag } from "@/lib/sales-targets";

interface Contact {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  company: string | null;
  jobTitle: string | null;
  network: string;
  tags: string;
  notes: string | null;
  phone: string | null;
  profileUrl: string | null;
  status: string;
  score: number;
}

const networkLabels: Record<string, string> = {
  linkedin: "LinkedIn", fiverr: "Fiverr", twitter: "Twitter", instagram: "Instagram",
  email: "Email", whatsapp: "WhatsApp", tiktok: "TikTok", facebook: "Facebook", other: "Otro",
};

const statusLabels: Record<string, string> = {
  new: "Nuevo", contacted: "Contactado", replied: "Respondido",
  qualified: "Calificado", converted: "Convertido", lost: "Perdido",
};

function salesProductId(tags: string) {
  try {
    const values: unknown = JSON.parse(tags);
    if (!Array.isArray(values)) return "";
    return SALES_TARGETS.find(item => values.includes(productTag(item.id)))?.id || "";
  } catch { return ""; }
}

function salesTagValue(tags: string, key: string) {
  try {
    const values: unknown = JSON.parse(tags);
    if (!Array.isArray(values)) return "";
    const tag = values.find((item): item is string => typeof item === "string" && item.startsWith(key + ":"));
    return tag ? tag.slice(key.length + 1).replace(/-/g," ") : "";
  } catch { return ""; }
}

function salesProductLabel(tags: string) {
  try {
    const values: unknown = JSON.parse(tags);
    if (!Array.isArray(values)) return "Sin proyecto asignado";
    const match = SALES_TARGETS.find(item => values.includes(productTag(item.id)));
    return match?.name || "Sin proyecto asignado";
  } catch { return "Proyecto sin clasificar"; }
}

function salesFilterSummary(tags: string) {
  try {
    const values: unknown = JSON.parse(tags);
    if (!Array.isArray(values)) return "";
    const keys = ["city","sector","size","need"];
    const labels: Record<string,string> = {city:"Zona",sector:"Sector",size:"Tamaño",need:"Necesidad"};
    return values.filter((tag):tag is string=>typeof tag==="string").flatMap(tag=>{
      const key=keys.find(k=>tag.startsWith(k+":"));
      if(!key)return [];
      const value=tag.slice(key.length+1).replace(/-/g," ");
      return [labels[key]+": "+value];
    }).join(" · ");
  } catch { return ""; }
}

export default function ContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [total, setTotal] = useState(0);
  const [page,setPage] = useState(1);
  const [totalPages,setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [detailSaving, setDetailSaving] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailSaved, setDetailSaved] = useState<string | null>(null);
  const [draftSaving, setDraftSaving] = useState(false);
  const [draftMessage, setDraftMessage] = useState<string | null>(null);
  const [filters, setFilters] = useState({ network: "all", status: "all", search: "", product: "all", city: "all", sector: "", size: "all", need: "" });
  const [showAdd, setShowAdd] = useState(false);
  const [selected, setSelected] = useState<Contact | null>(null);
  const [aiScore, setAiScore] = useState<{ score: number; reasons: string[]; recommendation: string } | null>(null);

  async function loadContacts() {
    setLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams();
      if (filters.product !== "all") params.set("product", filters.product);
      if (filters.city !== "all") params.set("city", salesFilterTag("city", filters.city).slice(5));
      if (filters.sector.trim()) params.set("sector", salesFilterTag("sector", filters.sector).slice(7));
      if (filters.size !== "all") params.set("size", filters.size);
      if (filters.need.trim()) params.set("need", salesFilterTag("need", filters.need).slice(5));
      if (filters.network !== "all") params.set("network", filters.network);
      if (filters.status !== "all") params.set("status", filters.status);
      if (filters.search) params.set("search", filters.search);
      params.set("page",String(page));
      const res = await fetch(`/api/contacts?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `No se pudo consultar el CRM (HTTP ${res.status}).`);
      if (!Array.isArray(data?.contacts)) throw new Error("La respuesta del CRM no tiene un formato válido.");
      setContacts(data.contacts);
      setTotal(typeof data.total === "number" ? data.total : data.contacts.length);
      setTotalPages(typeof data.totalPages === "number" ? data.totalPages : 1);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "No se pudo cargar el CRM.");
    } finally { setLoading(false); }
  }

  useEffect(() => { setPage(1); }, [filters]);
  useEffect(() => { loadContacts(); }, [filters,page]);

  async function scoreContact(contact: Contact) {
    try {
      const res = await fetch("/api/ai", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "score_lead", contact: { firstName: contact.firstName, lastName: contact.lastName, company: contact.company, jobTitle: contact.jobTitle, network: contact.network, status: contact.status } }),
      });
      setAiScore(await res.json());
    } catch { setAiScore(null); }
  }

  async function saveContactDetails(formData: FormData) {
    if (!selected || detailSaving) return;
    setDetailSaving(true); setDetailError(null); setDetailSaved(null);
    const expectedProduct = String(formData.get("salesProduct") || "");
    try {
      const response = await fetch("/api/contacts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selected.id,
          status: formData.get("status"),
          notes: formData.get("notes"),
          salesProduct: expectedProduct || null,
          salesFilters: {
            city: formData.get("city"),
            sector: formData.get("sector"),
            size: formData.get("size"),
            need: formData.get("need"),
          },
        }),
      });
      const saved = await response.json();
      if (!response.ok || saved?.id !== selected.id || typeof saved.tags !== "string") {
        throw new Error(saved?.error || "El servidor no confirmó los cambios.");
      }
      setSelected(saved);
      setContacts(items => items.map(item => item.id === saved.id ? saved : item));
      setDetailSaved("Ficha, proyecto y seguimiento guardados.");
    } catch (error) {
      setDetailError(error instanceof Error ? error.message : "No se pudo guardar la ficha.");
    } finally { setDetailSaving(false); }
  }

  async function createDraftCampaignForContact() {
    if (!selected || draftSaving) return;
    setDraftSaving(true); setDraftMessage(null);
    try {
      const company = selected.company || [selected.firstName, selected.lastName].filter(Boolean).join(" ");
      const response = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: ("Seguimiento · " + company).slice(0,200),
          description: "Borrador comercial vinculado desde el CRM. Completar propuesta y secuencia antes de cualquier activación.",
          network: ["linkedin","fiverr","instagram","twitter","facebook","email","whatsapp","tiktok"].includes(selected.network) ? selected.network : "multi",
          contactId: selected.id,
          settings: { source: "CRM", manualDraft: true },
          steps: [],
        }),
      });
      const result = await response.json();
      if (!response.ok || !result?.id || result.status !== "draft") throw new Error(result?.error || "No se confirmó el borrador.");
      setDraftMessage("Borrador creado y vinculado al contacto. No se ha enviado ningún mensaje.");
    } catch (error) {
      setDraftMessage(error instanceof Error ? error.message : "No se pudo crear el borrador.");
    } finally { setDraftSaving(false); }
  }

  async function addContact(formData: FormData) {
    setFormError(null);
    try {
      const response = await fetch("/api/contacts", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firstName: formData.get("firstName"), lastName: formData.get("lastName"), email: formData.get("email"), company: formData.get("company"), jobTitle: formData.get("jobTitle"), network: formData.get("network"), profileUrl: formData.get("profileUrl"), salesProduct: formData.get("salesProduct"), salesFilters: { city: formData.get("city"), sector: formData.get("sector"), size: formData.get("size"), need: formData.get("need") } }),
      });
      const result = await response.json();
      if (!response.ok || !result?.id) throw new Error([result?.error, result?.duplicate?.name ? "Ficha existente: " + result.duplicate.name : null].filter(Boolean).join(" ") || "No se pudo confirmar el guardado.");
      setShowAdd(false);
      await loadContacts();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "No se pudo guardar. Conserva los datos y vuelve a intentarlo.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">CRM · Contactos</h1><p className="mt-1 text-sm text-indigo-600">Central de prospección y oportunidades comerciales</p>
          <p className="text-sm text-slate-500">{total} registros</p>
        </div>
        <button onClick={() => { setFormError(null); setShowAdd(true); }} className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-100 transition hover:from-indigo-700 hover:to-violet-700">
          Añadir contacto
        </button>
      </div>

      {/* Search + Filters */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Filtros de clientes</p>
          <button type="button" onClick={() => setFilters({network:"all",status:"all",search:"",product:"all",city:"all",sector:"",size:"all",need:""})} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50">Limpiar filtros</button>
        </div>
        <input type="text" placeholder="Buscar por nombre, empresa, cargo o correo..."
          className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-gray-900 focus:border-transparent outline-none"
          value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
        <label className="block text-xs font-semibold text-gray-600">Filtrar por herramienta o proyecto<select aria-label="Filtrar por proyecto" value={filters.product} onChange={(e) => setFilters({ ...filters, product: e.target.value })} className="mt-1 w-full rounded-lg border border-gray-200 bg-white p-3 text-sm"><option value="all">Todos los proyectos</option>{SALES_TARGETS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-semibold text-gray-600">Municipio / provincia<input list="crm-locations" value={filters.city==="all"?"":filters.city} onChange={e=>setFilters({...filters,city:e.target.value.trim()||"all"})} placeholder="Cualquier zona o escribe una" className="mt-1 w-full rounded-lg border border-gray-200 p-3 text-sm"/><datalist id="crm-locations">{["Bilbao","Barakaldo","Getxo","Durango","Portugalete","Santurtzi","Basauri","Galdakao","Leioa","Sestao","Erandio","Balmaseda","Mungia","Gernika-Lumo","Bermeo","Amorebieta-Etxano","Bizkaia","Álava","Gipuzkoa","Cantabria","La Rioja","Navarra","Madrid","Toda España"].map(city=><option key={city} value={city}/>)}</datalist></label>
          <label className="text-xs font-semibold text-gray-600">Sector / actividad<input value={filters.sector} onChange={e=>setFilters({...filters,sector:e.target.value})} placeholder="Ej. instalaciones eléctricas" className="mt-1 w-full rounded-lg border border-gray-200 p-3 text-sm"/></label>
          <label className="text-xs font-semibold text-gray-600">Tamaño<select value={filters.size} onChange={e=>setFilters({...filters,size:e.target.value})} className="mt-1 w-full rounded-lg border border-gray-200 bg-white p-3 text-sm"><option value="all">Cualquier tamaño</option><option value="solo">Autónomo / 1 persona</option><option value="micro">Microempresa · 2–9</option><option value="small">Pequeña · 10–49</option><option value="medium">Mediana · 50–249</option><option value="large">Grande · 250+</option></select></label>
          <label className="text-xs font-semibold text-gray-600">Necesidad<input value={filters.need} onChange={e=>setFilters({...filters,need:e.target.value})} placeholder="Ej. presupuestos, CRM" className="mt-1 w-full rounded-lg border border-gray-200 p-3 text-sm"/></label>
        </div>
        <label className="block text-xs font-semibold text-gray-600">Estado comercial<select value={filters.status} onChange={e=>setFilters({...filters,status:e.target.value})} className="mt-1 w-full rounded-lg border border-gray-200 bg-white p-3 text-sm"><option value="all">Todos los estados</option>{Object.entries(statusLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
          {["all", "linkedin", "fiverr", "twitter", "instagram", "email"].map((n) => (
            <button key={n} onClick={() => setFilters({ ...filters, network: n })}
              className={`shrink-0 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${filters.network === n ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
              {n === "all" ? "Todos" : networkLabels[n]}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      {loadError && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">No se han podido consultar los contactos: {loadError}. No se muestran como si no existieran.</div>}
      {loading ? (
        <div className="flex justify-center py-16"><div className="w-6 h-6 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" /></div>
      ) : contacts.length === 0 ? (
        <div className="text-center py-16 border border-gray-200 rounded-lg">
          <p className="text-sm text-gray-500">No se encontraron contactos</p>
        </div>
      ) : (
        <div className="border border-gray-200 rounded-lg overflow-hidden">
          {/* Desktop table header */}
          <div className="hidden md:grid grid-cols-12 gap-2 px-4 py-2.5 bg-gray-50 border-b border-gray-200 text-[11px] font-medium text-gray-500 uppercase tracking-wide">
            <div className="col-span-3">Contacto</div>
            <div className="col-span-3">Empresa</div>
            <div className="col-span-2">Red</div>
            <div className="col-span-2">Estado</div>
            <div className="col-span-2">Score</div>
          </div>
          <div className="divide-y divide-gray-100">
            {contacts.map((contact) => (
              <button key={contact.id} onClick={() => { setSelected(contact); scoreContact(contact); }}
                className="w-full px-4 py-3 flex items-center gap-3 md:grid md:grid-cols-12 md:gap-2 hover:bg-gray-50 transition-colors text-left">
                {/* Avatar + Name */}
                <div className="flex items-center gap-3 md:col-span-3">
                  <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-[11px] font-medium text-gray-600 shrink-0">
                    {contact.firstName[0]}{contact.lastName?.[0] || ""}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{contact.firstName} {contact.lastName}</p>
                    <p className="text-[11px] text-gray-500 truncate md:hidden">{contact.company}</p>
                    <p className="text-[10px] text-indigo-600 truncate md:hidden">{salesProductLabel(contact.tags)}</p>
                  </div>
                </div>
                {/* Company - desktop */}
                <div className="hidden md:block md:col-span-3">
                  <p className="text-sm text-gray-700 truncate">{contact.company || "—"}</p>
                  <p className="text-[11px] text-gray-400 truncate">{contact.jobTitle}</p>
                  <p className="text-[10px] text-indigo-600 truncate">{salesProductLabel(contact.tags)}</p>
                </div>
                {/* Network */}
                <div className="hidden md:block md:col-span-2">
                  <span className="text-xs text-gray-600">{networkLabels[contact.network]}</span>
                </div>
                {/* Status */}
                <div className="md:col-span-2 ml-auto md:ml-0">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                    contact.status === "converted" ? "bg-green-50 text-green-700" :
                    contact.status === "replied" ? "bg-blue-50 text-blue-700" :
                    contact.status === "qualified" ? "bg-purple-50 text-purple-700" :
                    contact.status === "contacted" ? "bg-yellow-50 text-yellow-700" :
                    "bg-gray-50 text-gray-600"
                  }`}>{statusLabels[contact.status] || contact.status}</span>
                </div>
                {/* Score - desktop */}
                <div className="hidden md:flex md:col-span-2 items-center gap-2">
                  <div className="w-12 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                    <div className="h-full bg-gray-700 rounded-full" style={{ width: `${contact.score}%` }} />
                  </div>
                  <span className="text-[11px] text-gray-500">{contact.score}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {!loading&&!loadError&&total>0&&<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <p className="text-xs text-slate-600">Mostrando {(page-1)*50+1}–{Math.min(page*50,total)} de {total} contactos · Página {page} de {totalPages}</p>
        <div className="flex gap-2"><button type="button" disabled={page<=1} onClick={()=>setPage(value=>Math.max(1,value-1))} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40">Anterior</button><button type="button" disabled={page>=totalPages} onClick={()=>setPage(value=>Math.min(totalPages,value+1))} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40">Siguiente</button></div>
      </div>}

      {/* Contact Detail */}
      {selected && (
        <div className="fixed inset-0 bg-black/40 flex items-end md:items-center justify-center z-50">
          <div className="bg-white rounded-t-2xl md:rounded-xl p-5 w-full max-w-md max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center text-sm font-medium text-gray-600">
                  {selected.firstName[0]}{selected.lastName?.[0] || ""}
                </div>
                <div>
                  <p className="font-medium text-gray-900">{selected.firstName} {selected.lastName}</p>
                  <p className="text-xs text-gray-500">{selected.jobTitle} · {selected.company}</p>
                  <p className="mt-1 text-[11px] font-semibold text-indigo-600">{salesProductLabel(selected.tags)}</p>
                  <p className="mt-1 text-[10px] text-gray-500">{salesFilterSummary(selected.tags)}</p>
                </div>
              </div>
              <button onClick={() => { setSelected(null); setAiScore(null); }} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
            </div>

            {/* AI Score */}
            {aiScore && (
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-4">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-medium text-gray-700">Lead Score (IA)</p>
                  <span className="text-lg font-semibold text-gray-900">{aiScore.score}/100</span>
                </div>
                <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden mb-2">
                  <div className={`h-full rounded-full ${aiScore.score >= 70 ? "bg-green-500" : aiScore.score >= 40 ? "bg-yellow-500" : "bg-gray-400"}`} style={{ width: `${aiScore.score}%` }} />
                </div>
                <p className="text-xs text-gray-600 mb-2">{aiScore.recommendation}</p>
                <div className="space-y-0.5">
                  {aiScore.reasons.map((r, i) => <p key={i} className="text-[11px] text-gray-500">· {r}</p>)}
                </div>
              </div>
            )}

            <div className="space-y-2 text-sm">
              <div className="flex justify-between py-1.5 border-b border-gray-50"><span className="text-gray-500">Email</span><span className="text-gray-900">{selected.email || "—"}</span></div>
              <div className="flex justify-between py-1.5 border-b border-gray-50"><span className="text-gray-500">Teléfono</span><span className="text-gray-900">{selected.phone || "—"}</span></div>
              <div className="flex justify-between py-1.5 border-b border-gray-50"><span className="text-gray-500">Red</span><span className="text-gray-900">{networkLabels[selected.network]}</span></div>
              {selected.profileUrl && <a className="block text-indigo-700 text-xs underline break-all" href={selected.profileUrl} target="_blank" rel="noopener noreferrer">Abrir ficha de origen</a>}
            </div>

            <form onSubmit={e=>{e.preventDefault();void saveContactDetails(new FormData(e.currentTarget));}} className="mt-5 space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
              <div><h3 className="text-sm font-bold text-slate-900">Clasificación y seguimiento</h3><p className="mt-1 text-[11px] text-slate-500">Puedes cambiar el proyecto de este contacto y actualizar sus criterios de búsqueda.</p></div>
              {detailError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">{detailError}</p>}
              {detailSaved && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800">{detailSaved}</p>}
              <label className="block text-xs font-semibold text-slate-700">Herramienta / proyecto<select name="salesProduct" defaultValue={salesProductId(selected.tags)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm"><option value="">Sin asignar</option>{SALES_TARGETS.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
              <label className="block text-xs font-semibold text-slate-700">Estado comercial<select name="status" defaultValue={selected.status} className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm">{Object.entries(statusLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs font-semibold text-slate-700">Municipio<input name="city" defaultValue={salesTagValue(selected.tags,"city")} placeholder="Bilbao" className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-sm"/></label>
                <label className="text-xs font-semibold text-slate-700">Tamaño<select name="size" defaultValue={salesTagValue(selected.tags,"size")} className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm"><option value="">Sin clasificar</option><option value="solo">Autónomo / 1</option><option value="micro">2–9 empleados</option><option value="small">10–49 empleados</option><option value="medium">50–249 empleados</option><option value="large">250+</option></select></label>
              </div>
              <label className="block text-xs font-semibold text-slate-700">Sector<input name="sector" defaultValue={salesTagValue(selected.tags,"sector")} placeholder="Instalaciones eléctricas" className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-sm"/></label>
              <label className="block text-xs font-semibold text-slate-700">Necesidad<input name="need" defaultValue={salesTagValue(selected.tags,"need")} placeholder="Presupuestos, CRM, incidencias…" className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-sm"/></label>
              <label className="block text-xs font-semibold text-slate-700">Notas y siguiente acción<textarea name="notes" defaultValue={selected.notes || ""} rows={3} className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-sm" placeholder="Llamar, preparar demo, solicitar reunión…"/></label>
              <button type="submit" disabled={detailSaving} className="w-full rounded-lg bg-indigo-700 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{detailSaving?"Guardando…":"Guardar clasificación y seguimiento"}</button>
              <div className="border-t border-indigo-100 pt-3">
                <button type="button" onClick={()=>void createDraftCampaignForContact()} disabled={draftSaving} className="w-full rounded-lg border border-indigo-200 bg-white py-2.5 text-xs font-semibold text-indigo-700 disabled:opacity-50">{draftSaving?"Creando borrador…":"Crear borrador de campaña para este contacto"}</button>
                {draftMessage && <p role="status" className="mt-2 text-xs text-slate-600">{draftMessage}</p>}
              </div>
              <p className="text-[10px] text-slate-500">Los mensajes y la vinculación a campañas siguen deshabilitados hasta terminar la API segura de campañas.</p>
            </form>
          </div>
        </div>
      )}

      {/* Add Contact */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/40 flex items-end md:items-center justify-center z-50">
          <div className="bg-white rounded-t-2xl md:rounded-xl p-5 w-full max-w-md max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-gray-900">Nuevo contacto</h2>
              <button onClick={() => setShowAdd(false)} className="text-gray-400 text-xl">×</button>
            </div>
            <form onSubmit={(e) => { e.preventDefault(); void addContact(new FormData(e.currentTarget)); }} className="space-y-3">
              {formError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">{formError}</p>}
              <div className="grid grid-cols-2 gap-2">
                <input name="firstName" required placeholder="Nombre" className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-gray-900" />
                <input name="lastName" placeholder="Apellido" className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-gray-900" />
              </div>
              <input name="email" type="email" placeholder="Email" className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-gray-900" />
              <div className="grid grid-cols-2 gap-2">
                <input name="company" placeholder="Empresa" className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-gray-900" />
                <input name="jobTitle" placeholder="Cargo" className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-gray-900" />
              </div>
              <select name="salesProduct" required defaultValue="general" className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-gray-900"><option value="" disabled>Proyecto / herramienta de interés</option>{SALES_TARGETS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
              <div className="grid grid-cols-2 gap-2">
                <select name="city" defaultValue="" className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm"><option value="">Municipio (opcional)</option>{["Bilbao","Barakaldo","Getxo","Durango","Portugalete","Santurtzi","Basauri","Galdakao","Leioa","Sestao","Erandio","Balmaseda"].map(city=><option key={city} value={city}>{city}</option>)}</select>
                <select name="size" defaultValue="" className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm"><option value="">Tamaño (opcional)</option><option value="solo">Autónomo / 1</option><option value="micro">2–9 empleados</option><option value="small">10–49 empleados</option><option value="medium">50–249 empleados</option><option value="large">250+ empleados</option></select>
              </div>
              <input name="sector" placeholder="Sector / actividad (opcional)" className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm"/>
              <input name="need" placeholder="Necesidad / problema (opcional)" className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm"/>
              <select name="network" required className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-gray-900">
                <option value="linkedin">LinkedIn</option>
                <option value="fiverr">Fiverr</option>
                <option value="twitter">Twitter</option>
                <option value="instagram">Instagram</option>
                <option value="email">Email</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="other">Otro</option>
              </select>
              <input name="profileUrl" placeholder="URL del perfil" className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-gray-900" />
              <button type="submit" className="w-full py-2.5 bg-gray-900 text-white rounded-lg text-sm font-medium">Guardar</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
