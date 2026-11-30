import {NextRequest,NextResponse} from "next/server";
import prisma from "@/lib/prisma";
import {generateDailyInsights} from "@/lib/ai-templates";
import {SESSION_COOKIE,verifySession} from "@/lib/session";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 const session=await verifySession(request.cookies.get(SESSION_COOKIE)?.value);
 if(!session)return NextResponse.json({error:"Unauthorized"},{status:401});
 try{
  const today=new Date();today.setHours(0,0,0,0);
  const userId=session.userId;
  const [events,activeCampaigns,queuePending,totalContacts,newContactsToday]=await Promise.all([
   prisma.analyticsEvent.findMany({where:{userId,createdAt:{gte:today}},take:5000}),
   prisma.campaign.count({where:{userId,status:"active"}}),
   prisma.taskQueue.count({where:{userId,status:"pending"}}),
   prisma.contact.count({where:{userId}}),
   prisma.contact.count({where:{userId,createdAt:{gte:today}}})
  ]);
  const messagesSent=events.filter(e=>e.eventType==="message_sent").length;
  const repliesReceived=events.filter(e=>e.eventType==="reply_received").length;
  const conversions=events.filter(e=>e.eventType==="conversion").length;
  const networkCounts:Record<string,number>={};events.forEach(e=>{networkCounts[e.network]=(networkCounts[e.network]||0)+1;});
  const topNetwork=Object.entries(networkCounts).sort((a,b)=>b[1]-a[1])[0]?.[0]||"sin datos";
  const summary=generateDailyInsights({messagesSent,repliesReceived,conversions,topNetwork,activeCampaigns,queuePending});
  return NextResponse.json({...summary,stats:{messagesSent,repliesReceived,conversions,activeCampaigns,queuePending,totalContacts,newContactsToday,topNetwork}},{headers:{"Cache-Control":"private, no-store"}});
 }catch{return NextResponse.json({error:"No se pudo generar el resumen con datos reales."},{status:503});}
}
