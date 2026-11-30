import Link from "next/link";
import {SALES_TARGETS} from "@/lib/sales-targets";

const examples=[
 {title:"Electricista 360",product:"electric",sector:"Instaladores eléctricos y empresas de mantenimiento",need:"Presupuestos, partes de trabajo y albaranes",city:"Bilbao",size:"Pequeñas empresas · 10–49"},
 {title:"Administrador de Fincas 360",product:"fincas",sector:"Administradores de fincas",need:"Incidencias, comunidades y proveedores",city:"Getxo",size:"Autónomos o microempresas"},
 {title:"Nival 360 Hostelería",product:"hosteleria",sector:"Bares y restaurantes",need:"Reservas, pedidos, almacén y escandallos",city:"Bizkaia",size:"Cualquier tamaño"},
 {title:"Tecnología para seguros",product:"seguros",sector:"Corredurías y mediadores",need:"Renovaciones, expedientes y seguimiento",city:"Bilbao",size:"Pequeñas y medianas"}
];
export default function GuidePage(){
 return <div className="mx-auto max-w-5xl space-y-7">
  <header className="rounded-2xl bg-slate-950 p-6 text-white md:p-8">
   <p className="text-xs font-bold uppercase tracking-widest text-indigo-300">Prospector IA 360 · Manual de uso</p>
   <h1 className="mt-3 text-3xl font-extrabold">Cómo encontrar clientes y vender cada herramienta</h1>
   <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-300">Un solo buscador para toda tu cartera Kepa 360. Elige el producto, define qué empresa necesitas, revisa la información, guarda la oportunidad y prepara un seguimiento.</p>
   <div className="mt-5 flex flex-wrap gap-3">
    <Link href="/find-clients" className="rounded-xl bg-indigo-500 px-4 py-3 text-sm font-bold text-white hover:bg-indigo-400">Empezar a buscar clientes →</Link>
    <Link href="/contacts" className="rounded-xl border border-slate-600 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800">Abrir CRM</Link>
   </div>
  </header>

  <section className="space-y-4">
   <div><h2 className="text-xl font-bold text-slate-900">1. Elige qué quieres vender</h2><p className="mt-1 text-sm text-slate-600">No busques «empresas» a secas. Selecciona una herramienta para que cada oportunidad quede clasificada por producto.</p></div>
   <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
    {SALES_TARGETS.map(item=><article key={item.id} className="rounded-xl border border-slate-200 bg-white p-4">
     <h3 className="font-bold text-slate-900">{item.name}</h3>
     <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.offer}</p>
     <p className="mt-3 border-t border-slate-100 pt-2 text-[11px] text-slate-500">{item.state}</p>
    </article>)}
   </div>
  </section>

  <section className="space-y-4">
   <div><h2 className="text-xl font-bold text-slate-900">2. Configura los filtros</h2><p className="mt-1 text-sm text-slate-600">En «Buscar clientes» define estos cinco criterios. El producto propone sector y necesidad; puedes cambiarlos.</p></div>
   <div className="grid gap-3 md:grid-cols-2">
    {[
     ["Producto o proyecto","Electricista 360, Fincas 360, Seguros, Nival 360, Prospector IA, Voz 360, etc."],
     ["Localidad o provincia","Bilbao, Barakaldo, Getxo, Durango, Bizkaia, Gipuzkoa, Madrid o cualquier zona escrita."],
     ["Sector o actividad","Instaladores eléctricos, administradores de fincas, restaurantes, corredurías, talleres…"],
     ["Tamaño objetivo","Autónomo (1), microempresa (2–9), pequeña (10–49), mediana (50–249), grande (250+)."],
     ["Necesidad o problema","Presupuestos, albaranes, citas, llamadas, CRM, incidencias, pedidos, contenido…"]
    ].map(([title,desc])=><div key={title} className="rounded-xl border border-slate-200 bg-white p-4"><h3 className="font-semibold text-slate-900">{title}</h3><p className="mt-1 text-sm text-slate-600">{desc}</p></div>)}
   </div>
   <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><strong>Importante:</strong> los filtros construyen la búsqueda en Google Maps, LinkedIn y Google Web. Esos sitios devuelven sus propios resultados; tamaño y necesidad no se verifican automáticamente. Revisa cada empresa antes de guardarla.</p>
   <Link href="/find-clients" className="inline-flex rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white">Abrir filtros de prospección →</Link>
  </section>

  <section className="space-y-4">
   <div><h2 className="text-xl font-bold text-slate-900">3. Ejemplos listos para empezar</h2><p className="mt-1 text-sm text-slate-600">Estos son perfiles de búsqueda; no son empresas captadas ni contactos guardados.</p></div>
   <div className="grid gap-3 md:grid-cols-2">
    {examples.map(example=><article key={example.product} className="rounded-xl border border-slate-200 bg-white p-4">
     <h3 className="font-bold text-slate-900">{example.title}</h3>
     <dl className="mt-3 grid grid-cols-[90px_1fr] gap-x-3 gap-y-2 text-sm"><dt className="text-slate-500">Actividad</dt><dd className="text-slate-800">{example.sector}</dd><dt className="text-slate-500">Necesidad</dt><dd className="text-slate-800">{example.need}</dd><dt className="text-slate-500">Zona</dt><dd className="text-slate-800">{example.city}</dd><dt className="text-slate-500">Tamaño</dt><dd className="text-slate-800">{example.size}</dd></dl>
     <Link href="/find-clients" className="mt-4 inline-flex text-sm font-semibold text-indigo-700">Configurar esta búsqueda →</Link>
    </article>)}
   </div>
  </section>

  <section className="space-y-4">
   <div><h2 className="text-xl font-bold text-slate-900">4. De la búsqueda al CRM</h2><p className="mt-1 text-sm text-slate-600">La ficha solo debe guardarse cuando hayas comprobado la empresa y su fuente.</p></div>
   <ol className="space-y-3">
    {[
     ["Buscar","Abre Maps, LinkedIn o Google desde la pantalla de prospección."],
     ["Comprobar","Revisa web, actividad, municipio, datos públicos y si encaja con la herramienta elegida."],
     ["Guardar","Introduce el nombre, correo/teléfono publicados si existen, URL de origen y próxima acción. El producto y los filtros se guardan en la ficha."],
     ["Organizar","En Contactos filtra por producto, municipio, sector, tamaño, necesidad, estado, red o busca por nombre, empresa, cargo y correo."],
     ["Hacer seguimiento","Abre la ficha, cambia estado, añade notas y próxima acción. Puedes reclasificarla para otro proyecto."]
    ].map(([title,description],i)=><li key={title} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">{i+1}</span><div><h3 className="font-semibold text-slate-900">{title}</h3><p className="mt-1 text-sm text-slate-600">{description}</p></div></li>)}
   </ol>
   <Link href="/contacts" className="inline-flex rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800">Ir al CRM →</Link>
  </section>

  <section className="space-y-4">
   <div><h2 className="text-xl font-bold text-slate-900">5. Preparar una campaña sin enviar nada</h2><p className="mt-1 text-sm text-slate-600">Desde la ficha de un contacto puedes crear un borrador vinculado. También puedes abrir el asistente de campañas.</p></div>
   <div className="grid gap-3 md:grid-cols-2">
    <div className="rounded-xl border border-slate-200 bg-white p-4"><h3 className="font-semibold">Desde el contacto</h3><p className="mt-2 text-sm text-slate-600">Abre una ficha y pulsa «Crear borrador de campaña para este contacto». Se guarda como DRAFT.</p></div>
    <div className="rounded-xl border border-slate-200 bg-white p-4"><h3 className="font-semibold">Desde el asistente IA</h3><p className="mt-2 text-sm text-slate-600">Selecciona objetivo, canal, herramienta Kepa 360, descripción, precio y tono. Genera textos y guarda el borrador.</p></div>
   </div>
   <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Las campañas no se activan ni envían mensajes. LinkedIn, WhatsApp, correo y publicaciones externas requieren integración, permisos y aprobación manual.</p>
   <div className="flex flex-wrap gap-3"><Link href="/wizard" className="rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white">Abrir asistente IA →</Link><Link href="/campaigns" className="rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold">Ver borradores</Link></div>
  </section>

  <section className="rounded-2xl border border-slate-200 bg-white p-5">
   <h2 className="text-lg font-bold text-slate-900">Qué está conectado y qué sigue pendiente</h2>
   <div className="mt-3 grid gap-2 sm:grid-cols-2">
    <div><p className="text-xs font-bold uppercase text-emerald-700">Disponible en esta rama</p><ul className="mt-2 space-y-1 text-sm text-slate-600"><li>· Catálogo de herramientas Kepa 360</li><li>· Búsquedas externas construidas con filtros</li><li>· CRM con clasificación y seguimiento</li><li>· Prevención de duplicados por herramienta</li><li>· Sesión firmada y aislamiento por usuario</li><li>· Generación local de textos IA</li><li>· Borradores de campaña vinculados</li></ul></div>
    <div><p className="text-xs font-bold uppercase text-amber-700">Pendiente antes de uso web continuo</p><ul className="mt-2 space-y-1 text-sm text-slate-600"><li>· Base de datos persistente configurada en Vercel</li><li>· Prueba visual autenticada del Preview</li><li>· Importación automática de datos públicos</li><li>· Integraciones de canales y envíos aprobados</li><li>· Métricas comerciales reales y automatizaciones</li></ul></div>
   </div>
  </section>
 </div>;
}
