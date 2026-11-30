import test from "node:test";
import assert from "node:assert/strict";
import { SALES_TARGETS, isSalesTargetId, productTag, salesFilterTag, mergeSalesTags } from "../src/lib/sales-targets.ts";

test("sales catalog has unique stable IDs and named Kepa products", () => {
  const ids = SALES_TARGETS.map(item => item.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ["electric","reformas","fincas","llamadas","autonomo","documentos","albaranes","publicidad","prospector","viral","seguros","agenda","hosteleria","centro-ia","robot","boveda","metales","quant","poker","diamonds","english","orbit","campolux","autorreel","mediciones","bunker","personalizado"]) {
    assert.equal(isSalesTargetId(id), true);
  }
  assert.equal(isSalesTargetId("otro-proyecto-inventado"), false);
});

test("product tags are stable and namespaced", () => {
  assert.equal(productTag("electric"), "product:electric");
  assert.equal(productTag("fincas"), "product:fincas");
});

test("Spanish accents and punctuation normalize identically for save and search", () => {
  assert.equal(salesFilterTag("sector","Instalaciones eléctricas"), "sector:instalaciones-electricas");
  assert.equal(salesFilterTag("city","Getxo"), "city:getxo");
  assert.equal(salesFilterTag("need","CRM, presupuestos y albaranes"), "need:crm-presupuestos-y-albaranes");
  assert.equal(salesFilterTag("size","Pequeñas empresas"), "size:pequenas-empresas");
});

test("reclassifying a contact replaces only managed sales tags and preserves custom tags", () => {
  const existing = ["custom:from-import", "product:electric", "city:bilbao", "sector:instalaciones-electricas", "size:small"];
  const updated = mergeSalesTags(existing, {
    salesProduct: "fincas",
    salesFilters: { city:"Getxo", sector:"Administradores de fincas", size:"micro", need:"Incidencias y comunidades" }
  });
  assert.ok(updated.includes("custom:from-import"));
  assert.ok(updated.includes("product:fincas"));
  assert.ok(updated.includes("city:getxo"));
  assert.ok(updated.includes("sector:administradores-de-fincas"));
  assert.ok(updated.includes("size:micro"));
  assert.ok(updated.includes("need:incidencias-y-comunidades"));
  assert.ok(!updated.includes("product:electric"));
  assert.ok(!updated.includes("city:bilbao"));
});

test("clearing product keeps non-sales tags and invalid assignments are rejected", () => {
  const updated = mergeSalesTags(["source:maps","product:electric","city:bilbao"], { salesProduct:null });
  assert.deepEqual(updated, ["source:maps","city:bilbao"]);
  assert.throws(() => mergeSalesTags([], { salesProduct:"not-a-product" }), /Proyecto comercial no válido/);
  assert.throws(() => mergeSalesTags([], { salesFilters:["bad"] }), /Filtros comerciales no válidos/);
});
