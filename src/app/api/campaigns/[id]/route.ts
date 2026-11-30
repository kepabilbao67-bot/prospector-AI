import {NextRequest,NextResponse} from "next/server";
import prisma from "@/lib/prisma";
import {SESSION_COOKIE,verifySession} from "@/lib/session";

const networks=new Set(["linkedin","fiverr","instagram","twitter","facebook","email","whatsapp","tiktok","multi","other"]);
async function identity(request:NextRequest){return (await verifySession(request.cookies.get(SESSION_COOKIE)?.value))?.userId;}
type Params={params:Promise<{id:string}>};
export async function GET(request:NextRequest,{params}:Params){
 const userId=await identity(request);if(!userId)return NextResponse.json({error:"Unauthorized"},{status:401});
 const {id}=await params;if(!id||id.length>200)return NextResponse.json({error:"ID no válido"},{status:400});
 try{
  const campaign=await prisma.campaign.findFirst({where:{id,userId},include:{steps:{orderBy:{order:"asc"}},campaignContacts:{select:{id:true,contactId:true,status:true}}}});
  if(!campaign)return NextResponse.json({error:"Campaña no encontrada"},{status:404});
  return NextResponse.json(campaign);
 }catch{return NextResponse.json({error:"No se pudo consultar la campaña"},{status:503});}
}
export async function PUT(request:NextRequest,{params}:Params){
 const userId=await identity(request);if(!userId)return NextResponse.json({error:"Unauthorized"},{status:401});
 const {id}=await params;if(!id||id.length>200)return NextResponse.json({error:"ID no válido"},{status:400});
 let body:unknown;try{body=await request.json();}catch{return NextResponse.json({error:"JSON inválido"},{status:400});}
 if(!body||typeof body!=="object"||Array.isArray(body))return NextResponse.json({error:"Datos no válidos"},{status:400});
 const p=body as Record<string,unknown>,allowed=["name","description","network","settings","steps","status"];
 if(Object.keys(p).some(key=>!allowed.includes(key))||Object.keys(p).length===0)return NextResponse.json({error:"Campos de actualización no permitidos"},{status:400});
 if(p.name!==undefined&&(typeof p.name!=="string"||!p.name.trim()||p.name.length>200))return NextResponse.json({error:"Nombre no válido"},{status:400});
 if(p.description!==undefined&&p.description!==null&&(typeof p.description!=="string"||p.description.length>8000))return NextResponse.json({error:"Descripción no válida"},{status:400});
 if(p.network!==undefined&&(typeof p.network!=="string"||!networks.has(p.network)))return NextResponse.json({error:"Canal no válido"},{status:400});
 if(p.status!==undefined&&p.status!=="draft"&&p.status!=="paused")return NextResponse.json({error:"La activación o finalización de campañas no está habilitada desde esta API."},{status:409});
 if(p.settings!==undefined&&(!p.settings||typeof p.settings!=="object"||Array.isArray(p.settings)||JSON.stringify(p.settings).length>10000))return NextResponse.json({error:"Configuración no válida"},{status:400});
 let steps: {order:number;type:string;network:string;delayHours:number;config:string}[]|undefined;
 if(p.steps!==undefined){
  if(!Array.isArray(p.steps)||p.steps.length>30)return NextResponse.json({error:"La secuencia debe tener como máximo 30 pasos"},{status:400});
  try{steps=p.steps.map((raw,index)=>{
   if(!raw||typeof raw!=="object"||Array.isArray(raw))throw new Error("Paso no válido");
   const s=raw as Record<string,unknown>,network=s.network??p.network;
   const delay=s.delayHours??24;
   if(typeof s.type!=="string"||!s.type.trim()||s.type.length>60||typeof network!=="string"||!networks.has(network)||typeof delay!=="number"||!Number.isInteger(delay)||delay<0||delay>8760)throw new Error("Paso no válido");
   const config=s.config&&typeof s.config==="object"&&!Array.isArray(s.config)?JSON.stringify(s.config):"{}";
   if(config.length>5000)throw new Error("Configuración del paso demasiado grande");
   return {order:index,type:s.type.trim(),network,delayHours:delay,config};
  });}catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Secuencia no válida"},{status:400});}
 }
 const update:Record<string,unknown>={};
 if(p.name!==undefined)update.name=(p.name as string).trim();
 if(p.description!==undefined)update.description=p.description;
 if(p.network!==undefined)update.network=p.network;
 if(p.settings!==undefined)update.settings=JSON.stringify(p.settings);
 if(p.status!==undefined)update.status=p.status;
 try{
  const campaign=await prisma.$transaction(async tx=>{
   const existing=await tx.campaign.findFirst({where:{id,userId},select:{id:true}});
   if(!existing)return null;
   await tx.campaign.updateMany({where:{id,userId},data:update as never});
   if(steps!==undefined){
    await tx.campaignStep.deleteMany({where:{campaignId:id}});
    if(steps.length)await tx.campaignStep.createMany({data:steps.map(step=>({...step,campaignId:id}))});
   }
   return tx.campaign.findFirst({where:{id,userId},include:{steps:{orderBy:{order:"asc"}},campaignContacts:{select:{id:true,contactId:true,status:true}}}});
  });
  if(!campaign)return NextResponse.json({error:"Campaña no encontrada"},{status:404});
  return NextResponse.json(campaign);
 }catch{return NextResponse.json({error:"No se pudo guardar la campaña. No se ha confirmado el cambio."},{status:503});}
}
export async function DELETE(){
 return NextResponse.json({error:"El borrado de campañas está deshabilitado; no se eliminan datos desde esta versión."},{status:405});
}
