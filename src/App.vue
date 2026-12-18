<script setup lang="ts">
import BodyPose from "./BodyPose.vue";
import { supported, checkUpdate, updateMessage, updateReady } from "./updates";
import { ref, computed, watch, nextTick, onMounted } from "vue";
import {
  WandSparkles,
  Bookmark,
  Layers,
  Tags,
  Moon,
  Sun,
  Settings2,
  RotateCcw,
  CloudCheck,
  Plus,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  UserRound,
  ExternalLink,
  Palette,
  ScanLine,
  Ruler,
  Smile,
  Shirt,
  Footprints,
  PersonStanding,
  MapPin,
  Scissors,
  Move,
  ContactRound,
  SunMedium,
  Sparkles,
  Copy,
  Check,
  X,
  Search,
  Trash2,
  Pencil,
  MinusCircle,
  Download,
  Upload,
  TextCursorInput,
  Expand,
  Minimize2,
} from "lucide-vue-next";
import {
  cats,
  settingGroups,
  profileGroups,
  fieldSnapshot,
  replaceFields,
  categoryLabel,
  presetFields,
  presetScopes,
  applyPreset,
  scopesForFields,
  type Profile,
  type SettingGroup,
  type SnapshotInfo,
  scene,
  sceneFields,
  commonFields,
  garmentModifiers,
  personGroups,
  clothing,
  modifiers,
  allScopes,
  peopleScopes,
  applyScopes,
  removePerson,
  words,
  blank,
  initial,
  compose,
  clone,
  restore,
  persist,
  toggle,
  validate,
  type Field,
  type Fields,
  type Draft,
  type Person,
  type Word,
  type Item,
  type Lang,
} from "./model";
const s = ref(initial()),
  ready = ref(false),
  status = ref("불러오는 중"),
  error = ref(""),
  notice = ref("");
let customChanged = false;
let importing = false;
let timer: number,
  toastTimer: number,
  revision = 0;
function toast(t: string) {
  notice.value = t;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (notice.value = ""), 2400);
}
async function flush() {
  if (importing) return;
  clearTimeout(timer);
  const id = ++revision;
  try {
    await persist(s.value, customChanged);
    if (id === revision) {
      customChanged = false;
      status.value = "자동 저장됨";
      error.value = "";
    }
  } catch {
    error.value =
      "기기 저장 실패 · 브라우저 권한과 용량을 확인하고 설정에서 백업하세요.";
    status.value = "저장 실패";
  }
}
onMounted(async () => {
  try {
    s.value = await restore();
    showEn.value = s.value.lang === "en" || !!s.value.draft.en;
    more.value = scene.some((c) => summary(c));
  } catch {
    error.value =
      "저장 데이터를 읽지 못했습니다. 기존 데이터 보호를 위해 자동 저장이 중지되었습니다.";
  }
  ready.value = true;
  if (!error.value) {
    status.value = "자동 저장됨";
    watch(
      () => s.value.custom,
      () => (customChanged = true),
      { deep: true, flush: "sync" },
    );
    watch(
      s,
      () => {
        status.value = "저장 중";
        revision++;
        clearTimeout(timer);
        timer = window.setTimeout(flush, 240);
      },
      { deep: true, flush: "sync" },
    );
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && status.value === "저장 중") flush();
    });
  }
});
const d = computed(() => s.value.draft),
  index = computed(
    () => new Map([...words, ...s.value.custom].map((w) => [w.id, w])),
  );
const result = computed(() => compose(d.value, index.value, s.value.lang));
const koreanPrompt = computed(() =>
  s.value.lang === "ko"
    ? result.value.text
    : compose(d.value, index.value, "ko").text,
);
const googleTranslateBase =
  "https://translate.google.com/?sl=ko&tl=en&op=translate";
const googleTranslateUrl = computed(() => {
  const text = koreanPrompt.value;
  if (!text || text.length > 5000) return "";
  const url = new URL(googleTranslateBase);
  url.searchParams.set("text", text);
  return url.href.length <= 16000 ? url.href : "";
});
const langName = computed(() => (s.value.lang === "ko" ? "한국어" : "영어"));
const languages: Lang[] = ["ko", "en"];
const nav = ["만들기", "보관함", "프리셋", "키워드 관리"];
const groupEntries = Object.entries(settingGroups) as [
  SettingGroup,
  (typeof settingGroups)[SettingGroup],
][];
const thumbs: Record<string, number> = {
  medium: 4,
  art: 5,
  texture: 6,
  quality: 7,
  detail: 8,
  shot: 9,
  angle: 10,
  composition: 11,
  lens: 12,
  tone: 13,
  mood: 14,
  light: 15,
  subject: 0,
  background: 1,
  season: 2,
  time: 3,
};
const folded = ref<boolean[]>([]),
  more = ref(false),
  expanded = ref(false),
  mobileOpen = ref(false),
  showEn = ref(false);
const dialog = ref<HTMLDialogElement>(),
  panel = ref(""),
  query = ref(""),
  category = ref("medium"),
  who = ref<Person>(),
  filter = ref(""),
  title = ref(""),
  kind = ref(""),
  opened = ref<Item>(),
  editing = ref<Word>(),
  busy = ref(false);
const scope = ref<string[]>([...allScopes]);
const available = ref<string[]>(allScopes);
const applying = ref<Item>();
const collapsedPeople = ref<Record<number, boolean>>({});
const expandedGroups = ref<Record<string, boolean>>({});
const subgroup = ref("");
const selectedOnly = ref(false);
const target = ref<Fields>({});
const fieldKey = ref("");
const fromPicker = ref(false);
const broken = ref(new Set<string>());
const byCategory = new Map<string, Word[]>();
for (const word of words) {
  if (!byCategory.has(word.c)) byCategory.set(word.c, []);
  byCategory.get(word.c)!.push(word);
}
const bucket = computed(() => [
  ...s.value.custom.filter((w) => w.c === category.value),
  ...(byCategory.get(category.value) ?? []),
]);

const subgroups = computed(() => [
  ...new Set(bucket.value.map((w) => w.sub || "기타")),
]);
function addLink() {
  d.value.links ??= [];
  d.value.links.push({
    from: d.value.people[0].n,
    to: d.value.people[1].n,
    fields: {},
  });
}
function drop(p: Person) {
  if (
    d.value.links?.some((l) => [l.from, l.to].includes(p.n)) &&
    !confirm("인물과 연결된 상호작용도 삭제할까요?")
  )
    return;
  removePerson(d.value, p.n);
}
function selectScope(i: Item) {
  applying.value = i;
  available.value = presetScopes(i);
  scope.value = [...available.value];
  open("적용 범위");
}
const isPicker = computed(() => panel.value === "선택");
const emptyField = (): Field => ({ ko: "", en: "", ids: [] });
const active = ref<Field>(emptyField());
const find = (v: string) =>
  v.toLowerCase().includes(query.value.trim().toLowerCase());
const matches = (w: Word) =>
  find([w.k, w.e, w.ko, w.en, w.d, w.descEn].join(" "));
const options = computed(() =>
  bucket.value.filter(
    (w) =>
      (!selectedOnly.value || active.value.ids.includes(w.id)) &&
      (!subgroup.value || (w.sub || "기타") === subgroup.value) &&
      matches(w) &&
      (!favoritesOnly.value || s.value.favorites.includes(w.id)) &&
      pickerAllows(w),
  ),
);
const groupId = ref<SettingGroup>("style");
const groupDefinition = computed(() => settingGroups[groupId.value]);
const presetFilter = ref("all");
const selectedFields = ref<string[]>([]);
const availableFields = ref<string[]>([]);
const snapshotName = ref("");
const snapshotMemo = ref("");
const updatePreset = ref<Item>();
const sourcePreset = ref<Item>();
const profileTarget = ref<Person>();
const sourceProfile = ref<Profile>();
const favoritesOnly = ref(false);

const favoriteWords = computed(() =>
  s.value.favorites
    .map((id) => index.value.get(id))
    .filter((word): word is Word => !!word && matches(word)),
);
const groupPresets = computed(() =>
  s.value.items.filter(
    (i) =>
      i.kind === "프리셋" &&
      presetFields(i).some((k) => groupDefinition.value.keys.includes(k)),
  ),
);
const snapshotSummary = (fields: Fields, keys: string[]) =>
  keys
    .map((k) => summary(k, fields))
    .filter(Boolean)
    .join(" · ");
function stamp(previous?: SnapshotInfo): SnapshotInfo {
  const now = new Date().toISOString();
  return {
    id: previous?.id ?? crypto.randomUUID(),
    createdAt: previous?.createdAt ?? now,
    updatedAt: now,
  };
}
function snapshots(draft: Draft) {
  return {
    ko: compose(draft, index.value, "ko"),
    en: compose(draft, index.value, "en"),
  };
}
function filterPreset(i: Item) {
  if (i.kind !== "프리셋" || presetFilter.value === "all") return true;
  const keys = presetFields(i);
  const matching = Object.entries(settingGroups)
    .filter(([, group]) => group.keys.some((key) => keys.includes(key)))
    .map(([id]) => id);
  if (presetFilter.value === "mixed")
    return (
      matching.length > 1 ||
      (!i.fieldScope && (i.scope ?? allScopes).length === allScopes.length) ||
      (matching.length > 0 &&
        presetScopes(i).some(
          (scope) => !scopesForFields(presetFields(i)).includes(scope),
        ))
    );
  if (presetFilter.value === "other") return !matching.length;
  return matching.includes(presetFilter.value);
}
function deleteFavorite(id: string) {
  s.value.favorites = s.value.favorites.filter((key) => key !== id);
}
function toggleFavorite(id: string) {
  if (s.value.favorites.includes(id)) deleteFavorite(id);
  else s.value.favorites.push(id);
}
function groupMenu(id: SettingGroup) {
  groupId.value = id;
  open("설정 관리");
}
function groupSave(copy = false) {
  availableFields.value = groupDefinition.value.keys;
  selectedFields.value = [...availableFields.value];
  snapshotName.value = groupDefinition.value.title + (copy ? " - 복사본" : "");
  snapshotMemo.value = "";
  updatePreset.value = undefined;
  open(copy ? "현재 설정 복제" : "그룹 프리셋 저장");
}
function resetGroup() {
  if (!confirm(groupDefinition.value.title + "의 현재 설정을 초기화할까요?"))
    return;
  replaceFields(d.value.fields, {}, groupDefinition.value.keys);
  close();
}
function groupSaveSubmit() {
  const keys = selectedFields.value;
  const existing = updatePreset.value;
  if (!snapshotName.value.trim() || !keys.length) return;
  if (
    existing &&
    !confirm(
      existing.name +
        "에서 교체할 항목 · " +
        keys.map(categoryLabel).join(", "),
    )
  )
    return;
  const draft = existing ? clone(existing.draft) : blank();
  replaceFields(draft.fields, d.value.fields, keys);
  const fields = [
    ...new Set([...(existing ? presetFields(existing) : []), ...keys]),
  ];
  const item: Item = {
    ...stamp(existing),
    name: snapshotName.value.trim(),
    memo: snapshotMemo.value.trim(),
    kind: "프리셋",
    draft,
    saved: snapshots(draft),
    scope: [
      ...new Set([
        ...(existing?.scope ?? (existing ? allScopes : [])),
        ...scopesForFields(fields),
      ]),
    ],
    fieldScope: fields,
  };
  if (existing) Object.assign(existing, item);
  else s.value.items.unshift(item);
  close();
  toast("프리셋을 저장했습니다");
}
function chooseUpdate() {
  const item = updatePreset.value;
  if (!item) {
    snapshotName.value = groupDefinition.value.title;
    snapshotMemo.value = "";
    selectedFields.value = [...availableFields.value];
    return;
  }
  snapshotName.value = item.name;
  snapshotMemo.value = item.memo ?? "";
  selectedFields.value = groupDefinition.value.keys.filter((k) =>
    presetFields(item).includes(k),
  );
}
function groupApply(item: Item) {
  sourcePreset.value = item;
  availableFields.value = groupDefinition.value.keys.filter((k) =>
    presetFields(item).includes(k),
  );
  selectedFields.value = [...availableFields.value];
  open("그룹 프리셋 적용");
}
function applyGroup() {
  if (!sourcePreset.value || !selectedFields.value.length) return;
  replaceFields(
    d.value.fields,
    sourcePreset.value.draft.fields,
    selectedFields.value,
  );
  close();
  toast("선택한 설정을 적용했습니다");
}
function copyPreset(item: Item) {
  s.value.items.unshift({
    ...clone(item),
    ...stamp(),
    name: item.name + " - 복사본",
  });
  toast("독립적인 복사본을 만들었습니다");
}
function editPresetMemo(item: Item) {
  const text = prompt("프리셋 메모", item.memo ?? "");
  if (text === null) return;
  Object.assign(item, stamp(item), { memo: text.trim() });
}
function personMenu(person?: Person) {
  profileTarget.value = person;
  open(person ? "인물 설정 관리" : "인물 프로필");
}
function clonePerson(p: Person) {
  const copy = addPerson();
  copy.fields = clone(p.fields);
  close();
  toast("인물 설정을 복제했습니다");
}
function profileSave() {
  if (!profileTarget.value) return;
  snapshotName.value = personLabel(profileTarget.value);
  snapshotMemo.value = "";
  availableFields.value = profileGroups.flatMap((g) => g.keys);
  selectedFields.value = [...availableFields.value];
  open("인물 프로필 저장");
}
function saveProfile() {
  if (
    !profileTarget.value ||
    !snapshotName.value.trim() ||
    !selectedFields.value.length
  )
    return;
  s.value.profiles.unshift({
    ...stamp(),
    name: snapshotName.value.trim(),
    memo: snapshotMemo.value.trim(),
    keys: [...selectedFields.value],
    fields: fieldSnapshot(profileTarget.value.fields, selectedFields.value),
  });
  close();
  toast("인물 프로필을 저장했습니다");
}
function profileApply(profile: Profile) {
  sourceProfile.value = profile;
  availableFields.value = profile.keys;
  selectedFields.value = [...profile.keys];
  open("인물 프로필 적용");
}
function applyProfile() {
  if (!sourceProfile.value || !selectedFields.value.length) return;
  const targetPerson = profileTarget.value ?? addPerson();
  replaceFields(
    targetPerson.fields,
    sourceProfile.value.fields,
    selectedFields.value,
  );
  close();
  toast("인물 프로필을 적용했습니다");
}
function profileRemove(p: Profile) {
  if (confirm(p.name + " 프로필을 삭제할까요?"))
    s.value.profiles.splice(s.value.profiles.indexOf(p), 1);
}
const filteredGroupPresets = computed(() =>
  groupPresets.value.filter((i) =>
    find(
      [i.name, i.memo, snapshotSummary(i.draft.fields, presetFields(i))].join(
        " ",
      ),
    ),
  ),
);
const filteredProfiles = computed(() =>
  s.value.profiles.filter((p) =>
    find([p.name, p.memo, snapshotSummary(p.fields, p.keys)].join(" ")),
  ),
);
const dates = (item: SnapshotInfo) =>
  [item.createdAt, item.updatedAt].map((date) =>
    date ? new Date(date).toLocaleDateString("ko-KR") : "기록 없음",
  );

const list = computed(() =>
  s.value.items.filter(
    (i) =>
      i.kind === panel.value &&
      filterPreset(i) &&
      find(
        [
          i.name,
          i.memo,
          i.saved?.ko.text,
          i.saved?.en.text,
          compose(i.draft, index.value, s.value.lang).text,
        ].join(" "),
      ),
  ),
);
const customList = computed(() =>
  s.value.custom.filter(
    (w) => (!filter.value || w.c === filter.value) && matches(w),
  ),
);
function summary(c: string, fs: Fields = d.value.fields) {
  const f = fs[c];
  return f
    ? [
        ...f.ids.map((id) => index.value.get(id)?.k || "삭제된 키워드"),
        ...[f, ...(f.extra ?? [])].map((row) => row.ko.trim() || row.en.trim()),
      ]
        .filter(Boolean)
        .join(", ")
    : "";
}
function open(name: string) {
  if (name === "만들기") {
    close();
    return;
  }
  panel.value = name;
  query.value = "";
  filter.value = "";
  nextTick(() => {
    if (!dialog.value?.open) dialog.value?.showModal();
    if (!isPicker.value && matchMedia("(pointer:fine)").matches)
      dialog.value
        ?.querySelector<HTMLInputElement>("input:not([type=file])")
        ?.focus({ preventScroll: true });
    dialog.value?.querySelector<HTMLElement>(".body")?.scrollTo(0, 0);
  });
}
function close() {
  dialog.value?.close();
  panel.value = "";
}
const groupIcons: Record<string, typeof UserRound> = {
  basic: ContactRound,
  body: Ruler,
  face: UserRound,
  hair: Scissors,
  clothing: Shirt,
  basePose: PersonStanding,
  bodyPose: Move,
  expression: Smile,
  action: Footprints,
  position: MapPin,
};
function groupKeys(keys: string[], p: Person) {
  return keys.filter((c) => c !== "relation" || !!summary(c, p.fields));
}
function groupValues(keys: string[], p: Person) {
  return groupKeys(keys, p)
    .flatMap((c) => [
      c,
      ...(clothing.includes(c) ? modifiers.map((m) => c + "." + m) : []),
    ])
    .map((c) => summary(c, p.fields))
    .filter(Boolean);
}
function personLabel(p: Person) {
  const labels = ["age", "sex", "impression"]
    .map((c) => summary(c, p.fields))
    .filter(Boolean);
  return "인물 " + p.n + (labels.length ? " · " + labels.join(" ") : "");
}
function groupOpen(n: number, id: string) {
  return expandedGroups.value[n + id] ?? id === "basic";
}
function pickerAllows(w: Word) {
  if (w.id === "action-having-a-conversation")
    return active.value.ids.includes(w.id);
  if (
    w.c !== "wear" ||
    active.value?.ids.includes(w.id) ||
    w.id.startsWith("u-")
  )
    return true;
  const garment = fieldKey.value.split(".")[0];
  if (garment === "wear") return true;
  if (w.group === "tuck") return garment === "top";
  if (w.group === "cuffs") return garment === "bottom";
  if (["closure", "sleeves"].includes(w.group))
    return ["top", "full", "outer"].includes(garment);
  return true;
}
function pick(
  c: string,
  p?: Person,
  fs = p?.fields ?? d.value.fields,
  key = c,
) {
  category.value = c;
  who.value = p;
  target.value = fs;
  fieldKey.value = key;
  subgroup.value = "";
  selectedOnly.value = false;
  active.value = fs[key] ? clone(fs[key]) : emptyField();
  favoritesOnly.value = false;
  open("선택");
}
function applyPicker() {
  const field = clone(active.value);
  field.extra = field.extra?.filter(({ ko, en }) => ko.trim() || en.trim());
  if (!field.extra?.length) delete field.extra;
  const fields = target.value;
  const key = fieldKey.value;
  if (field.ids.length || field.ko.trim() || field.en.trim() || field.extra)
    fields[key] = field;
  else delete fields[key];
  close();
}
async function addInput() {
  const field = active.value;
  field.extra ??= [];
  field.extra.push({ ko: "", en: "" });
  await nextTick();
  dialog.value
    ?.querySelector<HTMLInputElement>(".inputLine:last-child input")
    ?.focus();
}
function clear() {
  delete active.value.extra;
  Object.assign(active.value, { ids: [], ko: "", en: "" });
}
function addPerson() {
  const n =
    Math.max(
      0,
      ...d.value.people.map((p) => p.n),
      ...(d.value.links ?? []).flatMap((l) => [l.from, l.to]),
    ) + 1;
  delete collapsedPeople.value[n];
  for (const { id } of personGroups) delete expandedGroups.value[n + id];
  d.value.people.push({ n, fields: {} });
  return d.value.people.at(-1)!;
}
function reset() {
  if (confirm("작성 중인 내용을 모두 지우고 새로 시작할까요?")) {
    s.value.draft = blank();
    opened.value = undefined;
    showEn.value = s.value.lang === "en";
    more.value = false;
  }
}
function saveAs(k: string) {
  kind.value = k;
  available.value = allScopes;
  scope.value = [
    ...(opened.value?.kind === k ? presetScopes(opened.value) : allScopes),
  ];
  title.value = (
    opened.value?.kind === k
      ? opened.value.name
      : d.value.ko || d.value.en || result.value.text || ""
  ).slice(0, 45);
  open(k === "프리셋" ? "프리셋 저장" : "프롬프트 저장");
}
function save(update = false) {
  if (!title.value.trim()) return;
  if (!scope.value.length) return;
  const previous = update ? opened.value : undefined;
  const selected = scope.value;
  const explicit = previous?.fieldScope?.filter((k) =>
    scopesForFields([k]).some((scope) => selected.includes(scope)),
  );
  const fieldScope = explicit?.length ? explicit : undefined;
  const draft = applyPreset(
    blank(),
    {
      name: title.value,
      kind: kind.value,
      draft: d.value,
      scope: selected,
      fieldScope,
    },
    selected,
  );
  const item = {
    ...stamp(previous),
    memo: previous?.memo,
    fieldScope,
    scope: [...scope.value],
    name: title.value.trim(),
    kind: kind.value,
    draft,
    saved: {
      ko: compose(draft, index.value, "ko"),
      en: compose(draft, index.value, "en"),
    },
  };
  if (update && opened.value) {
    if (
      !confirm(
        "기존 항목을 다음 범위로 다시 저장할까요? " + scope.value.join(", "),
      )
    )
      return;
    Object.assign(opened.value, item);
  } else {
    s.value.items.unshift(item);
    opened.value = s.value.items[0];
  }
  close();
  toast("저장했습니다");
}
function load(i: Item, keys = presetScopes(i)) {
  if (
    !confirm(
      (keys.length === allScopes.length ? "전체 설정" : keys.join(", ")) +
        " 범위를 교체할까요?" +
        (i.fieldScope
          ? "\n세부 설정 · " +
            i.fieldScope
              .filter((k) =>
                scopesForFields([k]).some((scope) => keys.includes(scope)),
              )
              .map(categoryLabel)
              .join(", ")
          : ""),
    )
  )
    return;
  if (!keys.length) return;
  s.value.draft = applyPreset(d.value, i, keys);
  opened.value = i;
  more.value = scene.some((c) => summary(c));
  showEn.value = s.value.lang === "en" || !!d.value.en;
  close();
}
function rename(i: Item) {
  const v = prompt("새 이름", i.name);
  if (v?.trim()) Object.assign(i, stamp(i), { name: v.trim() });
}
function remove(i: Item) {
  if (confirm("삭제할까요?")) {
    s.value.items.splice(s.value.items.indexOf(i), 1);
    if (opened.value === i) opened.value = undefined;
  }
}
function edit(w?: Word) {
  fromPicker.value = isPicker.value;
  editing.value = w
    ? clone(w)
    : {
        id: "u-" + crypto.randomUUID(),
        c: filter.value || category.value,
        k: "",
        e: "",
        ko: "",
        en: "",
        d: "",
        descEn: "",
        img: "",
        group: "",
      };
  open(w ? "키워드 수정" : "키워드 추가");
}
function saveWord() {
  const w = editing.value!;
  if (!w.k.trim() || !w.e.trim()) return;
  w.ko = w.ko.trim() || w.k.trim();
  w.en = w.en.trim() || w.e.trim();
  broken.value.delete(w.id);
  const old = s.value.custom.find((v) => v.id === w.id);
  if (old) Object.assign(old, w);
  else s.value.custom.push(w);
  if (fromPicker.value && category.value === w.c) {
    subgroup.value = "";
    selectedOnly.value = false;
    open("선택");
  } else open("키워드 관리");
}
function delWord(w: Word) {
  if (confirm("키워드를 삭제할까요? 저장된 작업에서 이 표현이 제외됩니다.")) {
    s.value.custom.splice(s.value.custom.indexOf(w), 1);
    deleteFavorite(w.id);
  }
}
async function upload(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const target = editing.value!;
  busy.value = true;
  try {
    const img = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    const r = Math.min(1, 640 / Math.max(img.width, img.height));
    canvas.width = img.width * r;
    canvas.height = img.height * r;
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    img.close();
    target.img = canvas.toDataURL("image/webp", 0.85);
  } catch {
    alert("이미지를 읽을 수 없습니다.");
  } finally {
    busy.value = false;
  }
}
function backup() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(s.value)], { type: "application/json" }),
  );
  a.download = "prompt-studio-" + Date.now() + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
async function importData(e: Event) {
  const input = e.target as HTMLInputElement,
    file = input.files?.[0];
  input.value = "";
  if (!file) return;
  try {
    const data = validate(JSON.parse(await file.text()));
    if (confirm("현재 작업, 보관함, 프리셋과 키워드를 백업으로 덮어쓸까요?")) {
      importing = true;
      clearTimeout(timer);
      await persist(data);
      location.reload();
    }
  } catch {
    importing = false;
    alert("가져오기 실패 · 백업 형식, 버전 또는 저장 공간을 확인하세요.");
  }
}
const output = ref<HTMLTextAreaElement>(),
  neg = ref<HTMLTextAreaElement>();
async function selectText(negative = false) {
  mobileOpen.value = true;
  await nextTick();
  const el = negative ? neg.value : output.value;
  el?.focus();
  el?.select();
}
async function copy(negative = false) {
  const val = negative ? result.value.negative : result.value.text;
  if (!val) return;
  if (
    (result.value.missing.length || result.value.lost.length) &&
    !confirm(
      "누락된 표현이 있어 결과가 달라질 수 있습니다. 현재 내용만 복사할까요?",
    )
  )
    return;
  try {
    await navigator.clipboard.writeText(val);
  } catch {
    await selectText(negative);
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {}
    if (!ok) return toast("복사 실패 · 선택한 내용을 직접 복사해 주세요.");
  }
  toast("클립보드에 복사했습니다");
}

function applyUpdate() {
  if (
    !updateReady.value ||
    !ready.value ||
    importing ||
    error.value ||
    status.value !== "자동 저장됨" ||
    document.hidden
  )
    return;
  if (panel.value && panel.value !== "설정") return;
  if (document.activeElement?.matches("input,textarea,[contenteditable]"))
    return;
  location.reload();
}
watch([updateReady, ready, status, panel], applyUpdate, { flush: "post" });
document.addEventListener("visibilitychange", applyUpdate);
document.addEventListener("focusout", () => {
  if (updateReady.value) window.setTimeout(applyUpdate, 300);
});
</script>
<template>
  <div :class="['app', { dark: s.dark }]" v-if="ready">
    <header>
      <div class="wrap bar">
        <strong class="brand"
          ><img src="/logo.svg" alt="" />Prompt Studio</strong
        >
        <nav>
          <button
            v-for="(n, i) in nav"
            :class="{ current: !i }"
            @click="open(n)"
          >
            <component :is="[WandSparkles, Bookmark, Layers, Tags][i]" />{{ n }}
          </button>
        </nav>
        <div class="row tools">
          <button aria-label="테마 전환" @click="s.dark = !s.dark">
            <Sun v-if="s.dark" /><Moon v-else /></button
          ><button aria-label="설정" @click="open('설정')">
            <Settings2 />
          </button>
        </div>
      </div>
    </header>
    <div v-if="updateReady" class="warn wrap" role="status">
      새 버전이 준비되었습니다. 편집을 마치고 저장되면 자동으로 적용됩니다.
    </div>
    <div v-if="error" class="warn wrap">{{ error }}</div>
    <main class="wrap">
      <div class="editor">
        <div class="heading row">
          <h1>프롬프트 만들기</h1>
          <small><CloudCheck />{{ status }}</small
          ><button class="push" @click="reset"><RotateCcw />초기화</button>
        </div>
        <section class="topic">
          <div class="row">
            <h2><TextCursorInput />주제</h2>
            <button class="push en" @click="showEn = !showEn">
              {{ showEn ? "영어 입력 닫기" : "+ 영어 입력" }}
            </button>
          </div>
          <textarea
            aria-label="한국어 주제"
            v-model="d.ko"
            placeholder="어떤 이미지를 만들고 싶으신가요?&#10;예) 노을이 지는 해변을 따라 산책하는 두 사람"
          ></textarea>
          <textarea
            v-if="showEn"
            aria-label="영어 주제"
            v-model="d.en"
            placeholder="영어 주제를 입력하세요 (자동 번역되지 않습니다)"
          ></textarea>
        </section>
        <section class="scene-settings" aria-labelledby="scene-title">
          <h2 id="scene-title">
            <button
              class="row full settings-toggle"
              :aria-expanded="more"
              aria-controls="scene-fields"
              @click="more = !more"
            >
              <SlidersHorizontal aria-hidden="true" />장면 설정
              <component
                class="push"
                :is="more ? ChevronUp : ChevronDown"
                aria-hidden="true"
              />
            </button>
          </h2>
          <div v-show="more" id="scene-fields">
            <div class="fields">
              <button
                v-for="c in sceneFields"
                @click="pick(c)"
                :class="{ selected: summary(c) }"
              >
                {{ cats[c].title }}<small>{{ summary(c) || "＋" }}</small>
              </button>
            </div>
            <details class="common-settings">
              <summary>
                전체 피사체 공통 설정
                <small>{{
                  commonFields
                    .map((c) => summary(c))
                    .filter(Boolean)
                    .join(" · ")
                }}</small>
              </summary>
              <div class="fields">
                <button
                  v-for="c in commonFields"
                  :key="c"
                  @click="pick(c)"
                  :class="{ selected: summary(c) }"
                >
                  {{ cats[c].title }}<small>{{ summary(c) || "＋" }}</small>
                </button>
              </div>
            </details>
          </div>
        </section>
        <div class="row reuse-buttons person-actions">
          <button class="outline" @click="personMenu()">인물 프로필</button>
          <button class="outline" @click="addPerson">
            <UserRound aria-hidden="true" />인물 추가
          </button>
        </div>
        <section
          v-for="p in d.people"
          :key="p.n"
          class="person-settings"
          :aria-labelledby="'person-title-' + p.n"
        >
          <div class="row person-header">
            <h2 :id="'person-title-' + p.n">
              <button
                class="row full settings-toggle"
                :aria-expanded="!collapsedPeople[p.n]"
                :aria-controls="'person-fields-' + p.n"
                @click="collapsedPeople[p.n] = !collapsedPeople[p.n]"
              >
                <UserRound aria-hidden="true" />인물 {{ p.n }}
                <component
                  :is="collapsedPeople[p.n] ? ChevronDown : ChevronUp"
                  aria-hidden="true"
                />
              </button>
            </h2>
            <div class="row push person-header-actions">
              <button
                type="button"
                :aria-label="'인물 ' + p.n + ' 설정 관리'"
                @click="personMenu(p)"
              >
                ⋯
              </button>
              <button
                type="button"
                :aria-label="'인물 ' + p.n + ' 삭제'"
                @click="drop(p)"
              >
                <Trash2 />
              </button>
            </div>
          </div>
          <div
            v-show="!collapsedPeople[p.n]"
            :id="'person-fields-' + p.n"
            class="person-fields"
          >
            <div
              v-for="{ id, title, keys } in personGroups"
              :key="id"
              class="fold person-group"
              :data-group="id"
            >
              <h3>
                <button
                  class="full row group-toggle"
                  :aria-expanded="groupOpen(p.n, id)"
                  :aria-controls="'person-' + p.n + '-' + id"
                  @click="expandedGroups[p.n + id] = !groupOpen(p.n, id)"
                >
                  <component :is="groupIcons[id]" aria-hidden="true" />
                  <span class="group-label"
                    ><span>{{ title }}</span
                    ><small
                      v-if="groupValues(keys, p).length"
                      :title="groupValues(keys, p).join(' · ')"
                      >{{ groupValues(keys, p).join(" · ") }}</small
                    ></span
                  >
                  <span
                    class="group-count"
                    :aria-label="'설정 ' + groupValues(keys, p).length + '개'"
                    >{{ groupValues(keys, p).length }}</span
                  >
                  <component
                    :is="groupOpen(p.n, id) ? ChevronUp : ChevronDown"
                    aria-hidden="true"
                  />
                </button>
              </h3>
              <div
                v-if="groupOpen(p.n, id)"
                :id="'person-' + p.n + '-' + id"
                class="person-group-fields"
              >
                <BodyPose
                  v-if="id === 'bodyPose'"
                  :selected="
                    Object.fromEntries(
                      keys.map((key) => [key, summary(key, p.fields)]),
                    )
                  "
                  @pick="pick($event, p)"
                />
                <div class="fields">
                  <div v-for="c in groupKeys(keys, p)" :key="c">
                    <button
                      class="full"
                      @click="pick(c, p)"
                      :class="{ selected: summary(c, p.fields) }"
                    >
                      {{
                        c === "relation"
                          ? "기존 인물 관계 (대상 미지정)"
                          : cats[c].title
                      }}<small>{{ summary(c, p.fields) || "＋" }}</small>
                    </button>
                    <div
                      v-if="
                        clothing.includes(c) &&
                        (summary(c, p.fields) ||
                          modifiers.some((m) => summary(c + '.' + m, p.fields)))
                      "
                      class="attributes"
                    >
                      <small
                        >종류를 바꾸면 이 품목의 속성이 유지됩니다. 종류를
                        지우면 속성은 출력에서 제외됩니다.</small
                      >
                      <button
                        v-for="m in modifiers.filter(
                          (m) =>
                            garmentModifiers(c).includes(m) ||
                            summary(c + '.' + m, p.fields),
                        )"
                        :key="m"
                        @click="pick(m, p, p.fields, c + '.' + m)"
                        :class="{ selected: summary(c + '.' + m, p.fields) }"
                      >
                        {{ cats[m].title
                        }}<small>{{
                          summary(c + "." + m, p.fields) || "＋"
                        }}</small>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section v-if="d.people.length > 1" aria-labelledby="interaction-title">
          <div class="row interaction-header">
            <h2 id="interaction-title">인물 간 상호작용</h2>
            <button class="outline push" @click="addLink">
              <Plus />상호작용 추가
            </button>
          </div>
          <div v-for="(link, j) in d.links" class="fold">
            <div class="row link-people">
              <label
                >주체<select aria-label="주체" v-model="link.from">
                  <option
                    v-for="p in d.people"
                    :disabled="p.n === link.to"
                    :value="p.n"
                  >
                    {{ personLabel(p) }}
                  </option>
                </select></label
              >
              <button
                aria-label="주체와 대상 교환"
                @click="[link.from, link.to] = [link.to, link.from]"
              >
                ⇄
              </button>
              <label
                >대상<select aria-label="대상" v-model="link.to">
                  <option
                    v-for="p in d.people"
                    :disabled="p.n === link.from"
                    :value="p.n"
                  >
                    {{ personLabel(p) }}
                  </option>
                </select></label
              >
              <button aria-label="상호작용 삭제" @click="d.links?.splice(j, 1)">
                <Trash2 />
              </button>
            </div>
            <div class="fields">
              <button
                v-for="c in ['relative', 'relation']"
                @click="pick(c, undefined, link.fields)"
              >
                {{ c === "relation" ? "상호작용 종류" : cats[c].title
                }}<small>{{ summary(c, link.fields) || "＋" }}</small>
              </button>
            </div>
          </div>
        </section>
        <section
          v-for="([id, group], i) in groupEntries"
          :key="id"
          :data-setting-group="id"
        >
          <div class="row">
            <button
              class="row full"
              @click="folded[i] = !folded[i]"
              :aria-expanded="!folded[i]"
            >
              <h2>
                <component :is="[Palette, ScanLine, SunMedium][i]" />{{
                  group.title
                }}
              </h2>
              <component
                class="push"
                :is="folded[i] ? ChevronDown : ChevronUp"
              />
            </button>
            <button
              class="outline reuse-menu"
              :aria-label="group.title + ' 설정 관리'"
              @click="groupMenu(id)"
            >
              ⋯
            </button>
          </div>
          <div class="tiles" v-if="!folded[i]">
            <button
              class="tile"
              v-for="c in group.keys"
              :class="{ selected: summary(c) }"
              @click="pick(c)"
            >
              <img
                :src="
                  './img/g' +
                  (thumbs[c] ??
                    (
                      {
                        palette: 13,
                        focus: 12,
                        focal: 12,
                        perspective: 11,
                        cameraSide: 10,
                        strength: 15,
                        lighting: 15,
                      } as Record<string, number>
                    )[c]) +
                  '.webp'
                "
                alt=""
                loading="lazy"
              />
              <span
                >{{ cats[c].title
                }}<component
                  :is="summary(c) ? Check : Plus"
                  class="push" /></span
              ><small v-if="summary(c)">{{ summary(c) }}</small>
            </button>
          </div>
        </section>
      </div>
      <aside :class="{ mobileOpen, expanded }">
        <section>
          <div class="row">
            <h2><Sparkles />프롬프트 결과</h2>
            <button
              class="push desktop"
              aria-label="결과 크기 조절"
              @click="expanded = !expanded"
            >
              <component :is="expanded ? Minimize2 : Expand" /></button
            ><button class="push mobile" @click="mobileOpen = !mobileOpen">
              {{ mobileOpen ? "접기" : "펼치기"
              }}<component :is="mobileOpen ? ChevronUp : ChevronDown" />
            </button>
          </div>
          <div class="outputBody">
            <div class="switch">
              <button
                v-for="l in languages"
                :class="{ chosen: s.lang === l }"
                @click="
                  s.lang = l;
                  if (l === 'en') showEn = true;
                "
              >
                {{ l === "ko" ? "한국어" : "English" }}
              </button>
            </div>
            <div class="warn" v-if="result.missing.length">
              {{ langName }} 미완성 · {{ result.missing.join(", ") }} 입력이
              빠져 결과가 달라질 수 있습니다.
            </div>
            <div class="warn" v-if="result.lost.length">
              삭제된 키워드 제외 · {{ result.lost.join(", ") }}
            </div>
            <div class="warn" v-for="msg in result.warnings">{{ msg }}</div>
            <div class="paper" :class="{ empty: !result.text }">
              <svg
                v-if="!result.text"
                class="waves"
                viewBox="0 0 400 155"
                preserveAspectRatio="none"
              >
                <path
                  v-for="n in 45"
                  :d="
                    'M-10 ' +
                    (35 + n * 2.5) +
                    ' C130 ' +
                    (-60 + n * 6) +
                    ' 212 ' +
                    (245 - n * 3.7) +
                    ' 410 ' +
                    (25 + n * 2.9)
                  "
                  fill="none"
                  stroke="currentColor"
                  stroke-width=".75"
                />
              </svg>
              <textarea
                ref="output"
                aria-label="프롬프트 결과"
                readonly
                :value="result.text"
                placeholder="주제를 입력하거나 요소를 선택하면&#10;여기에 프롬프트가 표시됩니다."
              ></textarea>
              <div class="row">
                <small>{{ result.text.length }}자</small
                ><button class="push" @click="selectText()">전체 선택</button>
              </div>
            </div>
            <button class="row full negative" @click="pick('negative')">
              <MinusCircle />네거티브 프롬프트<small>선택</small
              ><Plus class="push" />
            </button>
            <div v-if="result.negative" class="row">
              <textarea readonly ref="neg" :value="result.negative"></textarea
              ><button aria-label="네거티브 복사" @click="copy(true)">
                <Copy />
              </button>
            </div>
            <button
              class="primary full"
              :disabled="!result.text"
              @click="copy()"
            >
              <Copy />프롬프트 복사
            </button>
            <div v-if="koreanPrompt" class="translate-actions">
              <a
                class="outline"
                :href="googleTranslateUrl || googleTranslateBase"
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink />Google 번역으로 열기
              </a>
              <small v-if="googleTranslateUrl"
                >누르면 한국어 프롬프트가 Google 번역에 전달됩니다.</small
              >
              <template v-else>
                <small
                  >프롬프트가 길어 자동으로 전달할 수 없습니다. 아래 원문을
                  복사해 Google 번역에 나누어 붙여넣으세요.</small
                >
                <textarea
                  readonly
                  :value="koreanPrompt"
                  aria-label="번역용 한국어 원문"
                ></textarea>
              </template>
            </div>
            <div class="row saves">
              <button class="outline" @click="saveAs('보관함')">
                <Bookmark />저장</button
              ><button class="outline" @click="saveAs('프리셋')">
                <Layers />프리셋 저장
              </button>
            </div>
          </div>
          <div class="mini row">
            <span>{{
              result.text || "아직 입력한 내용이 없습니다."
            }}</span><button aria-label="복사" @click="copy()"><Copy /></button>
          </div>
        </section>
      </aside>
    </main>
    <dialog
      aria-labelledby="dialog-title"
      ref="dialog"
      :class="{ picker: isPicker }"
      @cancel.prevent="close"
      @click.self="close"
    >
      <div class="inside" v-if="panel">
        <div class="row modalhead">
          <h2 id="dialog-title">
            {{
              isPicker
                ? (who ? "인물 " + who.n + " · " : "") + categoryLabel(fieldKey)
                : panel
            }}
          </h2>
          <small v-if="isPicker"
            >{{ cats[category].multi ? "복수" : "단일" }} 선택</small
          ><button class="push" aria-label="닫기" @click="close"><X /></button>
        </div>
        <template v-if="isPicker">
          <div class="pad">
            <p>{{ cats[category].hint }}</p>
            <div class="row">
              <label class="search"
                ><Search /><input
                  v-model="query"
                  placeholder="키워드 검색" /></label
              ><button @click="clear"><RotateCcw />선택 해제</button>
            </div>
          </div>
          <div class="body">
            <div class="row filters">
              <select
                v-if="subgroups.length > 1"
                aria-label="하위 분류"
                v-model="subgroup"
              >
                <option value="">전체 분류</option>
                <option v-for="sub in subgroups">{{ sub }}</option></select
              ><button
                :aria-pressed="selectedOnly"
                @click="selectedOnly = !selectedOnly"
              >
                선택됨 {{ active.ids.length }}</button
              ><button
                :aria-pressed="favoritesOnly"
                @click="favoritesOnly = !favoritesOnly"
              >
                즐겨찾기만
              </button>
              <button class="push" @click="edit()">＋ 키워드 등록</button>
            </div>
            <div class="cards">
              <div v-for="w in options" :key="w.id" class="keyword-row">
                <button
                  class="card"
                  :title="w.descEn"
                  :aria-pressed="active.ids.includes(w.id)"
                  @click="toggle(active, w, index)"
                >
                  <img
                    v-if="w.img && !broken.has(w.id)"
                    :src="w.img"
                    loading="lazy"
                    :alt="w.k"
                    @error="broken.add(w.id)"
                  />
                  <div v-else class="none">
                    {{ w.img ? "이미지 로딩 실패" : "이미지 미등록" }}
                  </div>
                  <div class="definition">
                    <b>{{ w.k }}</b><small>{{ w.e }}</small>
                    <p>{{ w.d }}</p>
                    <small>{{ w.descEn }}</small>
                  </div>
                  <Check v-if="active.ids.includes(w.id)" />
                </button>
                <button
                  type="button"
                  class="favorite-star"
                  :aria-label="w.k + ' 즐겨찾기'"
                  :aria-pressed="s.favorites.includes(w.id)"
                  @click="toggleFavorite(w.id)"
                >
                  {{ s.favorites.includes(w.id) ? "★" : "☆" }}
                </button>
              </div>
            </div>
            <p v-if="!options.length">검색 결과가 없습니다.</p>
          </div>
          <div class="pad direct">
            <div class="row inputTitle">
              <b>직접 입력</b
              ><button
                class="push"
                aria-label="직접 입력 추가"
                @click="addInput"
              >
                <Plus /> 추가
              </button>
            </div>
            <div class="inputLines">
              <div
                class="row inputLine"
                v-for="(row, i) in [active, ...(active.extra ?? [])]"
                :key="i"
              >
                <input
                  placeholder="한국어 표현"
                  :aria-label="'한국어 표현 ' + (i + 1)"
                  v-model="row.ko"
                />
                <input
                  placeholder="영어 표현"
                  :aria-label="'영어 표현 ' + (i + 1)"
                  v-model="row.en"
                />
                <button
                  v-if="i"
                  :aria-label="'입력 ' + (i + 1) + ' 삭제'"
                  @click="active.extra?.splice(i - 1, 1)"
                >
                  <MinusCircle />
                </button>
              </div>
            </div>
          </div>
          <footer class="picker-actions row">
            <button class="outline" type="button" @click="close">취소</button>
            <button class="primary" type="button" @click="applyPicker">
              완료
            </button>
          </footer>
        </template>
        <div v-else class="body">
          <div
            v-if="panel === '프리셋 저장' || panel === '적용 범위'"
            class="ranges"
          >
            <b>{{ panel === "적용 범위" ? "덮어쓸 범위" : "저장 범위" }}</b>
            <div class="row">
              <button @click="scope = [...available]">전체 선택</button
              ><button @click="scope = []">해제</button
              ><button
                @click="
                  scope = available.filter((k) => peopleScopes.includes(k))
                "
              >
                인물 설정
              </button>
            </div>
            <label v-for="k in available"
              ><input type="checkbox" v-model="scope" :value="k" />{{
                k
              }}</label
            >
            <p>
              인물 설정 전체를 선택하면 명단도 교체됩니다. 일부만 선택하면 같은
              번호에 적용하며 없는 인물은 추가합니다.
            </p>
            <button
              v-if="panel === '적용 범위' && applying"
              class="primary full"
              :disabled="!scope.length"
              @click="load(applying, scope)"
            >
              선택한 범위 적용
            </button>
          </div>
          <template v-if="panel === '적용 범위'"></template
          ><template v-else-if="panel === '설정 관리'">
            <h3>{{ groupDefinition.title }}</h3>
            <div class="reuse-buttons">
              <button class="outline" @click="groupSave(true)">
                설정 복제
              </button>
              <button class="outline" @click="groupSave()">설정 저장</button>
              <button class="outline" @click="open('그룹 프리셋 불러오기')">
                저장된 설정 불러오기
              </button>
              <button class="outline" @click="resetGroup">설정 초기화</button>
            </div>
          </template>
          <template v-else-if="panel === '인물 설정 관리' && profileTarget">
            <h3>{{ personLabel(profileTarget) }}</h3>
            <div class="reuse-buttons">
              <button class="outline" @click="clonePerson(profileTarget)">
                인물 설정 복제
              </button>
              <button class="outline" @click="profileSave">
                인물 프로필 저장
              </button>
              <button class="outline" @click="open('인물 프로필')">
                인물 프로필 불러오기
              </button>
            </div>
          </template>
          <form
            v-else-if="
              [
                '그룹 프리셋 저장',
                '현재 설정 복제',
                '인물 프로필 저장',
                '그룹 프리셋 적용',
                '인물 프로필 적용',
              ].includes(panel)
            "
            @submit.prevent="
              panel === '인물 프로필 저장'
                ? saveProfile()
                : panel === '인물 프로필 적용'
                  ? applyProfile()
                  : panel === '그룹 프리셋 적용'
                    ? applyGroup()
                    : groupSaveSubmit()
            "
          >
            <h3>
              {{
                panel.startsWith("인물")
                  ? profileTarget
                    ? personLabel(profileTarget)
                    : "새 인물 추가"
                  : groupDefinition.title
              }}
            </h3>
            <p v-if="panel === '그룹 프리셋 적용' && sourcePreset">
              ‘{{ sourcePreset.name }}’의 체크한 항목으로 현재 설정을
              교체합니다. 저장값이 빈 항목은 초기화됩니다.
            </p>
            <p v-if="panel === '인물 프로필 적용' && sourceProfile">
              ‘{{ sourceProfile.name }}’의 체크한 항목을
              {{ profileTarget ? "현재 인물에" : "새 인물에" }} 적용합니다.
              저장값이 빈 항목은 초기화됩니다.
            </p>
            <template v-if="!panel.endsWith('적용')">
              <label v-if="panel === '그룹 프리셋 저장' && groupPresets.length"
                >저장 대상
                <select v-model="updatePreset" @change="chooseUpdate">
                  <option :value="undefined">새 프리셋</option>
                  <option
                    v-for="i in groupPresets"
                    :key="i.id ?? s.items.indexOf(i)"
                    :value="i"
                  >
                    {{ i.name }}
                  </option>
                </select>
              </label>
              <label
                >저장 이름<input v-model="snapshotName" required maxlength="80"
              /></label>
              <label
                >메모<textarea v-model="snapshotMemo" maxlength="1000" />
              </label>
              <p>
                현재 설정 ·
                {{
                  panel === "인물 프로필 저장"
                    ? snapshotSummary(profileTarget!.fields, selectedFields) ||
                      "없음"
                    : snapshotSummary(d.fields, selectedFields) || "없음"
                }}
              </p>
            </template>
            <fieldset class="reuse-fields">
              <legend>
                {{ panel.endsWith("적용") ? "적용할 항목" : "저장할 항목" }}
              </legend>
              <div class="row">
                <button
                  type="button"
                  @click="selectedFields = [...availableFields]"
                >
                  전체 선택
                </button>
                <button type="button" @click="selectedFields = []">
                  선택 해제
                </button>
              </div>
              <template v-if="panel.startsWith('인물')">
                <details
                  v-for="group in profileGroups.filter((g) =>
                    g.keys.some((k) => availableFields.includes(k)),
                  )"
                  :key="group.id"
                >
                  <summary>
                    {{ group.title }} ·
                    {{
                      group.keys.filter((k) => selectedFields.includes(k))
                        .length
                    }}개
                  </summary>
                  <label
                    v-for="key in group.keys.filter((k) =>
                      availableFields.includes(k),
                    )"
                    :key="key"
                    ><input
                      type="checkbox"
                      :value="key"
                      v-model="selectedFields"
                    />{{ categoryLabel(key) }}</label
                  >
                </details>
              </template>
              <template v-else>
                <label v-for="key in availableFields" :key="key">
                  <input
                    type="checkbox"
                    :value="key"
                    v-model="selectedFields"
                  />{{ categoryLabel(key) }}
                  <small>{{
                    snapshotSummary(
                      panel.endsWith("적용") && sourcePreset
                        ? sourcePreset.draft.fields
                        : d.fields,
                      [key],
                    )
                  }}</small>
                </label>
              </template>
            </fieldset>
            <div class="row reuse-buttons">
              <button type="button" class="outline" @click="close">취소</button>
              <button class="primary" :disabled="!selectedFields.length">
                {{
                  panel.endsWith("적용")
                    ? "선택한 항목 적용"
                    : updatePreset && panel === "그룹 프리셋 저장"
                      ? "프리셋 업데이트"
                      : "저장"
                }}
              </button>
            </div>
          </form>
          <template
            v-else-if="
              panel === '그룹 프리셋 불러오기' ||
              panel === '인물 프로필' ||
              panel === '즐겨찾기'
            "
          >
            <h3 v-if="panel === '그룹 프리셋 불러오기'">
              {{ groupDefinition.title }}
            </h3>
            <p v-if="panel === '인물 프로필'">
              {{
                profileTarget
                  ? personLabel(profileTarget) +
                    "에 적용할 프로필을 선택하세요."
                  : "프로필을 선택하면 새 인물에 적용할 수 있습니다."
              }}
            </p>
            <label class="search"
              ><Search /><input v-model="query" placeholder="검색"
            /></label>
            <template v-if="panel === '그룹 프리셋 불러오기'">
              <div
                v-for="i in filteredGroupPresets"
                :key="i.id"
                class="reuse-entry"
              >
                <strong>{{ i.name }}</strong>
                <small>{{
                  snapshotSummary(
                    i.draft.fields,
                    groupDefinition.keys.filter((k) =>
                      presetFields(i).includes(k),
                    ),
                  )
                }}</small>
                <small v-if="i.memo">{{ i.memo }}</small>
                <div class="row reuse-buttons">
                  <button class="outline" @click="groupApply(i)">
                    불러오기 · 범위 선택
                  </button>
                  <button class="outline" @click="copyPreset(i)">복제</button>
                </div>
              </div>
              <p v-if="!filteredGroupPresets.length">
                저장된 관련 프리셋이 없습니다.
              </p>
            </template>
            <template v-else-if="panel === '인물 프로필'">
              <div
                v-for="p in filteredProfiles"
                :key="p.id"
                class="reuse-entry"
              >
                <strong>{{ p.name }}</strong><small>{{
                  snapshotSummary(p.fields, p.keys)
                }}</small
                ><small v-if="p.memo">{{ p.memo }}</small>
                <div class="row reuse-buttons">
                  <button class="outline" @click="profileApply(p)">
                    불러오기 · 범위 선택
                  </button>
                  <button class="outline" @click="profileRemove(p)">
                    삭제
                  </button>
                </div>
              </div>
              <p v-if="!filteredProfiles.length">
                저장된 인물 프로필이 없습니다.
              </p>
            </template>
            <template v-else>
              <div v-for="w in favoriteWords" :key="w.id" class="row entry">
                <div>
                  {{ w.k }} · {{ w.e }}<small>{{ cats[w.c].title }}</small>
                </div>
                <button
                  aria-label="즐겨찾기 제거"
                  @click="deleteFavorite(w.id)"
                >
                  ★
                </button>
              </div>
              <p v-if="!favoriteWords.length">즐겨찾는 키워드가 없습니다.</p>
            </template>
          </template>
          <template v-else-if="panel === '설정'"
            ><h3>이 기기의 데이터</h3>
            <p>
              브라우저 데이터를 삭제하면 작업도 사라집니다. 다른 기기로 옮기거나
              보관하려면 JSON 파일로 백업하세요.
            </p>
            <button class="outline full" @click="backup">
              <Download />JSON 내보내기</button
            ><label class="outline full"
              ><Upload />JSON 가져오기<input
                type="file"
                accept=".json"
                @change="importData"
                class="file"
            /></label>
            <template v-if="supported">
              <h3>앱 업데이트</h3>
              <button class="outline full" @click="checkUpdate(true)">
                업데이트 확인
              </button>
              <p role="status">
                {{ updateReady ? "새 버전 준비 완료" : updateMessage }}
              </p>
            </template>
            <h3>앱 설치</h3>
            <small
              >일부 아이콘 · Twemoji © Twitter and contributors (CC BY 4.0, 크기
              조정 및 조합) · github.com/jdecked/twemoji ·
              creativecommons.org/licenses/by/4.0/</small
            >
            <p>
              Chrome 메뉴의 앱 설치 또는 Safari 공유 메뉴의 홈 화면에 추가를
              선택하세요. 첫 로딩과 캐시 준비 이후 오프라인으로 사용할 수
              있습니다.
            </p></template
          >
          <form v-else-if="panel.endsWith('저장')" @submit.prevent="save()">
            <label
              >이름<input
                required
                v-model="title"
                placeholder="이름을 입력하세요" /></label
            ><button
              class="primary full"
              :disabled="!title.trim() || !scope.length"
            >
              {{ opened?.kind === kind ? "새 복사본 저장" : "저장" }}</button
            ><button
              type="button"
              v-if="opened?.kind === kind"
              class="outline full"
              @click="save(true)"
            >
              기존 항목 수정
            </button>
          </form>
          <form
            v-else-if="
              editing && ['키워드 추가', '키워드 수정'].includes(panel)
            "
            @submit.prevent="saveWord"
          >
            <label
              >카테고리<select
                v-model="editing.c"
                :disabled="s.custom.some((w) => w.id === editing?.id)"
              >
                <option v-for="(v, c) in cats" :value="c">{{ v.title }}</option>
              </select></label
            >
            <div class="row">
              <label>한국어 명칭<input required v-model="editing.k" /></label
              ><label>영어 명칭<input required v-model="editing.e" /></label>
            </div>
            <div class="row">
              <label
                >한국어 표현<input
                  v-model="editing.ko"
                  placeholder="기본값은 명칭" /></label
              ><label
                >영어 표현<input
                  v-model="editing.en"
                  placeholder="기본값은 명칭"
              /></label>
            </div>
            <label>설명<input v-model="editing.d" /></label
            ><label
              >예시 이미지<input type="file" accept="image/*" @change="upload"
            /></label>
            <div class="row" v-if="editing.img">
              <img width="84" :src="editing.img" /><button
                type="button"
                @click="editing.img = ''"
              >
                제거
              </button>
            </div>
            <button class="primary full" :disabled="busy">키워드 저장</button>
          </form>
          <template v-else>
            <label class="search"
              ><Search /><input placeholder="검색" v-model="query"
            /></label>
            <select
              v-if="panel === '프리셋'"
              aria-label="프리셋 종류"
              v-model="presetFilter"
            >
              <option value="all">전체</option>
              <option value="mixed">전체 및 복합 프리셋</option>
              <option v-for="(g, id) in settingGroups" :key="id" :value="id">
                {{ g.title }}
              </option>
              <option value="other">기타 기존 프리셋</option>
            </select>
            <template v-if="panel === '키워드 관리'">
              <button class="outline" @click="open('즐겨찾기')">
                즐겨찾기
              </button>
              <div class="row manage">
                <select v-model="filter">
                  <option value="">전체 카테고리</option>
                  <option v-for="(v, c) in cats" :value="c">
                    {{ v.title }}
                  </option></select
                ><button class="primary" @click="edit()">
                  <Plus />키워드 추가
                </button>
              </div>
              <p v-if="!customList.length">표시할 사용자 키워드가 없습니다.</p>
              <div v-for="w in customList" class="row entry">
                <div>
                  {{ w.k }} · {{ w.e }}<small>{{ cats[w.c].title }}</small>
                </div>
                <button aria-label="수정" @click="edit(w)"><Pencil /></button
                ><button aria-label="삭제" @click="delWord(w)">
                  <Trash2 />
                </button></div
            ></template>
            <template v-else
              ><p>항목을 불러온 후 수정하고 저장할 수 있습니다.</p>
              <div v-for="i in list" :key="i.id ?? s.items.indexOf(i)">
                <div class="row entry">
                  <button @click="load(i)">
                    {{ i.name
                    }}<small>{{
                      (i.kind === "프리셋" &&
                      i.scope?.length &&
                      i.scope.length < allScopes.length
                        ? i.scope.join(" · ") + " — "
                        : "") +
                      (i.saved?.[s.lang].text ||
                        compose(i.draft, index, s.lang).text)
                    }}</small></button
                  ><button v-if="i.kind === '프리셋'" @click="selectScope(i)">
                    범위 선택</button
                  ><button aria-label="이름 변경" @click="rename(i)">
                    <Pencil /></button
                  ><button aria-label="삭제" @click="remove(i)">
                    <Trash2 />
                  </button>
                </div>
                <div v-if="i.kind === '프리셋'" class="reuse-entry">
                  <small>{{ presetScopes(i).join(" · ") }}</small><small
                    v-if="i.memo"
                    >{{ i.memo }}</small
                  >
                  <small>생성 {{ dates(i)[0] }} · 수정 {{ dates(i)[1] }}</small>
                  <div class="row reuse-buttons">
                    <button @click="editPresetMemo(i)">메모 수정</button>
                    <button @click="copyPreset(i)">복제</button>
                    <button
                      @click="
                        opened = i;
                        saveAs('프리셋');
                      "
                    >
                      업데이트
                    </button>
                  </div>
                </div>
                <details v-if="i.saved" class="snapshot">
                  <summary>저장 당시 원문</summary>
                  <p v-for="l in languages">
                    {{ i.saved[l].text
                    }}{{
                      i.saved[l].negative ? "\n(−) " + i.saved[l].negative : ""
                    }}
                  </p>
                </details>
              </div>
              <p v-if="!list.length">표시할 항목이 없습니다.</p></template
            >
          </template>
        </div>
      </div>
    </dialog>
    <div class="toast" role="status" v-if="notice">{{ notice }}</div>
  </div>
</template>
