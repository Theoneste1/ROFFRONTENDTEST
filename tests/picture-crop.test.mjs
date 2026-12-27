import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_ZOOM, clampPlacement, positionedName, sourceSquare, zoomTo } from "../lib/accounts/picture-crop.ts";

test("zoom 1, centred: the middle square of a landscape picture", () => {
  assert.deepEqual(sourceSquare(1200, 800, 300, { zoom: 1, x: 0, y: 0 }), { sx: 200, sy: 0, size: 800 });
});

test("the offset is kept so the picture always covers the frame", () => {
  // 1200×800 at zoom 1 in a 300 frame: 450×300 shown, so x moves at most ±75 and y not at all.
  assert.deepEqual(clampPlacement(1200, 800, 300, { zoom: 1, x: 500, y: -40 }), { zoom: 1, x: 75, y: 0 });
  assert.deepEqual(sourceSquare(1200, 800, 300, { zoom: 1, x: 75, y: 0 }), { sx: 0, sy: 0, size: 800 });
  assert.deepEqual(sourceSquare(1200, 800, 300, { zoom: 1, x: -75, y: 0 }), { sx: 400, sy: 0, size: 800 });
});

test("zoom is kept between 1 and the maximum; zooming keeps the same centre", () => {
  assert.equal(clampPlacement(500, 500, 250, { zoom: 9, x: 0, y: 0 }).zoom, MAX_ZOOM);
  assert.equal(clampPlacement(500, 500, 250, { zoom: 0.2, x: 0, y: 0 }).zoom, 1);
  const p = zoomTo(1000, 1000, 200, { zoom: 2, x: 40, y: -20 }, 4);
  assert.deepEqual(p, { zoom: 4, x: 80, y: -40 });
  const sq = sourceSquare(1000, 1000, 200, p);
  assert.equal(sq.size, 250);
  assert.equal(sq.sx + sq.size / 2, 400); // the same picture point (400, 550) stays in the middle
  assert.equal(sq.sy + sq.size / 2, 550);
  assert.deepEqual(zoomTo(1000, 1000, 200, { zoom: 4, x: 300, y: 300 }, 1), { zoom: 1, x: 0, y: 0 });
});

test("bad numbers fall back to a centred picture", () => {
  assert.deepEqual(clampPlacement(400, 600, 200, { zoom: Number.NaN, x: Number.NaN, y: Infinity }), { zoom: 1, x: 0, y: 0 });
});

test("the positioned picture is a .jpg with the same name", () => {
  assert.equal(positionedName("Me at school.PNG"), "Me at school.jpg");
  assert.equal(positionedName("photo"), "photo.jpg");
  assert.equal(positionedName(".png"), "profile-picture.jpg");
});

test("a picture up to 25 MB can be positioned (the positioned one is small); other files cannot", async () => {
  const { positionProblem } = await import("../lib/accounts/picture-crop.ts");
  assert.equal(positionProblem({ name: "me.jpg", type: "image/jpeg", size: 8 * 1024 * 1024 }), null);
  assert.equal(positionProblem({ name: "me.webp", type: "", size: 10 }), null);
  assert.equal(positionProblem({ name: "me.gif", type: "image/gif", size: 10 }), "Use a JPEG, PNG or WebP picture.");
  assert.equal(positionProblem({ name: "me.png", type: "image/png", size: 0 }), "That file is empty.");
  assert.equal(positionProblem({ name: "me.png", type: "image/png", size: 26 * 1024 * 1024 }), "The picture must be 25 MB or smaller.");
});
