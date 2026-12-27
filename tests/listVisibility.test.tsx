import { expect, open, test } from "nsh/test";

test("nearest edge reveal leaves fully visible rows still and aligns clipped and unmounted rows", async () => {
  const app = await open("./fixtures/listVisibility.tsx", { platform: "windows", width: 400, height: 450 });
  const list = app.layout("id:list")!;
  const row = (index: number) => app.layout("id:row-" + index)!;
  const top = (index: number) => row(index).y - list.y;
  const bottom = (index: number) => top(index) + row(index).height;
  // Fractional Windows display scaling rounds each measured row to physical pixels.
  await app.press("id:offset");
  await app.waitUntil(() => top(2) < 0 && top(7) < list.height);
  const before = top(3);
  await app.press("id:reveal-3");
  expect(top(3)).toBe(before);
  await app.press("id:reveal-2");
  await app.waitUntil(() => Math.abs(top(2)) < 1);
  await app.press("id:offset");
  await app.waitUntil(() => top(7) < list.height && bottom(7) > list.height);
  await app.press("id:reveal-7");
  await app.waitUntil(() => Math.abs(bottom(7) - list.height) < 1);
  expect(app.layout("id:row-90000")).toBeNull();
  await app.press("id:reveal-90000");
  await app.waitFor("id:row-90000");
  await app.waitUntil(() => Math.abs(bottom(90000) - list.height) < 1 && row(90000).height > 48);
  const after = top(90000);
  await app.press("id:reveal-90000");
  expect(top(90000)).toBe(after);
  await app.press("id:reveal-2");
  await app.waitFor("id:row-2");
  await app.waitUntil(() => Math.abs(top(2)) < 1);
});
