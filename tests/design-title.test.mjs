import assert from "node:assert/strict";
import test from "node:test";
import { fixture } from "./fixture.mjs";

test("自动命名：单种取文艺词、多种按数量取前二、未收录兜底与空草稿", () => {
  const f = fixture();
  try {
    const { generateDesignTitle } = f.load("lib/design-title");
    const catalog = f.catalog.previewCatalog(f.content);
    const index = {};
    for (const [id, bead] of Object.entries(catalog.beads)) if (index[bead.title] === undefined) index[bead.title] = Number(id);
    assert.ok(index["紫水晶"] !== undefined && index["黄水晶"] !== undefined && index["月光石"] !== undefined);
    assert.equal(generateDesignTitle([index["紫水晶"], index["紫水晶"], index["紫水晶"]], catalog), "紫韵手串");
    assert.equal(generateDesignTitle([index["紫水晶"], index["紫水晶"], index["黄水晶"], index["黄水晶"], index["月光石"]], catalog), "紫韵·金辉手串");
    assert.equal(generateDesignTitle([], catalog), "我的专属水晶手串");
    assert.equal(generateDesignTitle([999], catalog), "我的专属水晶手串");
    const custom = { beads: { 0: { title: "萤石", size: "8mm", colorGroup: "萤石", price: 10, image: "" } }, parts: {}, cords: {} };
    assert.equal(generateDesignTitle([0, 0], custom), "萤石手串");
  } finally { f.close(); }
});
