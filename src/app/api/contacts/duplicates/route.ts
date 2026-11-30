import {NextRequest,NextResponse} from "next/server";
import prisma from "@/lib/prisma";
import {SESSION_COOKIE,verifySession} from "@/lib/session";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 const session=await verifySession(request.cookies.get(SESSION_COOKIE)?.value);
 if(!session)return NextResponse.json({error:"Unauthorized"},{status:401});
 try{
  const contacts=await prisma.contact.findMany({where:{userId:session.userId},select:{id:true,firstName:true,lastName:true,email:true,company:true,network:true,profileUrl:true,tags:true},take:5000});
  const groups=new Map<string,typeof contacts>();
  for(const contact of contacts){
   let products:string[]=[];
   try{const tags=JSON.parse(contact.tags||"[]");if(Array.isArray(tags))products=tags.filter((tag):tag is string=>typeof tag==="string"&&tag.startsWith("product:"));}catch{}
   const productScopes=products.length?products:["product:unassigned"];
   const keys=new Set<string>();
   for(const scope of productScopes){
    if(contact.email)keys.add(scope+"|email:"+contact.email.trim().toLowerCase());
    if(contact.profileUrl)keys.add(scope+"|profile:"+contact.profileUrl.trim().toLowerCase().replace(/\/$/,""));
    if(contact.company)keys.add(scope+"|name-company:"+[contact.firstName,contact.lastName||"",contact.company].join("|").toLowerCase().trim());
   }
   for(const key of keys){const current=groups.get(key)||[];current.push(contact);groups.set(key,current);}
  }
  const duplicates=[...groups.entries()].filter(([,items])=>items.length>1).map(([key,items])=>({
   ids:[...new Set(items.map(item=>item.id))],
   product:key.split("|")[0].replace("product:",""),
   reason:key.includes("|email:")?"Mismo correo en la misma herramienta":key.includes("|profile:")?"Mismo perfil en la misma herramienta":"Mismo nombre y empresa en la misma herramienta",
   contacts:[...new Map(items.map(item=>[item.id,item])).values()]
  })).filter(item=>item.ids.length>1);
  return NextResponse.json({duplicates,totalDuplicates:duplicates.length},{headers:{"Cache-Control":"private, no-store"}});
 }catch{return NextResponse.json({error:"No se pudieron revisar los duplicados reales."},{status:503});}
}
