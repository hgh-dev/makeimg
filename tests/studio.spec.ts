import { test, expect } from "@playwright/test";
import { blank, compose, words, validate, initial } from "../src/model";
import { existsSync } from "node:fs";
test("catalog integrity, composition and backup validation", () => {
  expect(new Set(words.map((w) => w.id)).size).toBe(words.length);
  for (const w of words) {
    expect(w.k && w.e && w.d && w.ko && w.en && w.descEn).toBeTruthy();
    if (w.img) expect(existsSync("public/" + w.img)).toBeTruthy();
  }
  const d = blank();
  d.ko = " 수채화, ";
  d.fields.medium = { ids: ["medium-watercolor"], ko: "수채화", en: "" };
  const map = new Map(words.map((w) => [w.id, w]));
  expect(compose(d, map, "ko").text).toBe("수채화");
  expect(compose(d, map, "en").missing).toHaveLength(2);
  expect(() => validate({ ...initial(), version: 2 })).toThrow();
});
test("live, single, multiple, direct, English, copy, negative", async ({
  page: p,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await p.goto("./");
  const out = p.locator(".paper textarea");
  await p.locator(".topic textarea").first().fill("두 사람 & 바다");
  await expect(out).toHaveValue("두 사람 & 바다");
  await p.locator(".tile").first().click();
  const cards = p.locator(".card");
  await cards.first().click();
  await cards.nth(1).click();
  await expect(out).toHaveValue("두 사람 & 바다");
  await p.getByRole("button", { name: "완료", exact: true }).click();
  await expect(out).toHaveValue("두 사람 & 바다, 수채화");
  await p.locator(".tile").first().click();
  await expect(cards.nth(1)).toHaveAttribute("aria-pressed", "true");
  await p.keyboard.press("Escape");
  await p.locator(".tile").nth(2).click();
  await cards.first().click();
  await cards.nth(1).click();
  await p.getByPlaceholder("한국어 표현").fill("선");
  await p.getByRole("button", { name: "완료", exact: true }).click();
  await expect(out).toHaveValue(/붓 터치, 두꺼운 물감 질감, 선/);
  await p.getByText("English").click();
  await expect(p.locator(".warn")).toContainText("주제");
  await expect(out).toHaveValue("Watercolor, Fine brushwork, Impasto");
  await p.locator(".negative").click();
  await cards.first().click();
  await p.getByRole("button", { name: "완료", exact: true }).click();
  await expect(p.locator("aside textarea").last()).toHaveValue("Blur");
  await p.getByText("한국어", { exact: true }).click();
  await p.locator("aside .primary").click();
  await expect
    .poll(() => p.evaluate(() => navigator.clipboard.readText()))
    .toContain("두 사람");
});
test("people and library snapshot restore", async ({ page: p }) => {
  p.on("dialog", (d) => d.accept());
  await p.goto("./");
  for (let i = 0; i < 2; i++) {
    await p.getByText("인물 추가").click();
    const person = p.locator(".person-group[data-group=clothing]").nth(i);
    await person.getByText("의상 및 액세서리", { exact: true }).click();
    await person.getByRole("button", { name: /^전체 의상/ }).click();
    await p.locator(".card").nth(i).click();
    await p.getByRole("button", { name: "완료", exact: true }).click();
  }
  const out = p.locator(".paper textarea");
  await expect(out).toHaveValue("인물 1: 티셔츠\n인물 2: 원피스");
  for (const [i, n] of ["보관함", "프리셋"].entries()) {
    await p.locator(".saves button").nth(i).click();
    await p.locator("form input").fill("작업");
    await p.locator("form .primary").click();
    await p.getByText("초기화").click();
    await expect(out).toHaveValue("");
    await p.locator("nav").getByText(n).click();
    await p.locator(".entry button").first().click();
    await expect(out).toHaveValue(/인물 2: 원피스/);
  }
  await expect(p.locator(".heading small")).toContainText("자동 저장됨");
  await p.reload();
  await expect(out).toHaveValue(/인물 1: 티셔츠/);
});
test("custom keyword CRUD and JSON roundtrip", async ({ page: p }) => {
  p.on("dialog", (d) => d.accept());
  await p.goto("./");
  await p.getByText("키워드 관리").click();
  await p.getByText("키워드 추가").click();
  await p.getByLabel("한국어 명칭").fill("종이");
  await p.getByLabel("영어 명칭").fill("Paper");
  await p.locator("form [type=file]").setInputFiles("public/icon192.png");
  await p.getByText("키워드 저장").click();
  await p.getByLabel("수정", { exact: true }).click();
  await p.getByLabel("한국어 명칭").fill("한지");
  await p.getByText("키워드 저장").click();
  await p.keyboard.press("Escape");
  await p.getByLabel("설정", { exact: true }).click();
  const down = p.waitForEvent("download");
  await p.getByText("JSON 내보내기").click();
  const path = await (await down).path();
  await p.keyboard.press("Escape");
  await p.getByText("키워드 관리").click();
  await p.getByLabel("삭제", { exact: true }).click();
  await expect(p.locator(".entry")).toHaveCount(0);
  await p.keyboard.press("Escape");
  await p.getByLabel("설정", { exact: true }).click();
  await Promise.all([
    p.waitForEvent("load"),
    p.locator("[type=file]").setInputFiles(path!),
  ]);
  await p.locator(".tile").first().click();
  await expect(p.locator(".card").first()).toContainText("한지");
  await expect(p.locator(".card img").first()).toHaveAttribute(
    "src",
    /^data:image/,
  );
});
test("offline boot and selection", async ({ page: p, context }) => {
  await p.goto("./");
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await p.reload();
  await p.locator(".tile").first().click();
  await p.locator(".card").first().click();
  await expect
    .poll(() =>
      p
        .locator(".card img")
        .first()
        .evaluate((i: HTMLImageElement) => i.naturalWidth),
    )
    .toBeGreaterThan(0);
  await p.getByRole("button", { name: "완료", exact: true }).click();
  await expect(p.locator(".paper textarea")).toHaveValue("실사 사진");
});
test("responsive layouts", async ({ page: p }) => {
  await p.goto("./");
  for (const width of [320, 375, 540, 720, 820, 1024, 1440]) {
    await p.setViewportSize({ width, height: 800 });
    await p.locator(".tile").first().click();
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
      width,
    );
    expect(
      await p.locator(".body").evaluate((x) => x.scrollWidth - x.clientWidth),
    ).toBeLessThan(2);
    await p.keyboard.press("Escape");
  }
});
test("offline persistence, copy and cached catalog images", async ({
  page: p,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await p.goto("./");
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await p.reload();
  const paths = [...new Set(words.map((w) => w.img).filter(Boolean))];
  expect(
    await p.evaluate(async (paths) => {
      let errors: string[] = [];
      for (const path of paths) {
        const i = new Image();
        i.src = path;
        try {
          await i.decode();
        } catch {
          errors.push(path);
        }
      }
      return errors;
    }, paths),
  ).toEqual([]);
  await p.locator(".topic textarea").first().fill("오프라인");
  await p.locator("aside .primary").click();
  await expect
    .poll(() => p.evaluate(() => navigator.clipboard.readText()))
    .toBe("오프라인");
  await expect(p.locator(".heading small")).toContainText("자동 저장됨");
  await p.reload();
  await expect(p.locator(".paper textarea")).toHaveValue("오프라인");
});
test("keyword search, exclusivity and clearing on mobile", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 375, height: 740 });
  await p.goto("./");
  const tile = p.locator(".tile").nth(8);
  const result = p.locator(".paper textarea");
  await tile.click();
  await p.locator(".card").first().click();
  await p.getByPlaceholder("키워드 검색").fill("Telephoto");
  await p.locator(".card").click();
  await expect(result).toHaveValue("");
  await p.getByRole("button", { name: "완료", exact: true }).click();
  await expect(result).toHaveValue("망원");
  await tile.click();
  await p.getByText("선택 해제").click();
  await p.getByRole("button", { name: "취소", exact: true }).click();
  await expect(result).toHaveValue("망원");
  await tile.click();
  await p.getByText("선택 해제").click();
  await p.getByRole("button", { name: "완료", exact: true }).click();
  await expect(result).toHaveValue("");
});
test("saved original survives deletion, keyword fallback and invalid import", async ({
  page: p,
}) => {
  p.once("dialog", (d) => d.accept());
  await p.goto("./");
  await p.getByText("키워드 관리").click();
  await p.getByText("키워드 추가").click();
  await p.getByLabel("한국어 명칭").fill("종이");
  await p.getByLabel("영어 명칭").fill("Paper");
  await p.getByText("키워드 저장").click();
  await p.keyboard.press("Escape");
  await p.locator(".tile").first().click();
  await p.locator(".card").first().click();
  await p.getByRole("button", { name: "완료", exact: true }).click();
  await p.locator(".saves button").first().click();
  await p.locator("form input").fill("나의 작업");
  await p.locator("form .primary").click();
  await p.getByText("키워드 관리").click();
  await p.getByLabel("삭제", { exact: true }).click();
  await p.keyboard.press("Escape");
  await expect(p.locator(".warn")).toContainText("삭제된");
  await p.getByLabel("설정", { exact: true }).click();
  const rejection = p.waitForEvent("dialog").then(async (dialog) => {
    await dialog.accept();
    expect(dialog.message()).toContain("가져오기 실패");
  });
  await p.locator("[type=file]").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"version":3}'),
  });
  await rejection;
  await p.getByLabel("닫기", { exact: true }).click();
  await p.locator("nav").getByText("보관함").click();
  await p.getByText("저장 당시 원문").click();
  await expect(p.locator(".snapshot")).toContainText("Paper");
});

test("Google Translate receives the Korean draft only when opened", async ({
  page,
  context,
}) => {
  const sent: string[] = [];
  await context.route("https://translate.google.com/**", async (route) => {
    sent.push(route.request().url());
    await route.fulfill({ contentType: "text/html", body: "Translate" });
  });
  await page.goto("./");
  const link = page.getByRole("link", { name: "Google 번역으로 열기" });
  await expect(link).toHaveCount(0);
  const prompt = "파도 & 달빛 + 인물\n다음 줄 #별";
  await page.getByLabel("한국어 주제").fill(prompt);
  await page.getByRole("button", { name: "English", exact: true }).click();
  await page.getByLabel("영어 주제").fill("Handwritten prompt");
  expect(sent).toEqual([]);
  const newTab = context.waitForEvent("page");
  await link.click();
  await (await newTab).waitForLoadState();
  expect(sent).toHaveLength(1);
  const url = new URL(sent[0]);
  expect(url.searchParams.get("sl")).toBe("ko");
  expect(url.searchParams.get("tl")).toBe("en");
  expect(url.searchParams.get("text")).toBe(prompt);
  await expect(page.locator(".paper textarea")).toHaveValue(
    "Handwritten prompt",
  );
  const long = "긴".repeat(6000);
  await page.getByLabel("한국어 주제").fill(long);
  await expect(page.getByLabel("번역용 한국어 원문")).toHaveValue(long);
  expect(
    new URL((await link.getAttribute("href"))!).searchParams.has("text"),
  ).toBe(false);
});
