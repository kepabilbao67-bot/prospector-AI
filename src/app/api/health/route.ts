import {NextResponse} from "next/server";

export const dynamic = "force-dynamic";
export async function GET(){
 const authProviderSetting=(process.env.PROSPECTOR_AUTH_PROVIDER||"prisma").toLowerCase();
 const authImplementation="prisma-bcrypt";
 const databaseConfigured=Boolean(process.env.TURSO_DATABASE_URL||process.env.DATABASE_URL||process.env.POSTGRES_URL);
 const headers={"Cache-Control":"no-store, private","Pragma":"no-cache"};
 if(!databaseConfigured){
  return NextResponse.json({
   status:"blocked",
   database:{configured:false,reachable:false},
   auth:{configured:authProviderSetting==="prisma"||Boolean(process.env.SESSION_SECRET||process.env.PROSPECTOR_SESSION_SECRET||process.env.AUTH_SECRET),providerSetting:authProviderSetting,implementation:authImplementation,compatible:authProviderSetting==="prisma"},
   reason:authProviderSetting==="supabase"?"auth_provider_mismatch":"persistent_database_not_configured"
  },{status:503,headers});
 }
 try{
  const prisma=(await import("@/lib/prisma")).default;
  await prisma.$queryRaw`SELECT 1`;
  const compatible=authProviderSetting==="prisma";
  return NextResponse.json({
   status:compatible?"ready":"blocked",
   database:{configured:true,reachable:true},
   auth:{configured:true,providerSetting:authProviderSetting,implementation:authImplementation,compatible},
   reason:compatible?null:"auth_provider_mismatch"
  },{status:compatible?200:503,headers});
 }catch{
  return NextResponse.json({
   status:"blocked",
   database:{configured:true,reachable:false},
   auth:{configured:Boolean(process.env.SESSION_SECRET||process.env.PROSPECTOR_SESSION_SECRET||process.env.AUTH_SECRET),providerSetting:authProviderSetting,implementation:authImplementation,compatible:authProviderSetting==="prisma"},
   reason:"database_unreachable"
  },{status:503,headers});
 }
}
