import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./fixture.mjs";

test("fit estimates include threaded hardware but exclude hanging and packaging items",()=>{
  const f=fixture();
  try {
    const {braceletFit}=f.load("lib/bracelet-fit");
    const catalog=f.catalog.previewCatalog(f.content);
    const beads=Array(20).fill(0);
    const plain=braceletFit(beads,[],catalog);
    assert.ok(Math.abs(plain-(160-Math.PI*8)/10)<0.0001);
    for (const [id,item] of Object.entries(catalog.parts)) {
      const span=["clasp","metal","spacer"].includes(item.kind)?item.renderSpec.spanMm/10:0;
      assert.ok(Math.abs(braceletFit(beads,[Number(id)],catalog)-plain-span)<0.0001,item.kind);
    }
    assert.equal(braceletFit([],[],catalog),0);
    assert.equal(braceletFit([99999],[],catalog),0);
    assert.ok(Math.abs(braceletFit([0,1],[],catalog)-(18-Math.PI*10)/10)<0.0001||braceletFit([0,1],[],catalog)===0);
  } finally {f.close();}
});

test("fit adjustment preserves accents, accessories and input arrays and converges",()=>{
  const f=fixture();
  try {
    const {braceletFit,adjustBraceletFit}=f.load("lib/bracelet-fit");
    const catalog=f.catalog.previewCatalog(f.content);
    const beads=Array.from({length:20},(_,i)=>i%5===0?4:0);
    const parts=[6,11]; const slots=[3,19];
    const before=JSON.stringify([beads,parts,slots]);
    const bigger=adjustBraceletFit(beads,parts,slots,catalog,18);
    assert.ok(bigger.beads.length>beads.length);
    assert.equal(bigger.beads.filter(id=>id===4).length,4);
    assert.equal(bigger.partPositions.length,parts.length);
    assert.ok(bigger.partPositions.every(slot=>slot>=0&&slot<bigger.beads.length));
    assert.equal(bigger.beads[bigger.partPositions[1]],beads[slots[1]]);
    assert.equal(bigger.partPositions[1],slots[1]);
    assert.ok(Math.abs(braceletFit(bigger.beads,parts,catalog)-18.5)<=0.41);
    const again=adjustBraceletFit(bigger.beads,parts,bigger.partPositions,catalog,18);
    assert.equal(again.beads.join(","),bigger.beads.join(","));
    const smaller=adjustBraceletFit(bigger.beads,parts,bigger.partPositions,catalog,10);
    assert.ok(smaller.beads.length<bigger.beads.length);
    assert.equal(smaller.beads.filter(id=>id===4).length,4);
    assert.ok(smaller.partPositions.every(slot=>slot>=0&&slot<smaller.beads.length));
    assert.equal(JSON.stringify([beads,parts,slots]),before);
    for(const wrist of [NaN,9,26,16.1])assert.equal(adjustBraceletFit(beads,parts,slots,catalog,wrist),null);
    assert.equal(adjustBraceletFit([],[],[],catalog,16),null);
    assert.equal(adjustBraceletFit([99999],[],[],catalog,16),null);
  } finally {f.close();}
});

test("fit adjustment uses the largest diameter for mixed beads and respects bead limit",()=>{
  const f=fixture();
  try {
    const {braceletFit,adjustBraceletFit}=f.load("lib/bracelet-fit");
    const catalog=f.catalog.previewCatalog(f.content);
    const beads=[0,0,0,1];
    assert.equal(braceletFit(beads,[],catalog),(34-Math.PI*10)/10);
    const next=adjustBraceletFit(beads,[],[],catalog,16);
    assert.equal(next.beads.filter(id=>id===1).length,1);
    assert.ok(Math.abs(braceletFit(next.beads,[],catalog)-16.5)<=0.41);
    const tiny={...catalog,beads:{0:{...catalog.beads[0],size:"1mm"}}};
    assert.equal(adjustBraceletFit([0],[],[],tiny,25).beads.length,60);
  } finally {f.close();}
});
