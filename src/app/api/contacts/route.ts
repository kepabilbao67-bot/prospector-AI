import {NextRequest,NextResponse} from "next/server";
import prisma from "@/lib/prisma";
import {SESSION_COOKIE,verifySession} from "@/lib/session";
import {isSalesTargetId,productTag,salesFilterTag,mergeSalesTags} from "@/lib/sales-targets";
const FILTER_KEYS = ["city","sector","size","need"] as const;
async function identity(request:NextRequest){return (await verifySession(request.cookies.get(SESSION_COOKIE)?.value))?.userId;}
export async function GET(request:NextRequest){
 const userId=await identity(request);if(!userId)return NextResponse.json({error:"Unauthorized"},{status:401});
 try {
  const {searchParams}=new URL(request.url);
  const network=searchParams.get("network"), status=searchParams.get("status"), search=searchParams.get("search"), product=searchParams.get("product");
  const validProduct = product && product!=="all" && isSalesTargetId(product) ? product : null;
  if(product && product!=="all" && !validProduct) return NextResponse.json({error:"Filtro de proyecto no válido"},{status:400});
  const requestedSize=searchParams.get("size");
  const validSizes=new Set(["solo","micro","small","medium","large"]);
  if(requestedSize&&requestedSize!=="all"&&!validSizes.has(requestedSize))return NextResponse.json({error:"Filtro de tamaño no válido"},{status:400});
  const tagFilters: {tags:{contains:string}}[] = FILTER_KEYS.flatMap(key => {
   const value=searchParams.get(key);
   if(!value||value==="all"||!/^[a-z0-9-]{1,64}$/.test(value))return [];
   return [{tags:{contains:salesFilterTag(key,value)}}];
  });
  if(validProduct) tagFilters.push({tags:{contains:productTag(validProduct)}});
  const rawPage=Number(searchParams.get("page")||1);
  if(!Number.isInteger(rawPage)||rawPage<1||rawPage>10000)return NextResponse.json({error:"Página no válida"},{status:400});
  const pageSize=50,skip=(rawPage-1)*pageSize;
  const where={userId,...(network&&network!=="all"?{network}:{}),...(status&&status!=="all"?{status}:{}),...(tagFilters.length?{AND:tagFilters}:{}),
   ...(search?{OR:[{firstName:{contains:search}},{lastName:{contains:search}},{company:{contains:search}},{jobTitle:{contains:search}},{email:{contains:search}}]}:{})};
  const [contacts,total]=await Promise.all([
   prisma.contact.findMany({where,orderBy:{createdAt:"desc"},skip,take:pageSize}),
   prisma.contact.count({where})
  ]);
  return NextResponse.json({contacts,total,page:rawPage,pageSize,totalPages:Math.max(1,Math.ceil(total/pageSize))},{headers:{"Cache-Control":"private, no-store"}});
 }catch{return NextResponse.json({error:"CRM no disponible"},{status:503});}
}
export async function POST(request:NextRequest){
 const userId=await identity(request);if(!userId)return NextResponse.json({error:"Unauthorized"},{status:401});
 let data:unknown;try{data=await request.json();}catch{return NextResponse.json({error:"JSON inválido"},{status:400});}
 if(!data||typeof data!=="object")return NextResponse.json({error:"Datos inválidos"},{status:400});
 const p=data as Record<string,unknown>;
 if(typeof p.firstName!=="string"||!p.firstName.trim()||p.firstName.length>120)return NextResponse.json({error:"Nombre obligatorio"},{status:400});
 const text=(key:string)=>typeof p[key]==="string"?(p[key] as string).slice(0,500):null;
 const salesProduct=p.salesProduct===undefined||p.salesProduct===null?null:p.salesProduct;
 if(salesProduct!==null&&!isSalesTargetId(salesProduct))return NextResponse.json({error:"Proyecto comercial no válido"},{status:400});
 const validSalesProduct = salesProduct && isSalesTargetId(salesProduct) ? salesProduct : null;
 const email=text("email")?.trim().toLowerCase()||null;
 const profileUrl=text("profileUrl")?.trim()||null;
 let tags:string[];
 try { tags=mergeSalesTags(Array.isArray(p.tags)?p.tags:[],{salesProduct,salesFilters:p.salesFilters&&typeof p.salesFilters==="object"&&!Array.isArray(p.salesFilters)?p.salesFilters:{}}); }
 catch(error){ return NextResponse.json({error:error instanceof Error?error.message:"Clasificación no válida"},{status:400}); }
 try{
  const identityFilters = [
   ...(email ? [{email}] : []),
   ...(profileUrl ? [{profileUrl}] : [])
  ];
  if(identityFilters.length){
   const duplicate=await prisma.contact.findFirst({
    where:{userId,...(validSalesProduct?{tags:{contains:productTag(validSalesProduct)}}:{}),OR:identityFilters},
    select:{id:true,firstName:true,lastName:true,company:true}
   });
   if(duplicate)return NextResponse.json({error:"Este correo o perfil ya está guardado para esta herramienta.",duplicate:{id:duplicate.id,name:duplicate.company||[duplicate.firstName,duplicate.lastName].filter(Boolean).join(" ")}},{status:409});
  }
  const contact=await prisma.contact.create({data:{
   userId,firstName:p.firstName.trim(),lastName:text("lastName"),email,
   company:text("company"),jobTitle:text("jobTitle"),network:text("network")||"other",
   phone:text("phone"),notes:text("notes"),profileUrl, tags:JSON.stringify(tags),status:"new",score:0,
  }});
  return NextResponse.json(contact,{status:201});
 }catch{return NextResponse.json({error:"No se pudo guardar el contacto"},{status:503});}
}

export async function PATCH(request:NextRequest){
 const userId=await identity(request);if(!userId)return NextResponse.json({error:"Unauthorized"},{status:401});
 let body:unknown;try{body=await request.json();}catch{return NextResponse.json({error:"JSON inválido"},{status:400});}
 if(!body||typeof body!=="object"||Array.isArray(body))return NextResponse.json({error:"Datos inválidos"},{status:400});
 const p=body as Record<string,unknown>,allowed=["id","notes","status","salesProduct","salesFilters"];
 if(Object.keys(p).some(key=>!allowed.includes(key))||typeof p.id!=="string"||!p.id.trim()||p.id.length>200)return NextResponse.json({error:"Actualización no válida"},{status:400});
 const hasNotes=Object.prototype.hasOwnProperty.call(p,"notes"),hasStatus=Object.prototype.hasOwnProperty.call(p,"status"),hasProduct=Object.prototype.hasOwnProperty.call(p,"salesProduct"),hasFilters=Object.prototype.hasOwnProperty.call(p,"salesFilters");
 if(!hasNotes&&!hasStatus&&!hasProduct&&!hasFilters)return NextResponse.json({error:"No hay cambios que guardar"},{status:400});
 if(hasNotes&&(typeof p.notes!=="string"||p.notes.length>8000))return NextResponse.json({error:"Notas no válidas"},{status:400});
 const statuses=["new","contacted","replied","qualified","converted","lost"];
 if(hasStatus&&(typeof p.status!=="string"||!statuses.includes(p.status)))return NextResponse.json({error:"Estado comercial no válido"},{status:400});
 if(hasProduct&&p.salesProduct!==null&&p.salesProduct!==""&&!isSalesTargetId(p.salesProduct))return NextResponse.json({error:"Proyecto comercial no válido"},{status:400});
 if(hasFilters){
  if(!p.salesFilters||typeof p.salesFilters!=="object"||Array.isArray(p.salesFilters))return NextResponse.json({error:"Filtros comerciales no válidos"},{status:400});
  const filters=p.salesFilters as Record<string,unknown>;
  if(Object.keys(filters).some(key=>!FILTER_KEYS.includes(key as typeof FILTER_KEYS[number])||!(typeof filters[key]==="string"||filters[key]===null)||(typeof filters[key]==="string"&&(filters[key] as string).length>160)))return NextResponse.json({error:"Filtros comerciales no válidos"},{status:400});
 }
 try{
  const contact=await prisma.$transaction(async tx=>{
   const where={id:p.id as string,userId};
   const current=await tx.contact.findFirst({where});
   if(!current)return null;
   const update:Record<string,unknown>={};
   if(hasNotes)update.notes=(p.notes as string).trim();
   if(hasStatus)update.status=p.status;
   if(hasProduct||hasFilters){
    let existing:unknown=[];
    try{existing=JSON.parse(current.tags||"[]");}catch{throw new Error("Las etiquetas heredadas de este contacto no se pueden interpretar; no se ha modificado.");}
    const changes:Record<string,unknown>={};
    if(hasProduct)changes.salesProduct=p.salesProduct===""?null:p.salesProduct;
    if(hasFilters)changes.salesFilters=p.salesFilters;
    update.tags=JSON.stringify(mergeSalesTags(existing,changes));
   }
   const result=await tx.contact.updateMany({where,data:update as never});
   if(result.count!==1)return null;
   return tx.contact.findFirst({where});
  });
  if(!contact)return NextResponse.json({error:"Contacto no encontrado o clasificación heredada no válida"},{status:404});
  return NextResponse.json(contact);
 }catch{return NextResponse.json({error:"No se pudo guardar la ficha. No se ha confirmado el cambio."},{status:503});}
}
