import {NextRequest,NextResponse} from "next/server";
import prisma from "@/lib/prisma";
import {SESSION_COOKIE,verifySession} from "@/lib/session";
import {isSalesTargetId,productTag} from "@/lib/sales-targets";
const FILTER_KEYS = ["city","sector","size","need"] as const;
function filterTag(key:string,value:string){return key+":"+value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,64);}
async function identity(request:NextRequest){return (await verifySession(request.cookies.get(SESSION_COOKIE)?.value))?.userId;}
export async function GET(request:NextRequest){
 const userId=await identity(request);if(!userId)return NextResponse.json({error:"Unauthorized"},{status:401});
 try {
  const {searchParams}=new URL(request.url);
  const network=searchParams.get("network"), status=searchParams.get("status"), search=searchParams.get("search"), product=searchParams.get("product");
  const validProduct = product && product!=="all" && isSalesTargetId(product) ? product : null;
  if(product && product!=="all" && !validProduct) return NextResponse.json({error:"Filtro de proyecto no válido"},{status:400});
  const tagFilters: {tags:{contains:string}}[] = FILTER_KEYS.flatMap(key => { const value=searchParams.get(key); return value && value!=="all" && /^[a-z0-9-]{1,64}$/.test(value) ? [{tags:{contains:filterTag(key,value)}}] : []; });
  if(product && product!=="all") tagFilters.push({tags:{contains:productTag(product)}});
  const contacts=await prisma.contact.findMany({
   where:{userId,...(network&&network!=="all"?{network}:{}),...(status&&status!=="all"?{status}:{}),...(tagFilters.length?{AND:tagFilters}:{}),
    ...(search?{OR:[{firstName:{contains:search}},{lastName:{contains:search}},{company:{contains:search}}]}:{})},
   orderBy:{createdAt:"desc"},take:50
  });
  return NextResponse.json({contacts,total:contacts.length,page:1,totalPages:1});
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
 const existingTags=Array.isArray(p.tags)?p.tags.filter((tag):tag is string=>typeof tag==="string").slice(0,30):[];
 const filters=p.salesFilters && typeof p.salesFilters==="object"&&!Array.isArray(p.salesFilters)?p.salesFilters as Record<string,unknown>:{};
 const filterTags=FILTER_KEYS.flatMap(key=>{const value=filters[key];return typeof value==="string"&&value.trim()?[filterTag(key,value)]:[];});
 const tags=[...new Set([...existingTags,...(salesProduct?[productTag(salesProduct)]:[]),...filterTags])];
 try{
  const contact=await prisma.contact.create({data:{
   userId,firstName:p.firstName.trim(),lastName:text("lastName"),email:text("email"),
   company:text("company"),jobTitle:text("jobTitle"),network:text("network")||"other",
   phone:text("phone"),notes:text("notes"),profileUrl:text("profileUrl"),tags:JSON.stringify(tags),status:"new",score:0,
  }});
  return NextResponse.json(contact,{status:201});
 }catch{return NextResponse.json({error:"No se pudo guardar el contacto"},{status:503});}
}
