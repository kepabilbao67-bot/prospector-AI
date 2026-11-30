export const SALES_TARGETS = [
 {id:"general",name:"Todas las soluciones Kepa 360",sector:"empresas",need:"digitalización automatización CRM",offer:"Diagnóstico de digitalización y automatización"},
 {id:"electric",name:"Electricista 360",sector:"instaladores eléctricos",need:"partes de trabajo albaranes presupuestos",offer:"Presupuestos, partes, albaranes y seguimiento"},
 {id:"reformas",name:"Reformas 360",sector:"empresas de reformas",need:"presupuestos obras clientes",offer:"Control de obras y presupuestos"},
 {id:"fincas",name:"Fincas 360",sector:"administradores de fincas",need:"incidencias comunidades propietarios",offer:"Gestión de incidencias y comunidades"},
 {id:"llamadas",name:"Llamadas 360 / Voz 360",sector:"empresas de servicios",need:"atención telefónica citas clientes",offer:"Atención y seguimiento de llamadas"},
 {id:"autonomo",name:"Autónomo 360",sector:"autónomos",need:"facturas clientes documentos",offer:"Gestión administrativa para autónomos"},
 {id:"documentos",name:"Documentos / Albaranes 360",sector:"pymes",need:"documentos albaranes firmas",offer:"Digitalización de documentos y albaranes"},
 {id:"publicidad",name:"Publicidad / Prospector IA 360",sector:"empresas B2B",need:"captación comercial CRM campañas",offer:"Captación de clientes y campañas"},
 {id:"viral",name:"Viral Studio 360",sector:"agencias comercios marketing",need:"videos redes sociales anuncios",offer:"Contenido audiovisual y anuncios"},
 {id:"seguros",name:"Seguros (servicio tecnológico por definir)",sector:"corredurías y mediadores de seguros",need:"clientes renovaciones siniestros gestión",offer:"Software y automatización para mediadores; no intermediación ni venta de pólizas"},
 {id:"personalizado",name:"Proyecto a medida",sector:"empresas",need:"software a medida automatización",offer:"Aplicación a medida"}
] as const;
export type SalesTargetId = typeof SALES_TARGETS[number]["id"];
export function isSalesTargetId(value:unknown):value is SalesTargetId {
 return typeof value==="string" && SALES_TARGETS.some(item=>item.id===value);
}
export function productTag(value:SalesTargetId):string { return "product:"+value; }

const combiningMarks = new RegExp("[" + String.fromCharCode(0x0300) + "-" + String.fromCharCode(0x036f) + "]", "g");
export function salesFilterTag(key:string,value:string):string {
 return key+":"+value.trim().toLowerCase().normalize("NFD").replace(combiningMarks,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,64);
}
