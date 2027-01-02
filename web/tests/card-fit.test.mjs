import test from "node:test";
import assert from "node:assert/strict";
import { fitFullWidth } from "../lib/card-fit.mjs";

test("a short card stays at natural size and full width", () => {
  assert.deepEqual(fitFullWidth(150, 180, () => 150), { scale: 1, layoutWidth: 150 });
});

test("a long quote reflows while every fitted card still spans the full width", () => {
  const width = 150, height = 185;
  // Approximate the height of portrait-free content: text wraps at the
  // measured layout width, plus six sin rows and their spacing.
  const measure = layoutWidth => Math.ceil(310 / Math.max(1, Math.floor(layoutWidth / 7))) * 17 + 120;
  const fit = fitFullWidth(width, height, measure);
  assert(fit.scale < 1);
  assert(Math.abs(fit.layoutWidth * fit.scale - width) < 0.001);
  assert(measure(fit.layoutWidth) * fit.scale <= height);
  // Plain centered scaling merely shrinks the bubble, and would render
  // substantially smaller text than refitting it at the full card width.
  assert(fit.scale > height / measure(width));
});

test("very long and short quotes retain the same displayed width on a small card", () => {
  for (const chars of [30, 150, 450, 1200]) {
    const width = 132, height = 125;
    const measure = layoutWidth => Math.ceil(chars / Math.max(1, Math.floor(layoutWidth / 6))) * 15 + 100;
    const fit = fitFullWidth(width, height, measure);
    assert(Math.abs(fit.layoutWidth * fit.scale - width) < 0.001);
    assert(measure(fit.layoutWidth) * fit.scale <= height);
  }
});
