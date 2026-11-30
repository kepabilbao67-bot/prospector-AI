import test from "node:test";
import assert from "node:assert/strict";
import { SALES_TARGETS, isSalesTargetId, productTag, salesFilterTag } from "../src/lib/sales-targets.ts";

test("sales catalog has unique stable IDs and named Kepa products", () => {
  const ids = SALES_TARGETS.map(item => item.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ["electric","reformas","fincas","llamadas","autonomo","documentos","albaranes","publicidad","prospector","viral","seguros","agenda","hosteleria","centro-ia","robot","boveda","metales","quant","poker","diamonds","english","orbit","personalizado"]) {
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
