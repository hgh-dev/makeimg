import { ref } from "vue";

export const updateReady = ref(false);
export const updateMessage = ref("");
export const supported = import.meta.env.PROD && "serviceWorker" in navigator;
let registration: ServiceWorkerRegistration | undefined;
let checking = false;

export async function checkUpdate(manual = false) {
  if (!supported || checking || updateReady.value) return;
  if (!navigator.onLine) {
    if (manual)
      updateMessage.value = "오프라인입니다. 연결되면 다시 확인합니다.";
    return;
  }
  checking = true;
  updateMessage.value = "새 버전 확인 중…";
  try {
    if (!registration) {
      registration = await navigator.serviceWorker.register("./sw.js", {
        scope: "./",
        updateViaCache: "none",
      });
    } else {
      await registration.update();
    }
    const worker = registration.installing ?? registration.waiting;
    if (worker) {
      updateMessage.value = "앱 파일을 준비하고 있습니다.";
      worker.addEventListener("statechange", () => {
        if (worker.state === "redundant")
          updateMessage.value =
            "업데이트를 완료하지 못했습니다. 다시 확인해 주세요.";
        if (worker.state === "activated")
          updateMessage.value = "최신 버전입니다.";
      });
    } else updateMessage.value = "최신 버전입니다.";
  } catch {
    updateMessage.value =
      "업데이트를 확인하지 못했습니다. 연결 상태를 확인해 주세요.";
  } finally {
    checking = false;
  }
}

if (supported) {
  // Initial installation also claims the page. Only replace an existing controller.
  let controller = navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    const next = navigator.serviceWorker.controller;
    if (controller && next && next !== controller) updateReady.value = true;
    controller = next;
  });
  const checkVisible = () => {
    if (!document.hidden) void checkUpdate();
  };
  window.addEventListener("online", checkVisible);
  document.addEventListener("visibilitychange", checkVisible);
  window.setInterval(checkVisible, 60000);
  void checkUpdate();
}
