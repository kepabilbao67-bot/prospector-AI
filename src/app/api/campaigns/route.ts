import {NextRequest,NextResponse} from "next/server";
import prisma from "@/lib/prisma";
import {SESSION_COOKIE,verifySession} from "@/lib/session";

const networks=new Set(["linkedin","fiverr","instagram","twitter","facebook","email","whatsapp","tiktok","multi","other"]);
type StepData={order:number;type:string;network:string;delayHours:number;config:string};
async function identity(request:NextRequest){return (await verifySession(request.cookies.get(SESSION_COOKIE)?.value))?.userId;}
function validateSteps(value:unknown,defaultNetwork:string):StepData[]{
 if(value===undefined)return [];
 if(!Array.isArray(value)||value.length>30)throw new Error("La secuencia debe contener entre 0 y 30 pasos.");
 return value.map((raw,index)=>{
  if(!raw||typeof raw!=="object"||Array.isArray(raw))throw new Error("Paso de campaña no válido.");
  const step=raw as Record<string,unknown>,type=step.type,network=step.network??defaultNetwork,delay=step.delayHours??24;
  if(typeof type!=="string"||!type.trim()||type.length>60)throw new Error("Tipo de paso no válido.");
  if(typeof network!=="string"||!networks.has(network))throw new Error("Canal de paso no válido.");
  if(typeof delay!=="number"||!Number.isInteger(delay)||delay<0||delay>8760)throw new Error("Demora de paso no válida.");
  const config=step.config&&typeof step.config==="object"&&!Array.isArray(step.config)?JSON.stringify(step.config):"{}";
  if(config.length>5000)throw new Error("La configuración del paso es demasiado grande.");
  return {order:index,type:type.trim(),network,delayHours:delay,config};
 });
}
export async function GET(request:NextRequest){
 const userId=await identity(request);if(!userId)return NextResponse.json({error:"Unauthorized"},{status:401});
 try{
  const campaigns=await prisma.campaign.findMany({where:{userId},include:{steps:{orderBy:{order:"asc"}},campaignContacts:true},orderBy:{createdAt:"desc"},take:100});
  return NextResponse.json({campaigns,total:campaigns.length});
 }catch{return NextResponse.json({error:"No se pudieron consultar tus campañas."},{status:503});}
}
export async function POST(request:NextRequest){
 const userId=await identity(request);if(!userId)return NextResponse.json({error:"Unauthorized"},{status:401});
 let body:unknown;try{body=await request.json();}catch{return NextResponse.json({error:"JSON inválido"},{status:400});}
 if(!body||typeof body!=="object"||Array.isArray(body))return NextResponse.json({error:"Datos de campaña no válidos"},{status:400});
 const p=body as Record<string,unknown>;
 if(Object.keys(p).some(key=>!["name","description","network","settings","steps","contactId"].includes(key)))return NextResponse.json({error:"La solicitud contiene campos no permitidos."},{status:400});
 if(typeof p.name!=="string"||!p.name.trim()||p.name.length>200)return NextResponse.json({error:"El nombre de campaña es obligatorio."},{status:400});
 const campaignName=(p.name as string).trim();
 const network=typeof p.network==="string"?p.network:"multi";
 if(!networks.has(network))return NextResponse.json({error:"Canal de campaña no válido."},{status:400});
 if(p.description!==undefined&&p.description!==null&&(typeof p.description!=="string"||p.description.length>8000))return NextResponse.json({error:"Descripción no válida."},{status:400});
 const contactId=p.contactId===undefined||p.contactId===null||p.contactId===""?null:p.contactId;
 if(contactId!==null&&(typeof contactId!=="string"||contactId.length>200))return NextResponse.json({error:"Contacto vinculado no válido."},{status:400});
 const settings=p.settings&&typeof p.settings==="object"&&!Array.isArray(p.settings)?JSON.stringify(p.settings):"{}";
 if(settings.length>10000)return NextResponse.json({error:"La configuración es demasiado grande."},{status:400});
 let steps:StepData[];try{steps=validateSteps(p.steps,network);}catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Secuencia no válida."},{status:400});}
 try{
  const campaign=await prisma.$transaction(async tx=>{
   let linkedContactId:string|null=null;
   if(contactId){
    const contact=await tx.contact.findFirst({where:{id:contactId,userId},select:{id:true}});
    if(!contact)return null;
    linkedContactId=contact.id;
   }
   return tx.campaign.create({data:{
    userId,name:campaignName,description:typeof p.description==="string"?p.description.trim():null,
    network,status:"draft",settings,stats:JSON.stringify({sent:0,replied:0,converted:0}),
    steps:{create:steps},
    ...(linkedContactId?{campaignContacts:{create:[{contactId:linkedContactId,status:"pending"}]}}:{})
   },include:{steps:{orderBy:{order:"asc"}},campaignContacts:true}});
  });
  if(!campaign)return NextResponse.json({error:"El contacto vinculado no existe o no pertenece a tu cuenta."},{status:404});
  return NextResponse.json(campaign,{status:201});
 }catch{return NextResponse.json({error:"No se pudo guardar el borrador. No se ha confirmado la creación."},{status:503});}
}
