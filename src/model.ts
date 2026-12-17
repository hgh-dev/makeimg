import catalog from "./catalog.json" with { type: "json" };
import { openDB } from "idb";
export const cats: Record<string, typeof catalog.cats.medium> = catalog.cats;
export const words = catalog.words;
export type Word = (typeof words)[number];
export type Lang = "ko" | "en";
export type Field = { ids: string[]; ko: string; en: string };
export type Fields = Record<string, Field>;
export type Person = { n: number; fields: Fields };
export type Draft = {
  ko: string;
  en: string;
  people: Person[];
  fields: Fields;
};
export type Item = {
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
  "subject count look dress pose action relation position background season time objects".split(
    " ",
  );
export const person =
  "sex age look face skin hair color body dress expression gaze direction pose action relation position extra".split(
    " ",
  );
export const groups = [
  "medium art texture",
  "quality detail shot angle composition lens",
  "tone mood light",
].map((s) => s.split(" "));
export const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
export function toggle(f: Field, w: Word, index: Map<string, Word>) {
  if (f.ids.includes(w.id)) {
    f.ids = f.ids.filter((i) => i !== w.id);
    return;
  }
  if (!cats[w.c].multi) f.ids = [];
  const conflicts: Record<string, string> = {
    "lens-shallow-depth-of-field": "lens-sharp-background",
    "lens-deep-depth-of-field": "lens-blurred-background",
  };
  f.ids = f.ids.filter(
    (id) => conflicts[w.id] !== id && conflicts[id] !== w.id,
  );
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
  function parts(fields: Fields, keys: string[], prefix = "") {
    return keys.flatMap((c) => {
      const f = fields[c];
      if (!f) return [];
      const label = prefix + cats[c].title;
      return [
        ...f.ids.map((id) => {
          const w = index.get(id);
          if (!w) {
            lost.push(label);
            return "";
          }
          return clean(w[lang]);
        }),
        direct(f, label),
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
  const start = unique([
    direct(d, "주제"),
    ...parts(d.fields, scene.slice(0, 4)),
  ]);
  const people = d.people
    .map((p) => {
      const label = (lang === "ko" ? "인물 " : "Person ") + p.n;
      const s = unique(parts(p.fields, person, label + " · "));
      return s ? label + ": " + s : "";
    })
    .filter(Boolean);
  const end = parts(d.fields, [...scene.slice(4), ...groups.flat()]);
  const text = people.length
    ? [start, ...people, unique(end)].filter(Boolean).join("\n")
    : unique([start, ...end]);
  const negative = unique(parts(d.fields, ["negative"]));
  return { text, negative, missing, lost };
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
  const pair = (f: Field | Draft) => str(f.ko) && str(f.en);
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
        Array.isArray(f.ids) &&
        f.ids.every(
          (id) => str(id) && (!known.has(id) || known.get(id)?.c === c),
        ) &&
        (cats[c].multi || f.ids.length <= 1) &&
        new Set(f.ids).size === f.ids.length,
    );
  const draft = (d: Draft) =>
    pair(d) &&
    fields(d.fields, [...scene, ...groups.flat(), "negative"]) &&
    Array.isArray(d.people) &&
    new Set(d.people.map((p) => p.n)).size === d.people.length &&
    d.people.every(
      (p) => Number.isSafeInteger(p.n) && p.n > 0 && fields(p.fields, person),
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
