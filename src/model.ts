import catalog from "./catalog.json" with { type: "json" };
import { openDB } from "idb";
export const cats: Record<string, typeof catalog.cats.medium> = catalog.cats;
export const words: Word[] = catalog.words;
export type Word = (typeof catalog.words)[number];
export type Lang = "ko" | "en";
export type Entry = Record<Lang, string>;
export type Field = Entry & { ids: string[]; extra?: Entry[] };
export type Fields = Record<string, Field>;
export type Person = { n: number; fields: Fields };
export type Link = { from: number; to: number; fields: Fields };
export type Draft = {
  links?: Link[];
  ko: string;
  en: string;
  people: Person[];
  fields: Fields;
};
export type Item = {
  scope?: string[];
  name: string;
  draft: Draft;
  kind: string;
  saved?: Record<Lang, { text: string; negative: string }>;
};
export const blank = (): Draft => ({ ko: "", en: "", people: [], fields: {} });
export const initial = () => ({
  version: 1,
  draft: blank(),
  lang: "ko" as Lang,
  dark: false,
  items: [] as Item[],
  custom: [] as Word[],
});
export type State = ReturnType<typeof initial>;
export const scene =
  "subject count look dress pose action relation position plane background density season time weather objects".split(
    " ",
  );
export const clothing = [
  "top",
  "bottom",
  "full",
  "outer",
  "shoe",
  "hat",
  "glasses",
];
export const modifiers = ["dye", "pattern", "fabric", "fit"];
export const personGroups: Record<string, string[]> = {
  "기본 정보": ["sex", "age", "heritage", "impression"],
  "얼굴 및 외모":
    "look face eye iris brow nose lips jaw cheek complexion skin beard makeup".split(
      " ",
    ),
  헤어스타일: "length color strand hair bang part".split(" "),
  체형: ["body", "height", "shoulders", "ratio"],
  "의상 세부": ["dress", "fashion", ...clothing, "extra"],
  "표정 및 시선": ["expression", "gaze"],
  "기본 자세": ["pose", "direction"],
  "신체 부위별 자세":
    "head torso arms leftArm rightArm leftHand rightHand legs leftLeg rightLeg".split(
      " ",
    ),
  행동: ["action", "relation"],
  "화면 내 위치": ["position", "plane"],
};
const sections = Object.values(personGroups);
export const person = sections.flat();
export const groups = [
  "medium art texture",
  "quality detail shot angle composition lens cameraSide focal perspective focus",
  "tone palette mood light strength lighting",
].map((s) => s.split(" "));
const personal = sections.map((keys) =>
  keys.includes("dress")
    ? [...keys, ...clothing.flatMap((c) => modifiers.map((m) => c + "." + m))]
    : keys,
);
const scopes: Record<string, string[]> = {
  주제: ["ko", "en"],
  장면: scene,
  "인물 기본": personal[0],
  "외모 및 의상": personal.slice(1, 5).flat(),
  "표정 및 시선": personal[5],
  "인물 자세": personal.slice(6, 9).flat(),
  "위치 및 상호작용": personal[9],
  "스타일 및 표현 방식": groups[0],
  품질: ["quality", "detail"],
  "카메라 및 구도": groups[1].slice(2),
  "색감 및 조명": groups[2],
  네거티브: ["negative"],
};
export const allScopes = Object.keys(scopes);
export const peopleScopes = allScopes.slice(2, 7);
export function applyScopes(target: Draft, source: Draft, selected: string[]) {
  if (allScopes.every((k) => selected.includes(k))) return clone(source);
  const d = clone(target);
  const keys = selected
    .filter((k) => peopleScopes.includes(k))
    .flatMap((k) => scopes[k]);
  const globalKeys = selected
    .filter((k) => !peopleScopes.includes(k))
    .flatMap((k) => scopes[k]);
  if (selected.includes("주제")) {
    d.ko = source.ko;
    d.en = source.en;
  }
  function copy(to: Fields, from: Fields, allowed: string[], selection = keys) {
    for (const k of allowed)
      if (selection.includes(k)) {
        if (from[k]) to[k] = clone(from[k]);
        else delete to[k];
      }
  }
  copy(
    d.fields,
    source.fields,
    [...scene, ...groups.flat(), "negative"],
    globalKeys,
  );
  if (peopleScopes.every((k) => selected.includes(k)))
    d.people = clone(source.people);
  else if (peopleScopes.some((k) => selected.includes(k)))
    for (const p of source.people) {
      let dest = d.people.find((t) => t.n === p.n);
      const allowed = personal.flat();
      if (!dest) {
        if (
          !allowed.some((k) => keys.includes(k) && p.fields[k]) &&
          !selected.includes("위치 및 상호작용")
        )
          continue;
        dest = { n: p.n, fields: {} };
        d.people.push(dest);
      }
      copy(dest.fields, p.fields, allowed);
    }
  if (selected.includes("위치 및 상호작용"))
    d.links = clone(source.links ?? []);
  return d;
}
export function removePerson(d: Draft, n: number) {
  d.people = d.people.filter((p) => p.n !== n);
  d.links = d.links?.filter((l) => l.from !== n && l.to !== n);
}
export const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
export function toggle(f: Field, w: Word, index: Map<string, Word>) {
  if (f.ids.includes(w.id)) {
    f.ids = f.ids.filter((i) => i !== w.id);
    return;
  }
  if (!cats[w.c].multi) f.ids = [];
  if (w.group) f.ids = f.ids.filter((i) => index.get(i)?.group !== w.group);
  f.ids.push(w.id);
}
export function compose(d: Draft, index: Map<string, Word>, lang: Lang) {
  const missing: string[] = [],
    lost: string[] = [];
  const clean = (s: string) => s.trim().replace(/^[,，\s]+|[,，\s]+$/g, "");
  function direct(f: { ko: string; en: string }, label: string) {
    const v = clean(f[lang]);
    if (!v && clean(f[lang === "ko" ? "en" : "ko"])) missing.push(label);
    return v;
  }
  function inputs(f: Field, label: string) {
    return [
      direct(f, label),
      ...(f.extra ?? []).map((row, i) =>
        direct(row, label + " " + (i + 2) + "번째"),
      ),
    ];
  }
  function parts(fields: Fields, keys: string[], prefix = "") {
    return keys.flatMap((c) => {
      const f = fields[c];
      if (!f) return [];
      const label = prefix + cats[c.split(".").at(-1)!].title;
      return [
        ...f.ids.map((id) => {
          const w = index.get(id);
          if (!w) {
            lost.push(label);
            return "";
          }
          return clean(w[lang]);
        }),
        ...inputs(f, label),
      ];
    });
  }
  function unique(values: string[]) {
    const used = new Set<string>();
    return values
      .filter((v) => {
        const k = v.toLowerCase();
        if (!k || used.has(k)) return false;
        used.add(k);
        return true;
      })
      .join(", ");
  }
  const warnings: string[] = [];
  function checkGroups(fields: Fields, label: string) {
    for (const [key, f] of Object.entries(fields)) {
      const seen = new Set<string>();
      for (const id of f.ids) {
        const g = index.get(id)?.group;
        if (!g) continue;
        if (seen.has(g)) {
          warnings.push(
            label + cats[key.split(".").at(-1)!].title + " 중복 선택 확인",
          );
          break;
        }
        seen.add(g);
      }
    }
  }
  checkGroups(d.fields, "");

  const count =
    ["count-one-subject", "count-two-subjects", "count-three-subjects"].indexOf(
      d.fields.count?.ids[0],
    ) + 1;
  if (count && d.people.length && count !== d.people.length)
    warnings.push(
      "피사체 " +
        count +
        " · 추가한 인물 " +
        d.people.length +
        "명 (부분 설정 가능)",
    );
  const ids = (c: string) => d.fields[c]?.ids ?? [];
  if (
    (ids("tone").includes("tone-monochrome") ||
      ids("medium").includes("medium-black-and-white-film-photograph") ||
      ids("palette").includes("palette-black-and-white")) &&
    (ids("tone").includes("tone-vivid-tone") ||
      ids("palette").some((i) =>
        /multicolor|high-saturation|complementary|triadic/.test(i),
      ))
  )
    warnings.push("단색·흑백과 다채로운 색 또는 높은 채도를 확인하세요");
  const lens = ids("lens");
  if (
    lens.includes("lens-shallow-depth-of-field") &&
    lens.includes("lens-sharp-background")
  )
    warnings.push("얕은 심도와 배경 선명도·초점 확인");
  if (
    lens.includes("lens-deep-depth-of-field") &&
    lens.includes("lens-blurred-background")
  )
    warnings.push("깊은 심도와 배경 흐림 확인");
  if (
    (ids("palette").includes("palette-desaturated-colors") &&
      ids("tone").includes("tone-vivid-tone")) ||
    (ids("palette").includes("palette-high-saturation") &&
      ids("tone").includes("tone-muted-tone"))
  )
    warnings.push("색감과 채도 설정 확인");
  const mm = parseInt(ids("focal")[0]?.split("-")[1]);
  if (
    mm &&
    lens.some((i) =>
      i.includes("telephoto")
        ? mm < 70
        : i.includes("wide-angle")
          ? mm >= 40
          : i.includes("normal-lens")
            ? mm < 40 || mm >= 70
            : false,
    )
  )
    warnings.push("렌즈 화각과 초점거리 확인 (풀프레임 기준)");
  if (ids("angle").includes("angle-front-view") && ids("cameraSide").length)
    warnings.push("정면 촬영과 카메라 위치 확인");
  if (
    ids("count").includes("count-a-group-of-subjects") &&
    d.people.length === 1
  )
    warnings.push("피사체 여럿 · 추가한 인물 1명 (부분 설정 가능)");
  const ko = lang === "ko";
  const name = (n: number) => (ko ? "인물 " : "Person ") + n;
  const start = [direct(d, "주제"), ...parts(d.fields, scene.slice(0, 4))];
  const positions: string[] = [];
  const people = d.people
    .map((p) => {
      const label = name(p.n),
        prefix = label + " · ",
        fs = p.fields;
      checkGroups(fs, prefix);
      const has = (c: string) => !!fs[c]?.ids.length;
      for (const [pair, l, r] of [
        ["arms", "leftArm", "rightArm"],
        ["legs", "leftLeg", "rightLeg"],
      ]) {
        if (has(pair) && (has(l) || has(r)))
          warnings.push(prefix + cats[pair].title + " 및 개별 자세 확인");
      }
      if (
        has("pose") &&
        fs.pose.ids.some((i) => /lying|sitting|kneeling/.test(i)) &&
        fs.action?.ids.some((i) => /walking$|running$/.test(i))
      )
        warnings.push(prefix + "기본 자세와 이동 행동 확인");
      if (
        fs.hair?.ids.includes("hair-long-straight-hair") &&
        (fs.length?.ids.some((id) => id !== "length-long-hair") ||
          fs.strand?.ids.some((id) => id !== "strand-straight-hair") ||
          fs.hair.ids.includes("hair-curly-hair"))
      )
        warnings.push(prefix + "긴 생머리와 길이·질감 확인");
      if (fs.hair?.ids.includes("hair-curly-hair") && has("strand"))
        warnings.push(prefix + "곱슬머리와 머리 질감 확인");
      if (has("full") && (has("top") || has("bottom")))
        warnings.push(prefix + "전신 의복과 상·하의 겹침 확인");
      if (
        fs.arms?.ids.some((id) => id.includes("hands-behind")) &&
        (has("leftHand") || has("rightHand"))
      )
        warnings.push(prefix + "양손 위치와 손 동작 확인");
      if (
        fs.pose?.ids.includes("pose-standing-with-feet-apart") &&
        fs.legs?.ids.includes("legs-legs-together")
      )
        warnings.push(prefix + "서기와 양다리 간격 확인");
      const placement = unique(parts(fs, ["position", "plane"], prefix));
      if (placement) positions.push(label + ": " + placement);
      const values = person.flatMap((c) => {
        if (c === "position" || c === "plane") return [];

        if (!clothing.includes(c)) return parts(fs, [c], prefix);
        const garment = unique(parts(fs, [c], prefix));
        const attrs = modifiers.map((m) =>
          parts(fs, [c + "." + m], prefix + cats[c].title + " · ")
            .filter(Boolean)
            .join(" "),
        );
        if (!garment && attrs.some(Boolean))
          warnings.push(prefix + cats[c].title + " 종류를 선택하세요");
        if (!garment) return [];
        const fit = attrs.pop();
        return [
          [...attrs, garment].filter(Boolean).join(" ") +
            (fit ? " (" + fit + ")" : ""),
        ];
      });
      const text = unique(values);
      return text ? label + ": " + text : "";
    })
    .filter(Boolean);
  const interactions: string[] = [];
  for (const link of d.links ?? []) {
    if (
      ![link.from, link.to].every((n) => d.people.some((p) => p.n === n)) ||
      link.from === link.to
    ) {
      warnings.push("상호작용 대상 확인 · " + link.from + " → " + link.to);
      continue;
    }
    checkGroups(link.fields, name(link.from) + " → " + name(link.to) + " · ");
    const a = name(link.from),
      b = name(link.to);
    for (const c of ["relation", "relative"]) {
      const f = link.fields[c];
      if (!f) continue;
      const shared: string[] = [];
      for (const id of f.ids) {
        const w = index.get(id);
        if (!w) {
          lost.push(a + " → " + b);
          continue;
        }
        const directed: Record<string, [string, string]> = {
          "relation-handing-an-object-to": [
            "에게 물건을 건넴",
            "hands an object to",
          ],
          "relation-following": ["의 뒤를 따라감", "follows"],
          "relation-looking-at": [" 쪽을 바라봄", "looks at"],
          "relation-leaning-on-the-shoulder-of": [
            "의 어깨에 기댐",
            "leans on the shoulder of",
          ],
        };
        if (c === "relative" && !id.endsWith("heights") && !id.startsWith("u-"))
          positions.push(
            ko
              ? a +
                  " · " +
                  b +
                  (w.ko.startsWith("상대") ? "의 " : "와 ") +
                  w.ko.replace("상대 ", "")
              : a + " " + w.en + " " + b,
          );
        else if (Object.hasOwn(directed, id))
          interactions.push(
            ko
              ? a +
                  (/[2459]$/.test(String(link.from)) ? "가 " : "이 ") +
                  b +
                  directed[id][0]
              : a + " " + directed[id][1] + " " + b,
          );
        else shared.push(w[lang]);
      }
      const v = unique(shared);
      const dest = c === "relative" ? positions : interactions;
      if (v) dest.push(a + (ko ? " 및 " : " and ") + b + ": " + v);
      const custom = unique(inputs(f, a + " → " + b + " · " + cats[c].title));
      if (custom) dest.push(a + " → " + b + ": " + custom);
    }
  }
  const end = parts(d.fields, [
    ...scene.slice(4),
    ...groups[0],
    "quality",
    "detail",
    "shot",
    "angle",
    "cameraSide",
    "composition",
    "lens",
    "focal",
    "perspective",
    "focus",
    ...groups[2],
  ]);
  const text =
    people.length || interactions.length || positions.length
      ? [
          unique(start),
          ...people,
          ...new Set([...interactions, ...positions]),
          unique(end),
        ]
          .filter(Boolean)
          .join("\n")
      : unique([...start, ...end]);
  const negative = unique(parts(d.fields, ["negative"]));
  return { text, negative, missing, lost, warnings };
}
export async function database() {
  return openDB("prompt-studio", 1, {
    upgrade(db) {
      for (const name of ["workspace", "keywords"]) db.createObjectStore(name);
    },
  });
}
export async function persist(s: State, includeCustom = true) {
  const db = await database();
  const { custom, ...rest } = s;
  const tx = db.transaction(["workspace", "keywords"], "readwrite");
  tx.objectStore("workspace").put(clone(rest), "current");
  if (includeCustom) tx.objectStore("keywords").put(clone(custom), "list");
  await tx.done;
  db.close();
}
export async function restore() {
  const db = await database();
  const tx = db.transaction(["workspace", "keywords"]);
  const [rest, custom] = await Promise.all([
    tx.objectStore("workspace").get("current"),
    tx.objectStore("keywords").get("list"),
  ]);
  db.close();
  return rest ? validate({ ...rest, custom: custom ?? [] }) : initial();
}
export function validate(s: State) {
  const str = (x: unknown) => typeof x === "string";
  const pair = (f: Entry) => str(f.ko) && str(f.en);
  const known = new Map(
    [...words, ...(Array.isArray(s.custom) ? s.custom : [])].map((w) => [
      w.id,
      w,
    ]),
  );
  const fields = (fs: Fields, keys: string[]) =>
    fs &&
    typeof fs === "object" &&
    !Array.isArray(fs) &&
    Object.entries(fs).every(
      ([c, f]) =>
        keys.includes(c) &&
        pair(f) &&
        (f.extra === undefined ||
          (Array.isArray(f.extra) && f.extra.every(pair))) &&
        Array.isArray(f.ids) &&
        f.ids.every(
          (id) =>
            str(id) &&
            (!known.has(id) || known.get(id)?.c === c.split(".").at(-1)),
        ) &&
        (cats[c.split(".").at(-1)!].multi || f.ids.length <= 1) &&
        new Set(f.ids).size === f.ids.length,
    );
  const draft = (d: Draft) =>
    pair(d) &&
    (d.links === undefined ||
      (Array.isArray(d.links) &&
        d.links.every(
          (l) =>
            Number.isSafeInteger(l.from) &&
            Number.isSafeInteger(l.to) &&
            fields(l.fields, ["relation", "relative"]),
        ))) &&
    fields(d.fields, [...scene, ...groups.flat(), "negative"]) &&
    Array.isArray(d.people) &&
    new Set(d.people.map((p) => p.n)).size === d.people.length &&
    d.people.every(
      (p) =>
        Number.isSafeInteger(p.n) &&
        p.n > 0 &&
        fields(p.fields, personal.flat()),
    );
  if (
    s.version !== 1 ||
    typeof s.dark !== "boolean" ||
    !["ko", "en"].includes(s.lang) ||
    !draft(s.draft) ||
    !Array.isArray(s.items) ||
    !s.items.every(
      (i) =>
        str(i.name) &&
        (i.scope === undefined ||
          (Array.isArray(i.scope) &&
            i.scope.length > 0 &&
            new Set(i.scope).size === i.scope.length &&
            i.scope.every((x) => allScopes.includes(x)))) &&
        ["보관함", "프리셋"].includes(i.kind) &&
        draft(i.draft) &&
        (!i.saved ||
          [i.saved.ko, i.saved.en].every(
            (v) => str(v.text) && str(v.negative),
          )),
    ) ||
    !Array.isArray(s.custom) ||
    !s.custom.every(
      (w) =>
        Object.hasOwn(cats, w.c) &&
        w.k.trim() &&
        w.e.trim() &&
        Object.keys(words[0]).every((k) => str(w[k as keyof Word])) &&
        w.id.startsWith("u-") &&
        w.ko.trim() &&
        w.en.trim() &&
        (!w.img ||
          /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(w.img)),
    ) ||
    new Set(s.custom.map((w) => w.id)).size !== s.custom.length
  )
    throw Error("invalid");
  return s;
}
