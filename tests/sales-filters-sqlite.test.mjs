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

    await prisma.contact.create({data:{
      userId:owner.id,firstName:"Instalaciones",lastName:"Norte",company:"Instalaciones Norte",
      email:"ventas@instalaciones-norte.example.test",jobTitle:"Gerencia",network:"other",status:"new",
      tags:JSON.stringify(["product:electric","city:bilbao","sector:instalaciones-electricas","size:small","need:presupuestos-albaranes"])
    }});
    await prisma.contact.create({data:{
      userId:owner.id,firstName:"Administración",lastName:"Getxo",company:"Fincas Getxo",
      email:"contacto@fincas-getxo.example.test",jobTitle:"Administrador",network:"other",status:"new",
      tags:JSON.stringify(["product:fincas","city:getxo","sector:administradores-de-fincas","size:micro","need:incidencias-comunidades"])
    }});
    await prisma.contact.create({data:{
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

    const otherOwnersLeads = await prisma.contact.findMany({where:{
      userId:owner.id,AND:[{tags:{contains:"product:electric"}}]
    }});
    assert.equal(otherOwnersLeads.length,1,"owner must not receive another user's matching contact");

    const noCrossTenant = await prisma.contact.findMany({where:{
      userId:owner.id,AND:[{tags:{contains:"product:fincas"}},{tags:{contains:"city:bilbao"}}]
    }});
    assert.equal(noCrossTenant.length,0);
  } finally {
    for (const userId of createdUsers) {
      await prisma.contact.deleteMany({where:{userId}});
      await prisma.user.delete({where:{id:userId}}).catch(()=>{});
    }
    await prisma.$disconnect();
  }
});
