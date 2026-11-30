import {NextRequest,NextResponse} from "next/server";
import prisma from "@/lib/prisma";
import {SESSION_COOKIE,verifySession} from "@/lib/session";
const networks=new Set(["linkedin","fiverr","twitter","instagram","email","whatsapp","facebook","tiktok","other"]);
const types=new Set(["message","connection_request","email","comment"]);
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 const session=await verifySession(request.cookies.get(SESSION_COOKIE)?.value);
 if(!session)return NextResponse.json({error:"Unauthorized"},{status:401});
 const {searchParams}=new URL(request.url),network=searchParams.get("network");
 if(network&&network!=="all"&&!networks.has(network))return NextResponse.json({error:"Canal no válido"},{status:400});
 try{
  const templates=await prisma.template.findMany({where:{userId:session.userId,...(network&&network!=="all"?{network}:{})},orderBy:{updatedAt:"desc"},take:200});
  return NextResponse.json({templates,total:templates.length},{headers:{"Cache-Control":"private, no-store"}});
 }catch{return NextResponse.json({error:"No se pudieron consultar tus plantillas."},{status:503});}
}
export async function POST(request:NextRequest){
 const session=await verifySession(request.cookies.get(SESSION_COOKIE)?.value);
 if(!session)return NextResponse.json({error:"Unauthorized"},{status:401});
 let body:unknown;try{body=await request.json();}catch{return NextResponse.json({error:"JSON inválido"},{status:400});}
 if(!body||typeof body!=="object"||Array.isArray(body))return NextResponse.json({error:"Datos no válidos"},{status:400});
 const p=body as Record<string,unknown>,allowed=["name","network","type","subject","content"];
 if(Object.keys(p).some(key=>!allowed.includes(key)))return NextResponse.json({error:"Campos no permitidos"},{status:400});
 if(typeof p.name!=="string"||!p.name.trim()||p.name.length>120)return NextResponse.json({error:"El nombre es obligatorio"},{status:400});
 if(typeof p.network!=="string"||!networks.has(p.network))return NextResponse.json({error:"Canal no válido"},{status:400});
 if(typeof p.type!=="string"||!types.has(p.type))return NextResponse.json({error:"Tipo de plantilla no válido"},{status:400});
 if(typeof p.content!=="string"||!p.content.trim()||p.content.length>10000)return NextResponse.json({error:"Contenido obligatorio o demasiado largo"},{status:400});
 if(p.subject!==undefined&&p.subject!==null&&(typeof p.subject!=="string"||p.subject.length>200))return NextResponse.json({error:"Asunto no válido"},{status:400});
 const variables=[...new Set([...p.content.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g)].map(match=>match[1]))];
 try{
  const template=await prisma.template.create({data:{
   userId:session.userId,name:p.name.trim(),network:p.network,type:p.type,
   subject:typeof p.subject==="string"&&p.subject.trim()?p.subject.trim():null,
   content:p.content.trim(),variables:JSON.stringify(variables),isDefault:false
  }});
  return NextResponse.json(template,{status:201,headers:{"Cache-Control":"private, no-store"}});
 }catch{return NextResponse.json({error:"No se pudo guardar la plantilla."},{status:503});}
}
