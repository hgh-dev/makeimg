<script setup lang="ts">
defineProps<{ selected: Record<string, string> }>();
defineEmits<{ pick: [part: string] }>();
const regions = [
  { id: "head", label: "머리 방향", x: 50, y: 11 },
  { id: "torso", label: "상체 자세", x: 50, y: 37 },
  { id: "rightArm", label: "오른팔", x: 24, y: 35 },
  { id: "leftArm", label: "왼팔", x: 76, y: 35 },
  { id: "rightHand", label: "오른손", x: 18, y: 53 },
  { id: "leftHand", label: "왼손", x: 82, y: 53 },
  { id: "rightLeg", label: "오른쪽 다리", x: 39, y: 76 },
  { id: "leftLeg", label: "왼쪽 다리", x: 61, y: 76 },
];
</script>

<template>
  <figure class="pose-map">
    <figcaption>인물 기준 · 화면 왼쪽이 인물의 오른쪽입니다.</figcaption>
    <div class="pose-figure">
      <svg viewBox="0 0 180 248" aria-hidden="true">
        <circle cx="90" cy="27" r="20" />
        <path d="M62 61 Q90 48 118 61 L109 129 Q90 144 71 129Z" />
        <path
          class="limbs"
          d="M63 64L46 94L33 130M117 64L134 94L147 130M78 131L70 187L68 232M102 131L110 187L112 232"
        />
        <path class="face" d="M82 25h1m14 0h1m-12 10h8" />
      </svg>
      <span class="pose-side right-side">오른쪽</span>
      <span class="pose-side left-side">왼쪽</span>
      <button
        v-for="r in regions"
        :key="r.id"
        type="button"
        class="pose-region"
        :class="{ marked: selected[r.id] }"
        :aria-label="
          '도식 · ' + r.label + (selected[r.id] ? ' · ' + selected[r.id] : '')
        "
        :title="selected[r.id] || r.label"
        :style="{ left: r.x + '%', top: r.y + '%' }"
        @click="$emit('pick', r.id)"
      >
        <span aria-hidden="true">{{ selected[r.id] ? "✓" : "+" }}</span>
      </button>
    </div>
  </figure>
</template>
