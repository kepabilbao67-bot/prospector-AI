import test from "node:test";
import assert from "node:assert/strict";
import {createSession,verifySession,SESSION_MAX_AGE} from "../src/lib/session.ts";

test("signed sessions verify and expose only a valid user ID and expiry",async()=>{
 const original={AUTH_SECRET:process.env.AUTH_SECRET,SESSION_SECRET:process.env.SESSION_SECRET,PROSPECTOR_SESSION_SECRET:process.env.PROSPECTOR_SESSION_SECRET};
 process.env.AUTH_SECRET="test-only-secret-for-github-actions-32-bytes-minimum";
 delete process.env.SESSION_SECRET;delete process.env.PROSPECTOR_SESSION_SECRET;
 try{
  const token=await createSession("user_test_123");
  const session=await verifySession(token);
  assert.equal(session?.userId,"user_test_123");
  assert.ok(session?.exp && session.exp>Date.now()/1000);
  assert.equal(session.exp-Math.floor(Date.now()/1000),SESSION_MAX_AGE);
  assert.equal(await verifySession(token+".tampered"),null);
  const parts=token.split(".");
  assert.equal(await verifySession(parts[0]+".invalidsignature"),null);
  assert.equal(await verifySession("not-a-session"),null);
  assert.equal(await verifySession(null),null);
 }finally{
  for(const key of Object.keys(original)){
   const value=original[key];
   if(value===undefined)delete process.env[key];else process.env[key]=value;
  }
 }
});

test("session signing fails closed without a sufficiently long secret",async()=>{
 const original=[process.env.AUTH_SECRET,process.env.SESSION_SECRET,process.env.PROSPECTOR_SESSION_SECRET];
 delete process.env.AUTH_SECRET;delete process.env.SESSION_SECRET;delete process.env.PROSPECTOR_SESSION_SECRET;
 try{
  await assert.rejects(()=>createSession("user_test_123"),/secret/i);
  assert.equal(await verifySession("anything"),null);
 }finally{
  const keys=["AUTH_SECRET","SESSION_SECRET","PROSPECTOR_SESSION_SECRET"];
  keys.forEach((key,i)=>{if(original[i]===undefined)delete process.env[key];else process.env[key]=original[i];});
 }
});
