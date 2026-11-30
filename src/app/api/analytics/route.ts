import {NextRequest,NextResponse} from "next/server";
import prisma from "@/lib/prisma";
import {SESSION_COOKIE,verifySession} from "@/lib/session";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 const session=await verifySession(request.cookies.get(SESSION_COOKIE)?.value);
 if(!session)return NextResponse.json({error:"Unauthorized"},{status:401,headers:{"Cache-Control":"no-store"}});
 const daysParam=Number(new URL(request.url).searchParams.get("days")||30);
 const days=Number.isInteger(daysParam)?Math.max(1,Math.min(365,daysParam)):30;
 const since=new Date(Date.now()-days*24*60*60*1000);
 try{
  const events=await prisma.analyticsEvent.findMany({
   where:{userId:session.userId,createdAt:{gte:since}},
   orderBy:{createdAt:"asc"},take:10000
  });
  const stats={
   messagesSent:events.filter(e=>e.eventType==="message_sent").length,
   repliesReceived:events.filter(e=>e.eventType==="reply_received").length,
   connectionsAccepted:events.filter(e=>e.eventType==="connection_accepted").length,
   profilesViewed:events.filter(e=>e.eventType==="profile_viewed").length,
   conversions:events.filter(e=>e.eventType==="conversion").length
  };
  const networkStats:Record<string,Record<string,number>>={};
  for(const event of events){networkStats[event.network]??={};networkStats[event.network][event.eventType]=(networkStats[event.network][event.eventType]||0)+1;}
  const replyRate=stats.messagesSent>0?((stats.repliesReceived/stats.messagesSent)*100).toFixed(1):"0.0";
  const conversionRate=stats.messagesSent>0?((stats.conversions/stats.messagesSent)*100).toFixed(1):"0.0";
  return NextResponse.json({stats,replyRate,conversionRate,networkStats,totalEvents:events.length,periodDays:days},{headers:{"Cache-Control":"private, no-store"}});
 }catch{return NextResponse.json({error:"No se pudieron consultar tus eventos reales."},{status:503,headers:{"Cache-Control":"no-store"}});}
}
