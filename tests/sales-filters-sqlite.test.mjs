import test from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";

test("CRM tags filter by product, municipality, sector and size without crossing users", async () => {
  assert.ok(process.env.DATABASE_URL?.startsWith("file:/tmp/"), "CI must use an isolated temporary SQLite database");
  const prisma = new PrismaClient();
  const createdUsers = [];
  try {
    const owner = await prisma.user.create({data:{email:"owner-sales-filter@example.test",name:"Owner test",password:"$2-test-hash"}});
    createdUsers.push(owner.id);
    const other = await prisma.user.create({data:{email:"other-sales-filter@example.test",name:"Other test",password:"$2-test-hash"}});
    createdUsers.push(other.id);

    const ownerContact = await prisma.contact.create({data:{
      userId:owner.id,firstName:"Instalaciones",lastName:"Norte",company:"Instalaciones Norte",
      email:"ventas@instalaciones-norte.example.test",jobTitle:"Gerencia",network:"other",status:"new",
      tags:JSON.stringify(["product:electric","city:bilbao","sector:instalaciones-electricas","size:small","need:presupuestos-albaranes"])
    }});
    await prisma.contact.create({data:{
      userId:owner.id,firstName:"Administración",lastName:"Getxo",company:"Fincas Getxo",
      email:"contacto@fincas-getxo.example.test",jobTitle:"Administrador",network:"other",status:"new",
      tags:JSON.stringify(["product:fincas","city:barakaldo","sector:administradores-de-fincas","size:micro","need:incidencias-comunidades"])
    }});
    const foreignContact = await prisma.contact.create({data:{
      userId:other.id,firstName:"Instalaciones",lastName:"Bilbao",company:"Instalaciones Bilbao",
      email:"otro@example.test",jobTitle:"Gerencia",network:"other",status:"new",
      tags:JSON.stringify(["product:electric","city:bilbao","sector:instalaciones-electricas","size:small","need:presupuestos-albaranes"])
    }});

    const matching = await prisma.contact.findMany({where:{
      userId:owner.id,
      AND:[
        {tags:{contains:"product:electric"}},
        {tags:{contains:"city:bilbao"}},
        {tags:{contains:"sector:instalaciones-electricas"}},
        {tags:{contains:"size:small"}},
        {tags:{contains:"need:presupuestos-albaranes"}}
      ],
      OR:[
        {firstName:{contains:"Instalaciones"}},
        {lastName:{contains:"Instalaciones"}},
        {company:{contains:"Instalaciones"}},
        {jobTitle:{contains:"Instalaciones"}},
        {email:{contains:"Instalaciones"}}
      ]
    }});
    assert.equal(matching.length,1);
    assert.equal(matching[0].company,"Instalaciones Norte");
    assert.equal(matching[0].userId,owner.id);

    const duplicateWithinProduct = await prisma.contact.findFirst({where:{
      userId:owner.id,
      tags:{contains:"product:electric"},
      email:"ventas@instalaciones-norte.example.test"
    }});
    assert.equal(duplicateWithinProduct?.id,ownerContact.id,"same user/product/email must be detected as a duplicate");
    const sameEmailDifferentProduct = await prisma.contact.findFirst({where:{
      userId:owner.id,
      tags:{contains:"product:fincas"},
      email:"ventas@instalaciones-norte.example.test"
    }});
    assert.equal(sameEmailDifferentProduct,null,"same email may be a separate opportunity for another product");

    const otherOwnersLeads = await prisma.contact.findMany({where:{
      userId:owner.id,AND:[{tags:{contains:"product:electric"}}]
    }});
    assert.equal(otherOwnersLeads.length,1,"owner must not receive another user's matching contact");

    const noCrossTenant = await prisma.contact.findMany({where:{
      userId:owner.id,AND:[{tags:{contains:"product:fincas"}},{tags:{contains:"city:bilbao"}}]
    }});
    assert.equal(noCrossTenant.length,0);

    const ownerUpdate = await prisma.contact.updateMany({
      where:{id:ownerContact.id,userId:owner.id},
      data:{tags:JSON.stringify(["custom:from-import","product:fincas","city:getxo","sector:administradores-de-fincas","size:micro","need:incidencias-comunidades"])}
    });
    assert.equal(ownerUpdate.count,1,"owner must be able to update their own classification");
    const updatedOwnerContact = await prisma.contact.findFirst({where:{id:ownerContact.id,userId:owner.id}});
    assert.ok(updatedOwnerContact?.tags.includes("product:fincas"));
    assert.equal((await prisma.contact.findMany({where:{userId:owner.id,AND:[{tags:{contains:"product:fincas"}},{tags:{contains:"city:barakaldo"}}]}})).length,1);

    const foreignUpdate = await prisma.contact.updateMany({
      where:{id:foreignContact.id,userId:owner.id},
      data:{tags:JSON.stringify(["product:general"])}
    });
    assert.equal(foreignUpdate.count,0,"owner must not update another user's contact");
    const unchangedForeign = await prisma.contact.findFirst({where:{id:foreignContact.id,userId:other.id}});
    assert.ok(unchangedForeign?.tags.includes("product:electric"));
    assert.ok(!unchangedForeign?.tags.includes("product:general"));

    const ownerCampaign = await prisma.campaign.create({data:{
      userId:owner.id,name:"Borrador Electricista",description:"Test aislado",network:"email",status:"draft",
      settings:JSON.stringify({salesProduct:"electric"}),stats:JSON.stringify({sent:0,replied:0,converted:0}),
      campaignContacts:{create:[{contactId:ownerContact.id,status:"pending"}]},
      steps:{create:[{order:0,type:"message",network:"email",delayHours:24,config:JSON.stringify({draft:true})}]}
    }});
    const foreignCampaign = await prisma.campaign.create({data:{
      userId:other.id,name:"Borrador ajeno",network:"email",status:"draft",
      settings:JSON.stringify({salesProduct:"fincas"}),stats:"{}"
    }});
    const ownerCampaigns = await prisma.campaign.findMany({where:{userId:owner.id},include:{steps:true,campaignContacts:true}});
    assert.equal(ownerCampaigns.length,1);
    assert.equal(ownerCampaigns[0].id,ownerCampaign.id);
    assert.equal(ownerCampaigns[0].steps.length,1);
    assert.equal(ownerCampaigns[0].campaignContacts.length,1);
    assert.equal(ownerCampaigns[0].campaignContacts[0].contactId,ownerContact.id);
    assert.equal((await prisma.campaign.findMany({where:{id:foreignCampaign.id,userId:owner.id}})).length,0,"another user's campaign must not be readable");
    assert.equal((await prisma.campaign.findFirst({where:{id:ownerCampaign.id,userId:other.id}})),null,"foreign account must not read owner campaign");
  } finally {
    for (const userId of createdUsers) {
      await prisma.contact.deleteMany({where:{userId}});
      await prisma.user.delete({where:{id:userId}}).catch(()=>{});
    }
    await prisma.$disconnect();
  }
});
