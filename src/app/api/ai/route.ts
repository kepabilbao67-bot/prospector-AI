import {NextRequest,NextResponse} from "next/server";
import {SESSION_COOKIE,verifySession} from "@/lib/session";
import {generateMessage,generateVariations,calculateLeadScore,generateCampaignStrategy,OBJECTION_HANDLERS,type AIContext} from "@/lib/ai";

const text=(value:unknown,max=500)=>typeof value==="string"?value.slice(0,max):"";
export async function POST(request:NextRequest){
 const session=await verifySession(request.cookies.get(SESSION_COOKIE)?.value);
 if(!session)return NextResponse.json({error:"Unauthorized"},{status:401});
 let body:unknown;
 try{body=await request.json();}catch{return NextResponse.json({error:"JSON inválido"},{status:400});}
 if(!body||typeof body!=="object"||Array.isArray(body))return NextResponse.json({error:"Solicitud inválida"},{status:400});
 const input=body as Record<string,unknown>,action=input.action;
 try{
  switch(action){
   case "generate_message":
   case "generate_variations":{
    const raw=input.context;
    if(!raw||typeof raw!=="object"||Array.isArray(raw))return NextResponse.json({error:"Contexto inválido"},{status:400});
    const context=raw as Record<string,unknown>,contact=context.contact;
    if(!contact||typeof contact!=="object"||Array.isArray(contact))return NextResponse.json({error:"Contacto inválido"},{status:400});
    const person=contact as Record<string,unknown>;
    const tone=context.tone,language=context.language,messageType=context.messageType;
    if(typeof person.firstName!=="string"||person.firstName.length>120||typeof person.network!=="string"||person.network.length>40)return NextResponse.json({error:"Datos del contacto no válidos"},{status:400});
    if(!["professional","casual","friendly","direct","creative"].includes(String(tone)))return NextResponse.json({error:"Tono no válido"},{status:400});
    if(!["es","en"].includes(String(language)))return NextResponse.json({error:"Idioma no válido"},{status:400});
    if(!["connection","first_message","follow_up","proposal","closing","cold_email"].includes(String(messageType)))return NextResponse.json({error:"Tipo de mensaje no válido"},{status:400});
    const safeContext:AIContext={
     contact:{firstName:person.firstName,lastName:text(person.lastName,120),company:text(person.company,160),jobTitle:text(person.jobTitle,120),network:person.network,notes:text(person.notes,1000)},
     tone:tone as AIContext["tone"],language:language as AIContext["language"],messageType:messageType as AIContext["messageType"],
     ...(context.campaign&&typeof context.campaign==="object"?{campaign:context.campaign as AIContext["campaign"]}:{}),
     ...(context.product&&typeof context.product==="object"?{product:context.product as AIContext["product"]}:{})
    };
    if(action==="generate_message")return NextResponse.json(generateMessage(safeContext));
    const count=typeof input.count==="number"&&Number.isInteger(input.count)?Math.max(1,Math.min(5,input.count)):3;
    return NextResponse.json(generateVariations(safeContext,count));
   }
   case "score_lead":{
    if(!input.contact||typeof input.contact!=="object"||Array.isArray(input.contact))return NextResponse.json({error:"Contacto inválido"},{status:400});
    const p=input.contact as Record<string,unknown>;
    return NextResponse.json(calculateLeadScore({firstName:text(p.firstName,120),lastName:text(p.lastName,120),company:text(p.company,160),jobTitle:text(p.jobTitle,120),network:text(p.network,40),status:text(p.status,30)}));
   }
   case "generate_strategy":{
    if(!input.params||typeof input.params!=="object"||Array.isArray(input.params))return NextResponse.json({error:"Parámetros de campaña inválidos"},{status:400});
    const p=input.params as Record<string,unknown>;
    const objectives=["get_clients","sell_product","grow_network","brand_awareness"] as const;
    const effortLevels=["low","medium","high"] as const;
    if(typeof p.objective!=="string"||!objectives.includes(p.objective as typeof objectives[number]))return NextResponse.json({error:"Objetivo no válido"},{status:400});
    if(typeof p.dailyBudgetTime!=="string"||!effortLevels.includes(p.dailyBudgetTime as typeof effortLevels[number]))return NextResponse.json({error:"Nivel de esfuerzo no válido"},{status:400});
    const rawProduct=p.product&&typeof p.product==="object"&&!Array.isArray(p.product)?p.product as Record<string,unknown>:undefined;
    return NextResponse.json(generateCampaignStrategy({
     network:text(p.network,40),
     objective:p.objective as typeof objectives[number],
     product:rawProduct?{name:text(rawProduct.name,160),price:text(rawProduct.price,80)}:undefined,
     dailyBudgetTime:p.dailyBudgetTime as typeof effortLevels[number]
    }));
   }
   case "handle_objection":{
    const message=text(input.message,3000);if(!message.trim())return NextResponse.json({error:"Mensaje de objeción obligatorio"},{status:400});
    const language=input.language==="en"?"en":"es",lower=message.toLowerCase();
    for(const [type,handler] of Object.entries(OBJECTION_HANDLERS)){
     if(handler.trigger.some(trigger=>lower.includes(trigger))){
      const responses=handler.responses[language]||handler.responses.es;
      const response=responses[Math.floor(Math.random()*responses.length)]
       .replace(/\{firstName\}/g,text(input.contactName,120))
       .replace(/\{product\}/g,text(input.product,160)||"nuestra solución")
       .replace(/\{price\}/g,text(input.price,80))
       .replace(/\{benefit\}/g,text(input.benefit,200)||"mejorar resultados")
       .replace(/\{timeline\}/g,text(input.timeline,100)||"poco tiempo");
      return NextResponse.json({type,response,confidence:85});
     }
    }
    return NextResponse.json({type:"unknown",response:"No se detectó una objeción específica",confidence:30});
   }
   default:return NextResponse.json({error:"Acción de IA no permitida"},{status:400});
  }
 }catch{return NextResponse.json({error:"No se pudo generar el contenido IA"},{status:503});}
}
