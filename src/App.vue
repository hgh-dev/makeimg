<script setup lang="ts">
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
  Palette,
  ScanLine,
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
  scene,
  person,
  groups,
  words,
  blank,
  initial,
  compose,
  clone,
  restore,
  persist,
  toggle,
  validate,
  type Fields,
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
const langName = computed(() => (s.value.lang === "ko" ? "한국어" : "영어"));
const languages: Lang[] = ["ko", "en"];
const nav = ["만들기", "보관함", "프리셋", "키워드 관리"];
const sections = ["스타일 및 표현 방식", "품질 및 구도", "색감 및 분위기"];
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
const isPicker = computed(() => panel.value === "선택");
const active = computed(
  () => (who.value?.fields ?? d.value.fields)[category.value]!,
);
const find = (v: string) =>
  v.toLowerCase().includes(query.value.trim().toLowerCase());
const matches = (w: Word) => find([w.k, w.e, w.ko, w.en, w.d].join(" "));
const options = computed(() =>
  [...s.value.custom, ...words].filter(
    (w) => w.c === category.value && matches(w),
  ),
);
const list = computed(() =>
  s.value.items.filter(
    (i) =>
      i.kind === panel.value &&
      find(
        [
          i.name,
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
        f.ko.trim() || f.en.trim(),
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
function pick(c: string, p?: Person) {
  category.value = c;
  who.value = p;
  const fs = p?.fields ?? d.value.fields;
  fs[c] ??= { ko: "", en: "", ids: [] };
  open("선택");
}
function clear() {
  Object.assign(active.value, { ids: [], ko: "", en: "" });
}
function addPerson() {
  const n = Math.max(0, ...d.value.people.map((p) => p.n)) + 1;
  d.value.people.push({ n, fields: {} });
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
  title.value = (
    opened.value?.kind === k
      ? opened.value.name
      : d.value.ko || d.value.en || result.value.text || ""
  ).slice(0, 45);
  open(k === "프리셋" ? "프리셋 저장" : "프롬프트 저장");
}
function save(update = false) {
  if (!title.value.trim()) return;
  const item = {
    name: title.value.trim(),
    kind: kind.value,
    draft: clone(d.value),
    saved: {
      ko: compose(d.value, index.value, "ko"),
      en: compose(d.value, index.value, "en"),
    },
  };
  if (update && opened.value) Object.assign(opened.value, item);
  else {
    s.value.items.unshift(item);
    opened.value = s.value.items[0];
  }
  close();
  toast("저장했습니다");
}
function load(i: Item) {
  if (!confirm("현재 작업을 선택한 설정으로 교체할까요?")) return;
  s.value.draft = clone(i.draft);
  opened.value = i;
  more.value = scene.some((c) => summary(c));
  showEn.value = s.value.lang === "en" || !!d.value.en;
  close();
}
function rename(i: Item) {
  const v = prompt("새 이름", i.name);
  if (v?.trim()) i.name = v.trim();
}
function remove(i: Item) {
  if (confirm("삭제할까요?")) {
    s.value.items.splice(s.value.items.indexOf(i), 1);
    if (opened.value === i) opened.value = undefined;
  }
}
function edit(w?: Word) {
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
  const old = s.value.custom.find((v) => v.id === w.id);
  if (old) Object.assign(old, w);
  else s.value.custom.push(w);
  open("키워드 관리");
}
function delWord(w: Word) {
  if (confirm("키워드를 삭제할까요? 저장된 작업에서 이 표현이 제외됩니다."))
    s.value.custom.splice(s.value.custom.indexOf(w), 1);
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
          <div class="row">
            <button class="outline" @click="addPerson">
              <UserRound />인물 추가<Plus /></button
            ><button class="outline" @click="more = !more">
              <SlidersHorizontal />세부 설정<component
                :is="more ? ChevronUp : ChevronDown"
              />
            </button>
          </div>
          <div class="fields" v-if="more">
            <button
              v-for="c in scene"
              @click="pick(c)"
              :class="{ selected: summary(c) }"
            >
              {{ cats[c].title }}<small>{{ summary(c) || "＋" }}</small>
            </button>
          </div>
          <details open v-for="(p, j) in d.people" :key="p.n">
            <summary>
              인물 {{ p.n }}
              <button
                aria-label="인물 삭제"
                @click.prevent="d.people.splice(j, 1)"
              >
                <Trash2 />
              </button>
            </summary>
            <div class="fields">
              <button
                v-for="c in person"
                @click="pick(c, p)"
                :class="{ selected: summary(c, p.fields) }"
              >
                {{ cats[c].title
                }}<small>{{ summary(c, p.fields) || "＋" }}</small>
              </button>
            </div>
          </details>
        </section>
        <section v-for="(group, i) in groups">
          <button
            class="row full"
            @click="folded[i] = !folded[i]"
            :aria-expanded="!folded[i]"
          >
            <h2>
              <component :is="[Palette, ScanLine, SunMedium][i]" />{{
                sections[i]
              }}
            </h2>
            <component class="push" :is="folded[i] ? ChevronDown : ChevronUp" />
          </button>
          <div class="tiles" v-if="!folded[i]">
            <button
              class="tile"
              v-for="c in group"
              :class="{ selected: summary(c) }"
              @click="pick(c)"
            >
              <img
                :src="'./img/g' + thumbs[c] + '.webp'"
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
            <div class="row saves">
              <button class="outline" @click="saveAs('보관함')">
                <Bookmark />저장</button
              ><button class="outline" @click="saveAs('프리셋')">
                <Layers />프리셋 저장
              </button>
            </div>
          </div>
          <div class="mini row">
            <span>{{ result.text || "아직 입력한 내용이 없습니다." }}</span
            ><button aria-label="복사" @click="copy()"><Copy /></button>
          </div>
        </section>
      </aside>
    </main>
    <dialog
      aria-labelledby="dialog-title"
      ref="dialog"
      :class="{ picker: isPicker }"
      @cancel="panel = ''"
      @click.self="close"
    >
      <div class="inside" v-if="panel">
        <div class="row modalhead">
          <h2 id="dialog-title">
            {{
              isPicker
                ? (who ? "인물 " + who.n + " · " : "") + cats[category].title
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
            <div class="cards">
              <button
                v-for="w in options"
                :key="w.id"
                class="card"
                :title="w.descEn"
                :aria-pressed="active.ids.includes(w.id)"
                @click="toggle(active, w, index)"
              >
                <img
                  v-if="w.img"
                  :src="w.img"
                  loading="lazy"
                  :alt="w.k"
                  @error="
                    ($event.target as HTMLImageElement).alt = '이미지 없음'
                  "
                />
                <div v-else class="none">이미지 미등록</div>
                <b>{{ w.k }}</b><small>{{ w.e }}</small>
                <p>{{ w.d }}</p>
                <Check v-if="active.ids.includes(w.id)" />
              </button>
            </div>
            <p v-if="!options.length">검색 결과가 없습니다.</p>
          </div>
          <div class="pad direct">
            <b>직접 입력</b>
            <div class="row">
              <input placeholder="한국어 표현" v-model="active.ko" /><input
                placeholder="영어 표현"
                v-model="active.en"
              />
            </div>
            <div class="preview">
              {{ result.missing.length ? langName + " 미완성 · " : ""
              }}{{
                category === "negative"
                  ? result.negative
                  : result.text || "프롬프트 미리보기"
              }}
            </div>
          </div>
        </template>
        <div v-else class="body">
          <template v-if="panel === '설정'"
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
            <h3>앱 설치</h3>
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
            ><button class="primary full" :disabled="!title.trim()">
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
            <template v-if="panel === '키워드 관리'">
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
              <div v-for="i in list">
                <div class="row entry">
                  <button @click="load(i)">
                    {{ i.name
                    }}<small>{{
                      i.saved?.[s.lang].text ||
                      compose(i.draft, index, s.lang).text
                    }}</small></button
                  ><button aria-label="이름 변경" @click="rename(i)">
                    <Pencil /></button
                  ><button aria-label="삭제" @click="remove(i)">
                    <Trash2 />
                  </button>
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
