import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {setTimeout as delay} from "node:timers/promises";
import {PrismaClient} from "@prisma/client";
import {hash} from "bcryptjs";

test("HTTP auth, CRM and campaign APIs enforce per-user ownership",async()=>{
 assert.ok(process.env.DATABASE_URL?.startsWith("file:/tmp/"),"HTTP integration must use a temporary SQLite database");
 assert.ok((process.env.AUTH_SECRET||"").length>=32,"CI must provide a test-only signing secret");
 const prisma=new PrismaClient();
 const suffix=String(Date.now());
 const users=[];
 const port=31487;
 const origin=`http://127.0.0.1:${port}`;
 let server;
 try{
  const password="Only-Test-Pass-42!";
  const passwordHash=await hash(password,4);
  const owner=await prisma.user.create({data:{email:`owner-${suffix}@example.test`,name:"Owner HTTP test",password:passwordHash}});
  users.push(owner.id);
  const other=await prisma.user.create({data:{email:`other-${suffix}@example.test`,name:"Other HTTP test",password:passwordHash}});
  users.push(other.id);

  server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-p",String(port)],{
   env:{...process.env,NODE_ENV:"production",PORT:String(port)},stdio:"ignore",windowsHide:true
  });
  let ready=false;
  for(let i=0;i<100;i++){
   if(server.exitCode!==null)throw new Error("Next.js server exited before readiness");
   try{const response=await fetch(origin+"/login",{redirect:"manual"});if(response.status===200){ready=true;break;}}catch{}
   await delay(250);
  }
  assert.ok(ready,"Next.js production server did not become ready");

  const healthResponse=await fetch(origin+"/api/health",{redirect:"manual"});
  assert.equal(healthResponse.status,200,"HTTP test database should be reported ready");
  const health=await healthResponse.json();
  assert.equal(health.status,"ready");
  assert.equal(health.database.configured,true);
  assert.equal(health.database.reachable,true);
  assert.equal(health.auth.compatible,true);

  const anonymousApi=await fetch(origin+"/api/contacts",{redirect:"manual"});
  assert.equal(anonymousApi.status,401,"anonymous CRM API must return 401");
  const anonymousAi=await fetch(origin+"/api/ai",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"generate_strategy",params:{}})});
  assert.equal(anonymousAi.status,401,"anonymous AI API must return 401");
  const anonymousPage=await fetch(origin+"/contacts",{redirect:"manual"});
  assert.equal(anonymousPage.status,307,"anonymous CRM page must redirect");
  assert.equal(new URL(anonymousPage.headers.get("location"),origin).pathname,"/login");

  async function login(email){
   const response=await fetch(origin+"/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password}),redirect:"manual"});
   assert.equal(response.status,200,"valid user credentials should log in");
   const body=await response.json();assert.equal(body.ok,true);
   const setCookie=(response.headers.getSetCookie?.()||[response.headers.get("set-cookie")||""]).join("; ");
   assert.match(setCookie,/prospector_session=/);
   assert.match(setCookie,/HttpOnly/i);
   assert.match(setCookie,/SameSite=Lax/i);
   const cookie=setCookie.split(";")[0];
   assert.ok(cookie.startsWith("prospector_session="));
   return cookie;
  }
  const ownerCookie=await login(owner.email);
  const otherCookie=await login(other.email);

  await prisma.analyticsEvent.create({data:{userId:owner.id,network:"email",eventType:"message_sent",metadata:"{}"}});
  await prisma.analyticsEvent.create({data:{userId:other.id,network:"linkedin",eventType:"conversion",metadata:"{}"}});
  const ownerAnalyticsResponse=await fetch(origin+"/api/analytics?days=30",{headers:{cookie:ownerCookie}});
  assert.equal(ownerAnalyticsResponse.status,200);
  const ownerAnalytics=await ownerAnalyticsResponse.json();
  assert.equal(ownerAnalytics.stats.messagesSent,1);
  assert.equal(ownerAnalytics.stats.conversions,0);
  const otherAnalyticsResponse=await fetch(origin+"/api/analytics?days=30",{headers:{cookie:otherCookie}});
  assert.equal(otherAnalyticsResponse.status,200);
  const otherAnalytics=await otherAnalyticsResponse.json();
  assert.equal(otherAnalytics.stats.messagesSent,0);
  assert.equal(otherAnalytics.stats.conversions,1);

  const ownerSummaryResponse=await fetch(origin+"/api/daily-summary",{headers:{cookie:ownerCookie}});
  assert.equal(ownerSummaryResponse.status,200);
  const ownerSummary=await ownerSummaryResponse.json();
  assert.equal(ownerSummary.stats.messagesSent,1);
  assert.equal(ownerSummary.stats.totalContacts,0);

  const createTemplate=await fetch(origin+"/api/templates",{method:"POST",headers:{cookie:ownerCookie,"Content-Type":"application/json"},body:JSON.stringify({
   name:"Seguimiento Electricista",network:"email",type:"email",subject:"Una idea para {{company}}",content:"Hola {{firstName}}, podemos ayudarte con presupuestos y albaranes."
  })});
  assert.equal(createTemplate.status,201);
  const template=await createTemplate.json();assert.ok(template.id);assert.equal(template.userId,owner.id);
  const ownerTemplates=await fetch(origin+"/api/templates",{headers:{cookie:ownerCookie}});
  assert.equal(ownerTemplates.status,200);assert.equal((await ownerTemplates.json()).templates.length,1);
  const otherTemplates=await fetch(origin+"/api/templates",{headers:{cookie:otherCookie}});
  assert.equal(otherTemplates.status,200);assert.equal((await otherTemplates.json()).templates.length,0);

  await prisma.analyticsEvent.create({data:{userId:owner.id,network:"email",eventType:"message_sent",metadata:"{}"}});
  await prisma.analyticsEvent.create({data:{userId:other.id,network:"linkedin",eventType:"conversion",metadata:"{}"}});
  const ownerAnalyticsResponse=await fetch(origin+"/api/analytics?days=30",{headers:{cookie:ownerCookie}});
  assert.equal(ownerAnalyticsResponse.status,200);
  const ownerAnalytics=await ownerAnalyticsResponse.json();
  assert.equal(ownerAnalytics.stats.messagesSent,1);
  assert.equal(ownerAnalytics.stats.conversions,0);
  const otherAnalyticsResponse=await fetch(origin+"/api/analytics?days=30",{headers:{cookie:otherCookie}});
  assert.equal(otherAnalyticsResponse.status,200);
  const otherAnalytics=await otherAnalyticsResponse.json();
  assert.equal(otherAnalytics.stats.messagesSent,0);
  assert.equal(otherAnalytics.stats.conversions,1);

  const ownerSummaryResponse=await fetch(origin+"/api/daily-summary",{headers:{cookie:ownerCookie}});
  assert.equal(ownerSummaryResponse.status,200);
  const ownerSummary=await ownerSummaryResponse.json();
  assert.equal(ownerSummary.stats.messagesSent,1);
  assert.equal(ownerSummary.stats.totalContacts,0);

  const createTemplate=await fetch(origin+"/api/templates",{method:"POST",headers:{cookie:ownerCookie,"Content-Type":"application/json"},body:JSON.stringify({
   name:"Seguimiento Electricista",network:"email",type:"email",subject:"Una idea para {{company}}",content:"Hola {{firstName}}, podemos ayudarte con presupuestos y albaranes."
  })});
  assert.equal(createTemplate.status,201);
  const template=await createTemplate.json();assert.ok(template.id);assert.equal(template.userId,owner.id);
  const ownerTemplates=await fetch(origin+"/api/templates",{headers:{cookie:ownerCookie}});
  assert.equal(ownerTemplates.status,200);assert.equal((await ownerTemplates.json()).templates.length,1);
  const otherTemplates=await fetch(origin+"/api/templates",{headers:{cookie:otherCookie}});
  assert.equal(otherTemplates.status,200);assert.equal((await otherTemplates.json()).templates.length,0);

  const strategyResponse=await fetch(origin+"/api/ai",{method:"POST",headers:{cookie:ownerCookie,"Content-Type":"application/json"},body:JSON.stringify({
   action:"generate_strategy",params:{network:"email",objective:"get_clients",product:{name:"Electricista 360",price:"Desde 49 €/mes"},dailyBudgetTime:"medium"}
  })});
  assert.equal(strategyResponse.status,200,"authenticated user should generate a local campaign strategy");
  const strategy=await strategyResponse.json();assert.ok(strategy.name);assert.ok(Array.isArray(strategy.steps));
  const messageResponse=await fetch(origin+"/api/ai",{method:"POST",headers:{cookie:ownerCookie,"Content-Type":"application/json"},body:JSON.stringify({
   action:"generate_message",context:{contact:{firstName:"Responsable",company:"Instalaciones Norte",network:"email"},product:{name:"Electricista 360",description:"Gestión de partes y albaranes",price:"Desde 49 €/mes",benefits:["Menos tareas manuales"]},tone:"professional",language:"es",messageType:"first_message"}
  })});
  assert.equal(messageResponse.status,200,"authenticated user should generate a message draft");
  assert.ok((await messageResponse.json()).message,"AI response must contain a message draft");

  const protectedPage=await fetch(origin+"/contacts",{headers:{cookie:ownerCookie},redirect:"manual"});
  assert.equal(protectedPage.status,200,"valid session should access the CRM page");

  const newContact=await fetch(origin+"/api/contacts",{method:"POST",headers:{cookie:ownerCookie,"Content-Type":"application/json"},body:JSON.stringify({
   firstName:"Instalaciones Norte",company:"Instalaciones Norte",email:`sales-${suffix}@example.test`,network:"other",
   salesProduct:"electric",salesFilters:{city:"Bilbao",sector:"Instalaciones eléctricas",size:"small",need:"Presupuestos y albaranes"}
  })});
  assert.equal(newContact.status,201,"owner should create a classified contact");
  const contact=await newContact.json();assert.ok(contact.id);
  assert.match(contact.tags,/product:electric/);
  assert.match(contact.tags,/city:bilbao/);

  const duplicate=await fetch(origin+"/api/contacts",{method:"POST",headers:{cookie:ownerCookie,"Content-Type":"application/json"},body:JSON.stringify({
   firstName:"Instalaciones Norte",company:"Instalaciones Norte",email:`sales-${suffix}@example.test`,network:"other",salesProduct:"electric"
  })});
  assert.equal(duplicate.status,409,"same email in the same project should be rejected as duplicate");

  const secondProduct=await fetch(origin+"/api/contacts",{method:"POST",headers:{cookie:ownerCookie,"Content-Type":"application/json"},body:JSON.stringify({
   firstName:"Instalaciones Norte",company:"Instalaciones Norte",email:`sales-${suffix}@example.test`,network:"other",salesProduct:"fincas"
  })});
  assert.equal(secondProduct.status,201,"same email may be a separate opportunity for another project");

  const ownerDuplicatesContact=await prisma.contact.create({data:{
   userId:owner.id,firstName:"Instalaciones Norte",company:"Instalaciones Norte",email:`sales-${suffix}@example.test`,network:"other",
   tags:JSON.stringify(["product:electric","city:bilbao","sector:instalaciones-electricas","size:small"])
  }});
  const ownerDuplicates=await fetch(origin+"/api/contacts/duplicates",{headers:{cookie:ownerCookie}});
  assert.equal(ownerDuplicates.status,200);
  const duplicatesBody=await ownerDuplicates.json();
  assert.ok(duplicatesBody.duplicates.some(group=>group.product==="electric"&&group.ids.includes(contact.id)&&group.ids.includes(ownerDuplicatesContact.id)));
  assert.ok(!duplicatesBody.duplicates.some(group=>group.product==="fincas"),"same email in a different product is a separate opportunity");
  const otherDuplicates=await fetch(origin+"/api/contacts/duplicates",{headers:{cookie:otherCookie}});
  assert.equal(otherDuplicates.status,200);assert.equal((await otherDuplicates.json()).totalDuplicates,0);

  const ownerDuplicatesContact=await prisma.contact.create({data:{
   userId:owner.id,firstName:"Instalaciones Norte",company:"Instalaciones Norte",email:`sales-${suffix}@example.test`,network:"other",
   tags:JSON.stringify(["product:electric","city:bilbao","sector:instalaciones-electricas","size:small"])
  }});
  const ownerDuplicates=await fetch(origin+"/api/contacts/duplicates",{headers:{cookie:ownerCookie}});
  assert.equal(ownerDuplicates.status,200);
  const duplicatesBody=await ownerDuplicates.json();
  assert.ok(duplicatesBody.duplicates.some(group=>group.product==="electric"&&group.ids.includes(contact.id)&&group.ids.includes(ownerDuplicatesContact.id)));
  assert.ok(!duplicatesBody.duplicates.some(group=>group.product==="fincas"),"same email on another product is a separate opportunity");
  const otherDuplicates=await fetch(origin+"/api/contacts/duplicates",{headers:{cookie:otherCookie}});
  assert.equal(otherDuplicates.status,200);assert.equal((await otherDuplicates.json()).totalDuplicates,0);

  const ownerRead=await fetch(origin+"/api/contacts?product=electric&city=bilbao&sector=instalaciones-electricas&size=small&need=presupuestos-y-albaranes",{headers:{cookie:ownerCookie}});
  assert.equal(ownerRead.status,200);
  const ownerData=await ownerRead.json();assert.equal(ownerData.contacts.length,1);assert.equal(ownerData.contacts[0].id,contact.id);

  const foreignRead=await fetch(origin+"/api/contacts",{headers:{cookie:otherCookie}});
  assert.equal(foreignRead.status,200);
  assert.equal((await foreignRead.json()).contacts.length,0,"other user must not see owner's contacts");

  const foreignUpdate=await fetch(origin+"/api/contacts",{method:"PATCH",headers:{cookie:otherCookie,"Content-Type":"application/json"},body:JSON.stringify({id:contact.id,status:"qualified",notes:"No autorizado"})});
  assert.equal(foreignUpdate.status,404,"other user must not update owner's contact");
  const ownerUpdate=await fetch(origin+"/api/contacts",{method:"PATCH",headers:{cookie:ownerCookie,"Content-Type":"application/json"},body:JSON.stringify({
   id:contact.id,status:"qualified",notes:"Preparar demostración",salesProduct:"fincas",salesFilters:{city:"Getxo",sector:"Administradores de fincas",size:"micro",need:"Incidencias y comunidades"}
  })});
  assert.equal(ownerUpdate.status,200);
  const updated=await ownerUpdate.json();assert.equal(updated.status,"qualified");assert.match(updated.tags,/product:fincas/);

  const campaignResponse=await fetch(origin+"/api/campaigns",{method:"POST",headers:{cookie:ownerCookie,"Content-Type":"application/json"},body:JSON.stringify({
   name:"Borrador HTTP test",description:"No enviar",network:"email",contactId:contact.id,
   settings:{salesProduct:"fincas"},steps:[{type:"message",network:"email",delayHours:24,config:{draft:true}}]
  })});
  assert.equal(campaignResponse.status,201);
  const campaign=await campaignResponse.json();assert.ok(campaign.id);assert.equal(campaign.status,"draft");
  assert.equal(campaign.steps.length,1);assert.equal(campaign.campaignContacts.length,1);

  const ownerCampaigns=await fetch(origin+"/api/campaigns",{headers:{cookie:ownerCookie}});
  assert.equal(ownerCampaigns.status,200);assert.equal((await ownerCampaigns.json()).campaigns.length,1);
  const otherCampaigns=await fetch(origin+"/api/campaigns",{headers:{cookie:otherCookie}});
  assert.equal(otherCampaigns.status,200);assert.equal((await otherCampaigns.json()).campaigns.length,0);
  const foreignCampaign=await fetch(origin+`/api/campaigns/${campaign.id}`,{headers:{cookie:otherCookie}});
  assert.equal(foreignCampaign.status,404);
  const activation=await fetch(origin+`/api/campaigns/${campaign.id}`,{method:"PUT",headers:{cookie:ownerCookie,"Content-Type":"application/json"},body:JSON.stringify({status:"active"})});
  assert.equal(activation.status,409,"campaign activation remains disabled");

  const logout=await fetch(origin+"/api/auth/logout",{method:"POST",headers:{cookie:ownerCookie}});
  assert.equal(logout.status,200);
  const clearedCookie=(logout.headers.getSetCookie?.()||[logout.headers.get("set-cookie")||""]).join("; ");
  assert.match(clearedCookie,/prospector_session=/);
  assert.match(clearedCookie,/Max-Age=0/i,"logout must expire the session cookie");
  const afterLogout=await fetch(origin+"/api/contacts");
  assert.equal(afterLogout.status,401,"browser requests without the cleared cookie must be unauthorized");

  console.log("PASS: anonymous block, HttpOnly login, owner-scoped CRM create/read/update, product filters, duplicate handling, campaign draft linking and tenant isolation, activation block, logout");
 }finally{
  if(server){server.kill();await Promise.race([new Promise(resolve=>server.once("exit",resolve)),delay(2000)]);}
  for(const userId of users){
   await prisma.contact.deleteMany({where:{userId}});
   await prisma.campaign.deleteMany({where:{userId}});
   await prisma.template.deleteMany({where:{userId}});
   await prisma.analyticsEvent.deleteMany({where:{userId}});
   await prisma.user.delete({where:{id:userId}}).catch(()=>{});
  }
  await prisma.$disconnect();
 }
});
