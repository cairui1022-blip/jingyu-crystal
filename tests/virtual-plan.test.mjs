import assert from "node:assert/strict";
import test from "node:test";

import { fixture } from "./fixture.mjs";

test("virtualPlan builds a wrist-sized plan that validatePlan accepts", async () => {
  const f = fixture();
  try {
    const { virtualPlan } = f.load("lib/virtual-plan");
    const raw = virtualPlan(f.preferences, f.content);
    const plan = await f.provider.validatePlan(raw, f.content, f.preferences);
    assert.equal(plan.wristSize, 17);
    assert.ok(plan.beads.length >= 8 && plan.beads.length <= 20);
    assert.ok(plan.total > 0);
    assert.equal(plan.beadDetails.length, new Set(plan.beads).size);
    assert.ok(plan.title.length > 0 && plan.title.length <= 60);
    assert.ok(plan.explanation.length > 0);
    assert.ok(plan.tags.length >= 1 && plan.tags.length <= 6);
    assert.equal(plan.catalogVersion, await f.catalog.catalogVersion(f.content));
    // The two beads are the top-ranked crystals for the fixture preferences.
    const score = profile => profile.preferences.filter(item => f.preferences.energies.includes(item)).length * 3 + (profile.styles.includes(f.preferences.style) ? 2 : 0);
    const ranked = [...f.content.diy.crystalProfiles].sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name)).map(profile => profile.name);
    assert.equal(plan.beadDetails.map(detail => detail.title).join("|"), ranked.slice(0, 2).join("|"));
    // color #8846ac (purple) maps to the purple cord (index 1).
    assert.equal(plan.cord, 1);
  } finally { f.close(); }
});

test("virtualPlan is deterministic and scales bead size with the wrist", async () => {
  const f = fixture();
  try {
    const { virtualPlan } = f.load("lib/virtual-plan");
    assert.deepEqual(virtualPlan(f.preferences, f.content), virtualPlan(f.preferences, f.content));
    const small = virtualPlan({ ...f.preferences, wristSize: 13 }, f.content);
    const large = virtualPlan({ ...f.preferences, wristSize: 19 }, f.content);
    const diameter = id => f.catalog.beadDiameter(f.content.diy.beads[id]);
    assert.ok(diameter(small.beads[0]) <= diameter(large.beads[0]));
    const { braceletFit } = f.load("lib/bracelet-fit");
    const fitCatalog = f.catalog.previewCatalog(f.content);
    const smallInner = braceletFit(small.beads, small.parts, fitCatalog);
    const largeInner = braceletFit(large.beads, large.parts, fitCatalog);
    assert.ok(smallInner < largeInner, "更大手围的估算内围应更大");
    assert.ok(Math.abs(smallInner - 13.5) <= 0.65, `小手腕估算内围应接近目标，实际 ${smallInner}`);
    assert.ok(Math.abs(largeInner - 19.5) <= 0.65, `大手腕估算内围应接近目标，实际 ${largeInner}`);
    await f.provider.validatePlan(small, f.content, { ...f.preferences, wristSize: 13 });
    await f.provider.validatePlan(large, f.content, { ...f.preferences, wristSize: 19 });
  } finally { f.close(); }
});

test("virtualPlan matches different energies to different crystals", async () => {
  const f = fixture();
  try {
    const { virtualPlan } = f.load("lib/virtual-plan");
    const wealth = { energies: ["财运"], style: "高级气场", color: "#ffd34d", wristSize: 16 };
    const love = { energies: ["桃花"], style: "温柔浪漫", color: "#f476c5", wristSize: 15 };
    const wealthPlan = await f.provider.validatePlan(virtualPlan(wealth, f.content), f.content, wealth);
    const lovePlan = await f.provider.validatePlan(virtualPlan(love, f.content), f.content, love);
    const wealthPrimary = wealthPlan.beadDetails[0].title;
    const lovePrimary = lovePlan.beadDetails[0].title;
    assert.notEqual(wealthPrimary, lovePrimary);
    const profileOf = title => f.content.diy.crystalProfiles.find(profile => profile.name === title);
    assert.ok(profileOf(wealthPrimary).preferences.includes("财运"));
    assert.ok(profileOf(lovePrimary).preferences.includes("桃花"));
    // every selected bead carries a non-empty reason and real profile copy
    for (const detail of [...wealthPlan.beadDetails, ...lovePlan.beadDetails]) {
      assert.ok(detail.reason.length > 0 && detail.reason.length <= 240);
      assert.ok(detail.symbolism.length > 0);
      assert.ok(detail.count >= 1);
    }
  } finally { f.close(); }
});

test("virtualPlan rejects an empty or unlinked catalog", () => {
  const f = fixture();
  try {
    const { virtualPlan } = f.load("lib/virtual-plan");
    const empty = { ...f.content, diy: { ...f.content.diy, beads: [] } };
    assert.throws(() => virtualPlan(f.preferences, empty), error => error.status === 503);
    const unlinked = { ...f.content, diy: { ...f.content.diy, beads: f.content.diy.beads.map(bead => ({ ...bead, crystalId: "" })) } };
    assert.throws(() => virtualPlan(f.preferences, unlinked), error => error.status === 503);
  } finally { f.close(); }
});
