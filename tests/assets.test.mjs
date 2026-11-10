import assert from "node:assert/strict";
import test from "node:test";
import { readFile, stat } from "node:fs/promises";
import sharp from "sharp";
import { fixture } from "./fixture.mjs";

const manifest=JSON.parse(await readFile(new URL("../lib/asset-manifest.json",import.meta.url),"utf8"));
const publicFile=source=>new URL(`../public${source}`,import.meta.url);

test("critical home and navigation icons are optimized raster files",async()=>{
  const paths=["01-brand-crystal","07-feature-icon-1","08-feature-icon-2","09-feature-icon-3","11-feature-icon-5","19-bottom-nav-1","20-bottom-nav-2","21-bottom-nav-3","23-bottom-nav-5"].map(name=>`/assets/uploaded/01-home/${name}.png`);
  paths.push("/assets/icons/01-ai-generating/03-step-crystal-energy.png","/assets/icons/02-crystal-detail-sheet/01-brand-crystal.png","/assets/icons/07-payment-success/04-timeline-making.png","/assets/icons/06-payment-sheet/06-security-shield.png");
  for(const source of paths){
    const asset=manifest[source]; assert.ok(asset,source);
    assert.match(asset.src,/\/assets\/optimized\/.+-[a-f0-9]{12}\.webp$/);
    const metadata=await sharp(await readFile(publicFile(asset.src))).metadata();
    assert.equal(metadata.format,"webp");assert.ok(metadata.width>0&&metadata.width<=96);assert.ok(metadata.height>0&&metadata.height<=96);
  }
});

test("optimized products preserve transparency and aspect ratio with a small download budget",async()=>{
  let size=0,count=0;
  for(const [source,asset]of Object.entries(manifest)){
    if(!source.startsWith("/assets/render/"))continue;
    const original=await sharp(await readFile(publicFile(source))).metadata();
    const target=await sharp(await readFile(publicFile(asset.src))).metadata();
    assert.equal(target.hasAlpha,original.hasAlpha,source);
    assert.ok(Math.abs(target.width/target.height-original.width/original.height)<.01,source);
    assert.ok(target.width<=384&&target.height<=384);
    size+=(await stat(publicFile(asset.src))).size;count++;
  }
  assert.equal(count,37);assert.ok(size<900000,`product downloads: ${size}`);
});

test("image resolver preserves custom uploads and stored catalog URLs",()=>{
  const f=fixture();try{
    const {browserAsset}=f.load("lib/browser-assets");
    for(const custom of ["/api/media/shop/my-bead.png","https://images.example/custom.png",""]){assert.equal(browserAsset(custom).src,custom);}
    const before=JSON.stringify(f.content);
    assert.match(browserAsset(f.content.diy.beads[0].image).src,/^\/assets\/optimized\//);
    assert.equal(JSON.stringify(f.content),before);
  }finally{f.close();}
});

test("every optimized URL points to an existing raster file",async()=>{
  for(const [source,asset]of Object.entries(manifest)){
    if(asset.src.startsWith("data:"))continue;
    assert.match(asset.src,/\/assets\/optimized\/.+-[a-f0-9]{12}\.webp$/);
    assert.ok((await stat(publicFile(asset.src))).size>0,source);
  }
});
