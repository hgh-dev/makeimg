import { test, expect } from "@playwright/test";
import {
  applyPreset,
  blank,
  initial,
  presetFields,
  replaceFields,
  validate,
  type Item,
} from "../src/model";

const field = (id: string) => ({ ids: [id], ko: "", en: "" });
test("legacy and fine-grained presets preserve neighboring settings and are detached", () => {
  const work = blank();
  work.ko = "바다";
  work.fields = {
    quality: field("quality-detailed"),
    shot: field("shot-close-up"),
    tone: field("tone-warm"),
  };
  const draft = blank();
  draft.fields = {
    shot: field("shot-full-body"),
    lens: field("lens-telephoto"),
  };
  const legacy: Item = {
    kind: "프리셋",
    name: "이전",
    draft,
    scope: ["카메라 및 구도"],
  };
  expect(presetFields(legacy)).toContain("angle");
  const preset = { ...legacy, fieldScope: ["shot", "lens"] };
  const state = initial();
  state.items = [preset];
  state.favorites = ["shot-full-body"];
  state.profiles = [
    {
      id: "profile-1",
      name: "주인공",
      keys: ["sex"],
      fields: { sex: field("sex-male") },
    },
  ];
  expect(validate(JSON.parse(JSON.stringify(state)))).toEqual(state);
  expect(
    validate(JSON.parse(JSON.stringify(state))).items[0].fieldScope,
  ).toEqual(["shot", "lens"]);
  const applied = applyPreset(work, preset);
  expect(applied.ko).toBe(work.ko);
  expect(applied.fields).toEqual({ ...work.fields, ...draft.fields });
  replaceFields(preset.draft.fields, {}, ["shot"]);
  expect(applied.fields.shot.ids).toEqual(["shot-full-body"]);
  expect(work.fields.shot.ids).toEqual(["shot-close-up"]);
});

test("group preset can be saved, copied, partially applied offline and updated within its range", async ({
  page: p,
  context,
}) => {
  p.on("dialog", (dialog) => dialog.accept());
  await p.goto("./");
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  const style = p.locator("[data-setting-group=style]");
  const menu = () => style.getByLabel("스타일 및 표현 방식 설정 관리").click();
  const out = p.locator(".paper textarea");
  await p.getByLabel("한국어 주제").fill("푸른 바다");
  await style.locator(".tile").first().click();
  await p.locator(".card").nth(1).click();
  await p.getByRole("button", { name: "완료", exact: true }).click();
  await menu();
  await p.getByRole("button", { name: "설정 저장", exact: true }).click();
  await p.getByLabel("저장 이름").fill("수채화 스타일");
  await p.getByLabel("메모", { exact: true }).fill("오프라인");
  await p.getByRole("button", { name: "저장", exact: true }).last().click();
  await menu();
  await p.getByRole("button", { name: "설정 초기화", exact: true }).click();
  await expect(out).toHaveValue("푸른 바다");
  await menu();
  await p
    .getByRole("button", { name: "저장된 설정 불러오기", exact: true })
    .click();
  await p.getByRole("button", { name: "복제", exact: true }).click();
  const original = p
    .locator(".reuse-entry")
    .filter({ has: p.getByText("수채화 스타일", { exact: true }) });
  await original.getByText("불러오기 · 범위 선택").click();
  await p.getByRole("button", { name: "선택 해제", exact: true }).click();
  await p.getByLabel("매체 유형", { exact: false }).check();
  await p.getByRole("button", { name: "선택한 항목 적용" }).click();
  await expect(out).toHaveValue("푸른 바다, 수채화");
  await style.locator(".tile").first().click();
  await p.locator(".card").first().click();
  await p.getByRole("button", { name: "완료", exact: true }).click();
  await menu();
  await p.getByRole("button", { name: "설정 저장", exact: true }).click();
  await p.getByLabel("저장 대상").selectOption({ label: "수채화 스타일" });
  await p.getByRole("button", { name: "프리셋 업데이트", exact: true }).click();
  await menu();
  await p
    .getByRole("button", { name: "저장된 설정 불러오기", exact: true })
    .click();
  await expect(
    p
      .locator(".reuse-entry")
      .filter({ has: p.getByText("수채화 스타일 - 복사본", { exact: true }) }),
  ).toContainText("수채화");
  await expect(original).toContainText("실사 사진");
});

test("favorite and profile snapshots survive reload and can be used without auto-applying picker edits", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto("./");
  await p.getByText("인물 추가").click();
  await p.locator("[data-group=basic] .fields button").first().click();
  await p.locator(".favorite-star").first().click();
  await p.getByRole("button", { name: "즐겨찾기만", exact: true }).click();
  await expect(p.locator(".card")).toHaveCount(1);
  await p.locator(".card").first().click();
  await p.getByRole("button", { name: "완료", exact: true }).click();
  await p.getByLabel("인물 1 설정 관리").click();
  await p.getByRole("button", { name: "인물 설정 복제", exact: true }).click();
  await expect(p.getByLabel("인물 2 설정 관리")).toBeVisible();
  await p.getByLabel("인물 1 설정 관리").click();
  await p
    .getByRole("button", { name: "인물 프로필 저장", exact: true })
    .click();
  await p.getByLabel("저장 이름").fill("주인공");
  await p.getByRole("button", { name: "저장", exact: true }).last().click();
  await expect(p.locator(".heading small")).toHaveText("자동 저장됨");
  await p.reload();
  await p.getByRole("button", { name: "인물 프로필", exact: true }).click();
  await p.getByText("불러오기 · 범위 선택").click();
  await p.getByRole("button", { name: "선택 해제", exact: true }).click();
  await p.locator(".reuse-fields summary").first().click();
  await p.getByLabel("성별", { exact: true }).check();
  await p.getByRole("button", { name: "선택한 항목 적용" }).click();
  await expect(p.locator(".paper textarea")).toHaveValue(/인물 3:/);
  await p.locator("[data-group=basic] .fields button").first().click();
  await p.getByRole("button", { name: "즐겨찾기만", exact: true }).click();
  await expect(p.locator(".card")).toHaveCount(1);
});
