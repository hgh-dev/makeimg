import { test, expect } from "@playwright/test";
import {
  words,
  blank,
  compose,
  applyScopes,
  validate,
  initial,
  removePerson,
  toggle,
  person,
  scene,
  groups,
  cats,
  modifiers,
} from "../src/model";
const index = new Map(words.map((w) => [w.id, w]));
const field = (...ids: string[]) => ({ ids, ko: "", en: "" });
test("catalog coverage and independent camera axes", () => {
  expect(words.length).toBeGreaterThanOrEqual(500);
  expect(words.every((w) => w.img && cats[w.c])).toBe(true);
  expect(
    Object.keys(cats).filter(
      (k) =>
        ![
          ...scene,
          ...groups.flat(),
          ...person,
          ...modifiers,
          "relative",
          "negative",
        ].includes(k),
    ),
  ).toEqual([]);
  const f = field();
  for (const id of [
    "angle-eye-level",
    "angle-front-view",
    "angle-dutch-angle",
    "angle-rear-view",
  ])
    toggle(f, index.get(id)!, index);
  expect(f.ids).toEqual([
    "angle-eye-level",
    "angle-dutch-angle",
    "angle-rear-view",
  ]);
});
test("scoped outfits, numbered interactions and legacy backup", () => {
  const d = blank();
  d.people = [1, 2, 3].map((n) => ({
    n,
    fields: {
      top: field("top-button-up-shirt"),
      "top.dye": field(n === 2 ? "dye-white" : "dye-black"),
      bottom: field("bottom-jeans"),
      "bottom.dye": field("dye-gray"),
      rightArm: field("rightArm-right-arm-extended-forward"),
    },
  }));
  d.fields.count = field("count-two-subjects");
  d.links = [
    {
      from: 2,
      to: 3,
      fields: { relation: field("relation-handing-an-object-to") },
    },
  ];
  const state = initial();
  state.draft = d;
  state.items.push({ draft: blank(), name: "legacy", kind: "프리셋" });
  expect(validate(JSON.parse(JSON.stringify(state)))).toEqual(state);
  const ko = compose(d, index, "ko");
  expect(ko.text).toContain(
    "인물 2: 흰색 셔츠, 회색 청바지, 오른팔을 앞으로 뻗고 있다",
  );
  expect(ko.text).toContain("인물 2가 인물 3에게 물건을 건넴");
  expect(ko.warnings).toHaveLength(1);
  expect(
    compose(d, index, "en").text.match(/black button-up shirt/g),
  ).toHaveLength(2);
  removePerson(d, 3);
  expect(d.links).toEqual([]);
  expect(compose(d, index, "ko").warnings).toEqual([]);
});
test("style and pose scopes preserve scene and other people", () => {
  const target = blank(),
    source = blank();
  target.ko = "공원";
  target.fields.pose = field("pose-standing");
  target.people = [{ n: 1, fields: { top: field("top-blouse") } }];
  source.people = [{ n: 1, fields: { pose: field("pose-sitting") } }];
  source.fields.medium = field("medium-watercolor");
  const result = applyScopes(target, source, [
    "스타일 및 표현 방식",
    "인물 자세",
  ]);
  expect(result.fields.pose).toEqual(target.fields.pose);
  expect(result.people[0].fields.top).toEqual(target.people[0].fields.top);
  expect(result.people[0].fields.pose).toEqual(source.people[0].fields.pose);
  expect(result.fields.medium).toEqual(source.fields.medium);
  expect(result.ko).toBe("공원");
  expect(target.fields.medium).toBeUndefined();
});
test("creative conflicts warn without mutating inputs", () => {
  const d = blank();
  d.fields.lens = field("lens-shallow-depth-of-field", "lens-sharp-background");
  d.fields.palette = field(
    "palette-black-and-white",
    "palette-multicolor-palette",
  );
  d.links = [{ from: 1, to: 4, fields: {} }];
  expect(compose(d, index, "ko").warnings).toHaveLength(3);
  expect(d.fields.lens.ids).toHaveLength(2);
});
test("person editor, interaction, both viewport orientations and reload", async ({
  page: p,
}) => {
  await p.goto("./");
  for (let i = 0; i < 2; i++) await p.getByText("인물 추가").click();
  await p.getByText("신체 부위별 자세").first().click();
  await p
    .getByRole("button", { name: /^오른팔/ })
    .first()
    .click();
  await p.getByText("오른팔 앞으로 뻗음", { exact: true }).click();
  await p.getByRole("button", { name: "완료", exact: true }).click();
  await expect(p.locator(".paper textarea")).toHaveValue(/오른팔을 앞으로/);
  await p.getByText("상호작용 추가").click();
  await p
    .locator(".fields button")
    .filter({ hasText: "상호작용 종류" })
    .click();
  await p.getByText("물건 건네기", { exact: true }).click();
  await p.getByRole("button", { name: "완료", exact: true }).click();
  await expect(p.locator(".heading small")).toContainText("자동 저장됨");
  await p.reload();
  await expect(p.locator(".paper textarea")).toHaveValue(/인물 2에게 물건/);
  await p.getByText("신체 부위별 자세").first().click();
  await p.locator("[data-group=basePose] .group-toggle").first().click();
  for (const [a, b] of [
    [320, 832],
    [390, 844],
    [768, 900],
    [800, 1280],
    [900, 1440],
    [1080, 1920],
  ])
    for (const [width, height] of [
      [a, b],
      [b, a],
    ]) {
      await p.setViewportSize({ width, height });
      await p
        .getByRole("button", { name: /^기본 자세 ＋/ })
        .first()
        .click();
      await p.getByLabel("하위 분류").selectOption("눕기");
      await expect(p.locator(".card")).toHaveCount(4);
      expect(
        await p.evaluate(() =>
          Math.max(
            ...[
              document.documentElement,
              ...document.querySelectorAll("dialog,.body"),
            ].map((e) => e.scrollWidth - e.clientWidth),
          ),
        ),
      ).toBeLessThan(2);
      await p.keyboard.press("Escape");
    }
});
test("save only style, apply over a new topic", async ({ page: p }) => {
  p.on("dialog", (d) => d.accept());
  await p.goto("./");
  await p.locator(".tile").first().click();
  await p.locator(".card").nth(1).click();
  await p.getByRole("button", { name: "완료", exact: true }).click();
  await p.getByText("프리셋 저장").click();
  await p.getByText("해제", { exact: true }).click();
  await p.locator(".ranges label").filter({ hasText: "스타일" }).click();
  await p.locator("form input").fill("스타일만");
  await p.locator("form .primary").click();
  await p.getByText("초기화").click();
  await p.getByLabel("한국어 주제").fill("새 주제");
  await p.locator("nav").getByText("프리셋").click();
  await p.getByText("범위 선택").click();
  await p.getByText("선택한 범위 적용").click();
  await expect(p.locator(".paper textarea")).toHaveValue("새 주제, 수채화");
});
test("the eight body regions combine and survive a backup with a scoped item", () => {
  const d = blank();
  const fields = {
    pose: field("pose-standing"),
    ...Object.fromEntries(
      [
        "head",
        "torso",
        "leftArm",
        "rightArm",
        "leftHand",
        "rightHand",
        "leftLeg",
        "rightLeg",
      ].map((c) => [c, field(words.find((w) => w.c === c)!.id)]),
    ),
  };
  d.people = [{ n: 1, fields }];
  const state = initial();
  state.draft = d;
  state.items.push({
    name: "동작",
    scope: ["인물 자세"],
    kind: "프리셋",
    draft: applyScopes(blank(), d, ["인물 자세"]),
  });
  const restored = validate(JSON.parse(JSON.stringify(state)));
  for (const lang of ["ko", "en"] as const) {
    const output = compose(restored.items[0].draft, index, lang);
    for (const f of Object.values(fields))
      expect(output.text).toContain(index.get(f.ids[0])![lang]);
    expect(output.warnings).toEqual([]);
  }
});
test("picker can register, filter, apply and clear a garment modifier", async ({
  page: p,
}) => {
  await p.goto("./");
  await p.getByText("인물 추가").click();
  await p.getByText("의상 및 액세서리").click();
  await p.locator(".fields button").filter({ hasText: /^상의/ }).click();
  await p.locator(".card").first().click();
  await p.getByRole("button", { name: "완료", exact: true }).click();
  await p.locator(".attributes button").first().click();
  await p.getByText("키워드 등록", { exact: false }).click();
  await p.getByLabel("한국어 명칭").fill("청록색");
  await p.getByLabel("영어 명칭").fill("teal");
  await p.getByText("키워드 저장").click();
  await p.locator(".card").first().click();
  await p.locator(".filters button").first().click();
  await expect(p.locator(".card")).toHaveCount(1);
  await p.getByRole("button", { name: "완료", exact: true }).click();
  await expect(p.locator(".paper textarea")).toHaveValue("인물 1: 청록색 셔츠");
  await p.locator(".attributes button").first().click();
  await p.getByText("선택 해제").click();
  await p.getByRole("button", { name: "완료", exact: true }).click();
  await expect(p.locator(".paper textarea")).toHaveValue("인물 1: 셔츠");
});
test("centered modal, list layout and multiple bilingual inputs", async ({
  page: p,
}) => {
  await p.goto("./");
  for (const width of [320, 1280]) {
    await p.setViewportSize({ width, height: 800 });
    await p.locator(".tile").first().click();
    const modal = p.locator("dialog");
    const box = await modal.boundingBox();
    expect(Math.abs(box!.x * 2 + box!.width - width)).toBeLessThan(2);
    expect(Math.abs(box!.y * 2 + box!.height - 800)).toBeLessThan(2);
    expect(box!.x).toBeGreaterThan(5);
    expect(box!.y).toBeGreaterThan(5);
    expect(await modal.evaluate((el) => el.matches(":modal"))).toBe(true);
    for (const sel of [".tile", ".card"])
      expect(
        await p
          .locator(sel)
          .evaluateAll(
            ([a, b]) =>
              a.getBoundingClientRect().bottom <= b.getBoundingClientRect().top,
          ),
      ).toBe(true);
    await p.keyboard.press("Escape");
  }
  await p.locator(".tile").first().click();
  await p.getByLabel("한국어 표현 1").fill("수묵");
  await p.getByLabel("영어 표현 1").fill("ink");
  await p.getByLabel("직접 입력 추가").click();
  await p.getByLabel("한국어 표현 2").fill("번짐");
  await p.getByLabel("영어 표현 2").fill("bleeding");
  await expect(p.locator(".paper textarea")).toHaveValue("");
  await p.getByRole("button", { name: "완료", exact: true }).click();
  await expect(p.locator(".paper textarea")).toHaveValue("수묵, 번짐");
  await expect(p.locator(".heading small")).toContainText("자동 저장됨");
  await p.reload();
  await p.getByText("English").click();
  await expect(p.locator(".paper textarea")).toHaveValue("ink, bleeding");
  await p.locator(".tile").first().click();
  await p.getByLabel("입력 2 삭제").click();
  await p.getByLabel("영어 표현 1").fill("discard this");
  await p.keyboard.press("Escape");
  await expect(p.locator(".paper textarea")).toHaveValue("ink, bleeding");
  await p.locator(".tile").first().click();
  await expect(p.getByLabel("영어 표현 2")).toHaveValue("bleeding");
  await p.getByLabel("입력 2 삭제").click();
  await p.getByRole("button", { name: "완료", exact: true }).click();
  await expect(p.locator(".paper textarea")).toHaveValue("ink");
});
test("legacy clothing and action fields migrate with the same IDs and preset scopes", () => {
  const state = initial();
  state.draft.people.push({
    n: 1,
    fields: {
      top: field("top-button-up-shirt"),
      "top.fit": field("fit-with-rolled-sleeves"),
      action: field("action-reading", "action-walking"),
      relation: field("relation-holding-hands"),
      position: field("position-on-the-left"),
    },
  });
  state.items.push({ name: "기존", kind: "프리셋", draft: state.draft });
  const restored = validate(JSON.parse(JSON.stringify(state)));
  const [saved] = restored.items;
  const target = blank();
  target.people = [{ n: 1, fields: { face: field("face-square-face") } }];
  const pose = applyScopes(target, saved.draft, ["인물 자세"]);
  expect(pose.people[0].fields.face).toEqual(target.people[0].fields.face);
  expect(pose.people[0].fields.environment.ids).toEqual(["action-reading"]);
  expect(pose.people[0].fields.relation.ids).toEqual([
    "relation-holding-hands",
  ]);
  const outfit = applyScopes(pose, saved.draft, ["외모 및 의상"]);
  expect(outfit.people[0].fields["top.wear"].ids).toEqual([
    "fit-with-rolled-sleeves",
  ]);
  const located = applyScopes(outfit, saved.draft, ["위치 및 상호작용"]);
  expect(compose(located, index, "en").text).toMatch(
    /Person 1:.*shirt.*rolled sleeves.*Walking.*Reading.*Holding hands.*left/i,
  );
  expect(validate(JSON.parse(JSON.stringify(restored)))).toEqual(restored);
});

test("complementary poses are accepted and reciprocal links are emitted once", () => {
  const d = blank();
  d.people = [
    {
      n: 1,
      fields: {
        arms: field("arms-arms-folded"),
        rightArm: field("rightArm-right-arm-bent-at-the-elbow"),
        head: field("head-head-turned-right"),
        gaze: field("gaze-looking-at-the-camera"),
      },
    },
    { n: 2, fields: {} },
  ];
  d.links = [
    {
      from: 1,
      to: 2,
      fields: {
        relation: field("relation-holding-hands", "relation-looking-at"),
      },
    },
    {
      from: 2,
      to: 1,
      fields: {
        relation: field("relation-holding-hands", "relation-looking-at"),
      },
    },
  ];
  const result = compose(d, index, "en");
  expect(result.warnings).toEqual([]);
  expect(result.text.match(/Holding hands/gi)).toHaveLength(1);
  expect(result.text).toContain("Person 1 looks at Person 2");
  expect(result.text).toContain("Person 2 looks at Person 1");
  d.people[0].fields.rightArm = field("rightArm-right-arm-raised-overhead");
  expect(compose(d, index, "en").warnings).toHaveLength(1);
});

test("person accordion order, summary and accessible body diagram on mobile", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 832 });
  await p.goto("./");
  await p.getByText("인물 추가").click();
  const groups = p.locator(".person-group");
  expect(
    await groups.evaluateAll((nodes) =>
      nodes.map((n) => (n as HTMLElement).dataset.group),
    ),
  ).toEqual([
    "basic",
    "body",
    "face",
    "hair",
    "clothing",
    "basePose",
    "bodyPose",
    "expression",
    "action",
    "position",
  ]);
  await expect(groups.first().locator(".group-toggle")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await p.getByText("신체 부위별 자세", { exact: true }).click();
  const right = p.getByRole("button", { name: "도식 · 오른팔", exact: true });
  const left = p.getByRole("button", { name: "도식 · 왼팔", exact: true });
  expect((await right.boundingBox())!.x).toBeLessThan(
    (await left.boundingBox())!.x,
  );
  await right.click();
  await p.getByText("오른팔 앞으로 뻗음", { exact: true }).click();
  await p.getByRole("button", { name: "완료", exact: true }).click();
  await expect(p.locator(".paper textarea")).toHaveValue(
    /오른팔을 앞으로 뻗고 있다/,
  );
  await expect(p.locator(".pose-region.marked")).toHaveCount(1);
  await p.locator("[data-group=bodyPose] .group-toggle").click();
  await expect(p.locator("[data-group=bodyPose] .group-label")).toContainText(
    "오른팔 앞으로 뻗음",
  );
});
