import {NextRequest,NextResponse} from "next/server";
import {SESSION_COOKIE,verifySession} from "@/lib/session";

export async function proxy(request:NextRequest){
 const path=request.nextUrl.pathname;
 if(path==="/login"||path==="/access-required"||path==="/api/health"||path==="/api/auth/login"||path==="/api/auth/logout")return NextResponse.next();
 const session=await verifySession(request.cookies.get(SESSION_COOKIE)?.value);
 if(!session){
  if(path.startsWith("/api/"))return NextResponse.json({error:"Unauthorized"},{status:401});
  const loginUrl=new URL("/login",request.url);
  loginUrl.searchParams.set("from",path);
  return NextResponse.redirect(loginUrl);
 }
 const campaignDetailApi=path.startsWith("/api/campaigns/")&&path.split("/").length===4;
 const safePrivateApi=path==="/api/contacts"||path==="/api/campaigns"||path==="/api/ai"||path==="/api/templates"||path==="/api/analytics"||path==="/api/daily-summary"||path==="/api/contacts/duplicates"||campaignDetailApi;
 if(path.startsWith("/api/")&&!safePrivateApi)return NextResponse.json({error:"Endpoint pending tenant isolation"},{status:503});
 return NextResponse.next();
}
export const config={matcher:["/((?!_next/static|_next/image|favicon.ico|manifest.json|icons/|sw.js).*)"]};
