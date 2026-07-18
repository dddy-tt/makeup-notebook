const fallbackTutorials = [
  { id: "bili-bv1s44y157km", title: "新手化妆步骤｜通勤日常妆", creator: "熊妮可-", platform: "bilibili", sourceUrl: "https://www.bilibili.com/video/BV1s44y157Km/", tags: ["新手", "通勤", "日常"], scenario: ["通勤"], focus: ["全流程"] },
  { id: "bili-bv1hu4y1f7v3", title: "化妆入门：保姆级画眉修眉教程", creator: "dao刀刀_", platform: "bilibili", sourceUrl: "https://www.bilibili.com/video/BV1HU4y1F7V3/", tags: ["新手", "眉毛", "保姆级"], scenario: ["日常"], focus: ["眉毛"] },
  { id: "bili-bv1ux4y1v7kr", title: "肿眼泡/单眼皮/内双：双眼皮贴教程", creator: "小桑菜奈", platform: "bilibili", sourceUrl: "https://www.bilibili.com/video/BV1uX4y1V7KR/", tags: ["单眼皮", "内双", "眼妆"], scenario: ["日常"], focus: ["眼妆"] },
  { id: "bili-bv15i4y1w7c6", title: "0基础新手跟练：修容篇", creator: "鲜鲜超鲜", platform: "bilibili", sourceUrl: "https://www.bilibili.com/video/BV15i4y1W7c6/", tags: ["新手", "修容", "跟练"], scenario: ["日常"], focus: ["修容"] }
];

const state = { occasion: "通勤", focus: "全流程", vibe: "自然", experience: "零基础", time: "10分钟", platform: "all", eyeTrait: "none", glassesTrait: "none", baseTrait: "none", contourTrait: "none", tools: readToolInventory(), tutorials: fallbackTutorials, hasPhoto: false, photoDataUrl: "", aiStrategy: null, aiError: "", cameraStream: null, facingMode: "user" };
const photoInput = document.querySelector("#photo-input");
const preview = document.querySelector("#photo-preview");
const dropzone = document.querySelector("#dropzone");
const uploadCopy = document.querySelector("#upload-copy");
const uploadHint = document.querySelector("#upload-hint");
const consent = document.querySelector("#consent");
const generateButton = document.querySelector("#generate-button");
const resultSection = document.querySelector("#result");
const tutorialGrid = document.querySelector("#tutorial-grid");
const searchGrid = document.querySelector("#search-grid");
const aiStatus = document.querySelector("#ai-status");
const choosePhotoButton = document.querySelector("#choose-photo-button");
const openCameraButton = document.querySelector("#open-camera-button");
const cameraDialog = document.querySelector("#camera-dialog");
const cameraPreview = document.querySelector("#camera-preview");
const cameraMessage = document.querySelector("#camera-message");
const cameraStatus = document.querySelector("#camera-status");
const captureCameraButton = document.querySelector("#capture-camera-button");
const switchCameraButton = document.querySelector("#switch-camera-button");
const closeCameraButton = document.querySelector("#close-camera-button");
const practiceStepList = document.querySelector("#practice-step-list");
const practiceProgressLabel = document.querySelector("#practice-progress-label");
const practiceProgressNote = document.querySelector("#practice-progress-note");
const practiceProgressBar = document.querySelector("#practice-progress-bar");
const pathRestartButton = document.querySelector("#path-restart-button");
const pathSaveButton = document.querySelector("#path-save-button");
const toolChoiceGrid = document.querySelector("#tool-choice-grid");
const toolPickerNote = document.querySelector("#tool-picker-note");
const toolBenchSummary = document.querySelector("#tool-bench-summary");
const toolBenchNote = document.querySelector("#tool-bench-note");
const toolBenchList = document.querySelector("#tool-bench-list");
let practicePath = [];
let practiceProgressKey = "";

fetch("./content-library.seed.json")
  .then((response) => response.ok ? response.json() : Promise.reject(new Error("内容库暂时不可读取")))
  .then((data) => { state.tutorials = data.records; document.querySelector("#library-count").textContent = data.records.length; })
  .catch(() => { document.querySelector("#library-count").textContent = fallbackTutorials.length; });

document.querySelectorAll(".choice-row").forEach((group) => {
  group.addEventListener("click", (event) => {
    const button = event.target.closest(".choice");
    if (!button || button.disabled) return;
    group.querySelectorAll(".choice").forEach((choice) => choice.classList.remove("active"));
    button.classList.add("active");
    state[group.dataset.group] = button.dataset.value;
  });
});

hydrateToolInventory();
toolChoiceGrid.addEventListener("change", (event) => {
  const input = event.target.closest("input[type=checkbox]");
  if (!input) return;
  if (input.checked) state.tools.add(input.value);
  else state.tools.delete(input.value);
  writeToolInventory(state.tools);
  updateToolPickerNote();
});

consent.addEventListener("change", updateGenerateAvailability);
photoInput.addEventListener("change", () => showPhoto(photoInput.files[0]));
choosePhotoButton.addEventListener("click", () => photoInput.click());
openCameraButton.addEventListener("click", openCamera);
closeCameraButton.addEventListener("click", () => cameraDialog.close());
captureCameraButton.addEventListener("click", capturePhoto);
switchCameraButton.addEventListener("click", switchCamera);
cameraDialog.addEventListener("close", stopCamera);
practiceStepList.addEventListener("change", (event) => {
  const checkbox = event.target.closest(".practice-step-check");
  if (!checkbox) return;
  const completed = new Set(readPracticeProgress(practiceProgressKey));
  if (checkbox.checked) completed.add(checkbox.value);
  else completed.delete(checkbox.value);
  writePracticeProgress(practiceProgressKey, [...completed]);
  renderPracticePath();
});
pathRestartButton.addEventListener("click", () => {
  writePracticeProgress(practiceProgressKey, []);
  renderPracticePath();
  pathRestartButton.focus();
});
pathSaveButton.addEventListener("click", () => {
  writePracticeProgress(practiceProgressKey, readPracticeProgress(practiceProgressKey));
  practiceProgressNote.textContent = "已暂存到此浏览器标签页；关闭标签页后会清除";
  pathSaveButton.classList.add("is-saved");
  pathSaveButton.innerHTML = "已暂存 <span aria-hidden=\"true\">✓</span>";
  window.setTimeout(() => {
    pathSaveButton.classList.remove("is-saved");
    pathSaveButton.innerHTML = "暂存本次进度 <span aria-hidden=\"true\">↓</span>";
  }, 1800);
});
searchGrid.addEventListener("click", (event) => {
  const button = event.target.closest(".copy-search-query");
  if (!button) return;
  event.preventDefault();
  copySearchQuery(button.dataset.query || "").then(() => {
    const previous = button.textContent;
    button.textContent = "已复制 ✓";
    window.setTimeout(() => { button.textContent = previous; }, 1600);
  }).catch(() => {
    button.textContent = "请长按复制";
  });
});
["dragenter", "dragover"].forEach((type) => dropzone.addEventListener(type, (event) => { event.preventDefault(); dropzone.classList.add("dragging"); }));
["dragleave", "drop"].forEach((type) => dropzone.addEventListener(type, (event) => { event.preventDefault(); dropzone.classList.remove("dragging"); }));
dropzone.addEventListener("drop", (event) => showPhoto(event.dataTransfer.files[0]));

async function showPhoto(file) {
  if (!file || !file.type.startsWith("image/")) { uploadHint.textContent = "请选择 JPG、PNG 或 WebP 图片"; return; }
  if (file.size > 10 * 1024 * 1024) { uploadHint.textContent = "图片请控制在 10MB 以内"; return; }
  try {
    state.photoDataUrl = await toAiDataUrl(file);
  } catch {
    uploadHint.textContent = "照片压缩失败，请换一张清晰的 JPG、PNG 或 WebP 图片";
    return;
  }
  preview.src = URL.createObjectURL(file);
  preview.hidden = false;
  document.querySelector("#dropzone-art").hidden = true;
  uploadCopy.textContent = "照片已在当前浏览器预览";
  uploadHint.textContent = "生成时临时发送，不保存原图";
  dropzone.classList.add("has-image");
  state.hasPhoto = true;
  updateGenerateAvailability();
}

async function openCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    setCameraStatus("当前浏览器无法直接调用相机，请从相册/文件选择。", true);
    return;
  }
  if (!cameraDialog.open) cameraDialog.showModal();
  cameraMessage.textContent = "正在请求相机权限…";
  captureCameraButton.disabled = true;
  switchCameraButton.disabled = true;
  await startCamera();
}

async function startCamera() {
  stopCamera();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: state.facingMode }, width: { ideal: 1280 }, height: { ideal: 960 } } });
    state.cameraStream = stream;
    cameraPreview.srcObject = stream;
    await cameraPreview.play();
    cameraMessage.textContent = state.facingMode === "user" ? "请面对自然光，保持正脸。" : "已切到后置相机。";
    setCameraStatus("相机已开启，拍照或关闭后会立即停止。", false);
    captureCameraButton.disabled = false;
    switchCameraButton.disabled = false;
  } catch (error) {
    const message = error.name === "NotAllowedError" ? "你没有允许相机权限，仍可从相册/文件选择。" : error.name === "NotFoundError" || error.name === "OverconstrainedError" ? "没有检测到可用相机，仍可从相册/文件选择。" : "相机暂时无法开启，请改用相册/文件选择。";
    cameraMessage.textContent = message;
    setCameraStatus(message, true);
  }
}

function switchCamera() {
  state.facingMode = state.facingMode === "user" ? "environment" : "user";
  cameraMessage.textContent = "正在切换相机…";
  captureCameraButton.disabled = true;
  switchCameraButton.disabled = true;
  startCamera();
}

function capturePhoto() {
  if (!state.cameraStream || !cameraPreview.videoWidth) return;
  const canvas = document.createElement("canvas");
  canvas.width = cameraPreview.videoWidth;
  canvas.height = cameraPreview.videoHeight;
  const context = canvas.getContext("2d");
  context.drawImage(cameraPreview, 0, 0, canvas.width, canvas.height);
  canvas.toBlob((blob) => {
    if (!blob) { setCameraStatus("拍照失败，请再试一次或从相册选择。", true); return; }
    showPhoto(blob);
    setCameraStatus("已拍下照片，仅在当前浏览器预览。", false);
    cameraDialog.close();
  }, "image/jpeg", 0.92);
}

function stopCamera() {
  if (state.cameraStream) state.cameraStream.getTracks().forEach((track) => track.stop());
  state.cameraStream = null;
  cameraPreview.srcObject = null;
}

function setCameraStatus(message, isError) {
  cameraStatus.textContent = message;
  cameraStatus.classList.toggle("error", isError);
}

function updateGenerateAvailability() {
  generateButton.disabled = !(consent.checked && state.hasPhoto);
}

generateButton.addEventListener("click", async () => {
  generateButton.disabled = true;
  generateButton.innerHTML = "AI 正在整理练习单… <span>◌</span>";
  state.aiStrategy = null;
  state.aiError = "";
  try {
    state.aiStrategy = await requestAiStrategy();
  } catch (error) {
    state.aiError = error.message || "AI 服务暂时不可用";
  }
  renderResult();
  resultSection.hidden = false;
  resultSection.scrollIntoView({ behavior: "smooth", block: "start" });
  generateButton.disabled = false;
  generateButton.innerHTML = "重新生成练习单 <span>↗</span>";
});

function renderResult() {
  const profile = getProfile();
  document.querySelector("#result-title").innerHTML = `你的妆容练习单 <em>${profile.label}</em>`;
  document.querySelector("#recommendation-name").textContent = profile.name;
  document.querySelector("#recommendation-copy").textContent = profile.copy;
  document.querySelector("#measure-list").innerHTML = profile.notes.map((note) => `<span>${escapeHtml(note)}</span>`).join("");
  aiStatus.textContent = state.aiStrategy ? `AI 已基于本次照片与偏好生成建议。${state.aiStrategy.confidence_note}` : `当前展示的是本地规则建议：${state.aiError || "请先在本机配置 AI 服务。"}`;
  aiStatus.className = `ai-status ${state.aiStrategy ? "live" : "fallback"}`;
  renderToolBench();
  practicePath = buildPracticePath();
  practiceProgressKey = getPracticeProgressKey();
  renderPracticePath();
  const chosen = pickTutorials();
  tutorialGrid.innerHTML = chosen.map((tutorial, index) => `
    <a class="tutorial-card" href="${tutorial.sourceUrl}" target="_blank" rel="noreferrer">
      <div class="tutorial-topline"><span class="tutorial-index">PRACTICE / 0${index + 1}</span><span class="platform-mark">${escapeHtml(platformLabel(tutorial.platform))}</span></div>
      <h3>${tutorial.title}</h3><span class="creator">${tutorial.creator}</span>
      <div class="tag-list">${tutorial.tags.slice(0, 4).map((tag) => `<span>${tag}</span>`).join("")}</div>
      <span class="source-link">在原平台观看 ↗</span>
    </a>`).join("");
  renderDynamicSearches();
}

function buildPracticePath() {
  const finishingStep = { id: "check", title: "退半步检查，再决定是否加深", detail: "在自然光下看整体：边缘干净、颜色均匀就先停；不满意只改一个位置。" };
  const focusedPaths = {
    "眼妆": [
      { id: "eye-base", title: "先铺一层浅色打底", detail: "用干净的刷子或手指，把最浅的哑光色薄薄铺满眼皮，颜色宁浅勿重。" },
      { id: "eye-shape", title: "只在眼尾加一点层次", detail: "取少量较深颜色，从眼尾向眼中晕开；每次沾粉后先在手背卸掉一半。" },
      { id: "eye-edge", title: "沿睫毛根补空隙", detail: "不必画完整眼线，只把睫毛根部的空白轻轻填上，让眼神更清楚。" }
    ],
    "眉毛": [
      { id: "brow-map", title: "先找到眉头、眉峰、眉尾", detail: "用眉笔轻点三个位置；眉头对着鼻翼，眉尾朝向眼尾延长线即可。" },
      { id: "brow-fill", title: "从眉毛空隙开始补色", detail: "顺着毛发生长方向画短线，不要先画边框；眉头的颜色保持最淡。" },
      { id: "brow-soften", title: "用眉刷把边缘刷松", detail: "从眉头往眉尾轻刷，刷掉结块和生硬线条，两边不必完全对称。" }
    ],
    "底妆": [
      { id: "base-prep", title: "薄涂保湿，等半分钟", detail: "先让面霜或防晒贴合；皮肤还黏时急着上底妆，容易搓泥或不均匀。" },
      { id: "base-center", title: "从面中少量铺开", detail: "粉底或气垫先放在脸颊、鼻翼周围，从内向外轻拍，脸周留得更薄。" },
      { id: "base-blend", title: "按压鼻翼与下颌边缘", detail: "用海绵余粉带过发际线、鼻翼和下颌，确保脸和脖子的过渡自然。" }
    ],
    "遮瑕": [
      { id: "conceal-place", title: "只点在需要修饰的位置", detail: "黑眼圈、痘印或鼻翼泛红各点一点；不要把遮瑕当粉底铺满全脸。" },
      { id: "conceal-press", title: "用指腹或小刷轻轻按开", detail: "从边缘往中心拍匀，保留最需要遮盖位置的少量产品。" },
      { id: "conceal-set", title: "容易卡纹的位置轻压定住", detail: "用少量散粉按在眼下或鼻翼；没有散粉也可以跳过，先观察妆面。" }
    ],
    "修容": [
      { id: "contour-find", title: "先找阴影该落的位置", detail: "吸气找到颧骨下方凹处，颜色从耳侧向脸中走，不要超过瞳孔内侧。" },
      { id: "contour-light", title: "少量上色，向上晕开", detail: "刷子只沾一点，从外往内轻扫；宁可多次叠加，也不要一次下重手。" },
      { id: "contour-check", title: "在镜前转头检查边界", detail: "能看出轮廓、看不出色块就是刚好；边界明显时用干净刷子继续晕。" }
    ],
    "睫毛": [
      { id: "lash-curl", title: "分两段夹翘睫毛", detail: "先夹根部，再移到中段轻夹；每次停两三秒，比用力一次夹完更自然。" },
      { id: "lash-coat", title: "从根部轻刷一层睫毛膏", detail: "刷头贴近根部左右微晃再向上拉，先一层，等几秒再决定要不要加。" },
      { id: "lash-clean", title: "趁没干清掉蹭到的膏体", detail: "用干净棉签轻轻带走眼皮上的印子，完全干后再擦反而容易弄花。" }
    ],
    "腮红唇妆": [
      { id: "cheek-place", title: "腮红先点在面中偏高处", detail: "对镜微笑，取很少量从颧骨中央向太阳穴拍开，别超过鼻尖高度太多。" },
      { id: "lip-first", title: "唇色先薄涂一层", detail: "从嘴唇中央向外晕开，用指腹轻拍边缘，比完整描边更适合第一次练习。" },
      { id: "color-balance", title: "检查两处颜色是否协调", detail: "腮红和唇色不用一模一样，但都偏暖或都偏冷会更干净。" }
    ]
  };
  const fullPath = [
    { id: "prep", title: "准备皮肤和工具", detail: "洗净双手，完成保湿或防晒；把今天只会用到的底妆、眉笔和一支刷子摆在手边。" },
    { id: "base", title: "先完成轻薄底妆", detail: "从面中少量铺开，再按压鼻翼和下颌边缘；目标是均匀，不是完全遮住皮肤。" },
    { id: "brows", title: "补出自然眉形", detail: "先定眉头、眉峰、眉尾，再补空隙；眉头轻、眉尾清楚就够了。" },
    { id: "eyes", title: "选一个眼部重点", detail: "只做浅色眼影或睫毛二选一，第一次不需要同时挑战眼线和复杂配色。" },
    { id: "color", title: "最后加一点气色", detail: "腮红和唇色先薄涂；觉得不够再加，颜色有呼吸感比浓更耐看。" }
  ];
  const path = state.focus === "全流程" ? fullPath : focusedPaths[state.focus] || fullPath;
  const maxSteps = state.time === "5分钟" ? 3 : state.time === "10分钟" ? 4 : 5;
  return [...path.slice(0, maxSteps - 1), finishingStep];
}

function getPracticeProgressKey() {
  return `makeup-practice-path:v1:${[state.occasion, state.focus, state.vibe, state.time].join("|")}`;
}

function readToolInventory() {
  try {
    const saved = JSON.parse(localStorage.getItem("makeup-tool-inventory:v1") || "[]");
    return new Set(Array.isArray(saved) ? saved.filter((item) => typeof item === "string") : []);
  } catch {
    return new Set();
  }
}

function writeToolInventory(tools) {
  try { localStorage.setItem("makeup-tool-inventory:v1", JSON.stringify([...tools])); } catch { /* Storage can be blocked in private browsing. */ }
}

function hydrateToolInventory() {
  toolChoiceGrid.querySelectorAll("input").forEach((input) => { input.checked = state.tools.has(input.value); });
  updateToolPickerNote();
}

function updateToolPickerNote() {
  toolPickerNote.textContent = state.tools.size ? `已记住 ${state.tools.size} 件手边工具；它们只保存在这个浏览器里。` : "不确定也没关系，生成后会给你可跳过的替代方案。";
}

function renderToolBench() {
  const catalog = {
    prep: { label: "防晒/妆前", alternate: "没有也没关系，先在护肤贴合后练后续步骤。" },
    base: { label: "粉底/气垫", alternate: "今天可以跳过底妆，先练眉眼或气色。" },
    concealer: { label: "遮瑕", alternate: "不必用粉底硬盖，先保留皮肤原本的样子。" },
    powder: { label: "散粉", alternate: "没有就别强行定妆，先少量上底妆。" },
    brow: { label: "眉笔/眉粉", alternate: "没有可先用棉签梳理眉毛走向，不要求画眉。" },
    eyes: { label: "眼影/眼线", alternate: "没有就只练睫毛或跳过眼妆。" },
    lashes: { label: "睫毛夹/睫毛膏", alternate: "没有就跳过，先把眼周边缘整理干净。" },
    color: { label: "腮红/口红", alternate: "没有就保留自然气色，不需要替代购买。" },
    sponge: { label: "海绵/刷具", alternate: "可用干净指腹少量轻拍。" }
  };
  const needs = {
    "全流程": ["prep", "base", "brow", "color", "sponge"], "底妆": ["prep", "base", "sponge", "concealer", "powder"],
    "眉毛": ["brow"], "眼妆": ["eyes"], "睫毛": ["lashes"], "修容": ["sponge"], "遮瑕": ["concealer", "sponge", "powder"], "腮红唇妆": ["color"]
  };
  const required = needs[state.focus] || needs["全流程"];
  const available = required.filter((key) => state.tools.has(key));
  toolBenchSummary.textContent = available.length ? `今天先用 ${available.length} 件` : "可以从零开始";
  toolBenchNote.textContent = available.length ? "只用你已有的工具即可；未勾选的步骤会给出不购买的替代办法。" : "你还没勾选工具。先从眉毛、睫毛或自然气色这样低门槛的步骤开始也可以。";
  toolBenchList.innerHTML = required.map((key) => {
    const item = catalog[key]; const hasTool = state.tools.has(key);
    return `<article class="tool-bench-item ${hasTool ? "has-tool" : "needs-alternative"}"><span>${hasTool ? "已有" : "可跳过"}</span><strong>${escapeHtml(item.label)}</strong><small>${escapeHtml(hasTool ? "这次可以直接用上。" : item.alternate)}</small></article>`;
  }).join("");
}

function readPracticeProgress(key) {
  if (!key) return [];
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || "[]");
    return Array.isArray(saved) ? saved.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function writePracticeProgress(key, completed) {
  if (!key) return;
  try { sessionStorage.setItem(key, JSON.stringify(completed)); } catch { /* Private browsing can block temporary storage. */ }
}

function renderPracticePath() {
  const completed = new Set(readPracticeProgress(practiceProgressKey));
  const steps = practicePath;
  const doneCount = steps.filter((step) => completed.has(step.id)).length;
  const percentage = steps.length ? Math.round((doneCount / steps.length) * 100) : 0;
  practiceProgressLabel.textContent = `${doneCount} / ${steps.length} 步完成`;
  practiceProgressNote.textContent = doneCount === steps.length && steps.length ? "这一轮完成了，记得在自然光下看看自己" : "完成状态会临时保存在这个浏览器标签页";
  practiceProgressBar.style.width = `${percentage}%`;
  pathRestartButton.disabled = doneCount === 0;
  practiceStepList.innerHTML = steps.map((step, index) => {
    const checked = completed.has(step.id);
    return `<li class="practice-step${checked ? " is-complete" : ""}">
      <label class="practice-step-label">
        <input class="practice-step-check" type="checkbox" value="${escapeHtml(step.id)}"${checked ? " checked" : ""} />
        <span class="practice-step-number" aria-hidden="true">0${index + 1}</span>
        <span class="practice-step-copy"><strong>${escapeHtml(step.title)}</strong><small>${escapeHtml(step.detail)}</small></span>
        <span class="practice-step-tick" aria-hidden="true">✓</span>
      </label>
    </li>`;
  }).join("");
}

function renderDynamicSearches() {
  const queries = buildTargetedSearchQueries();
  searchGrid.innerHTML = queries.map(({ platform, query }, index) => {
    const label = platformLabel(platform);
    const xhsHint = platform === "xiaohongshu" ? "网页若未带入关键词，复制后到小红书 App 粘贴搜索。" : "会在原平台打开搜索结果。";
    return `<article class="search-card">
      <span class="tutorial-index">DISCOVER / 0${index + 1}</span>
      <span class="platform-mark">${escapeHtml(label)}</span>
      <strong class="search-query-value">${escapeHtml(query)}</strong>
      <small>${escapeHtml(xhsHint)}</small>
      <div class="search-actions">
        <a href="${platformSearchUrl(platform, query)}" target="_blank" rel="noreferrer">去 ${escapeHtml(label)} 搜索 ↗</a>
        <button class="copy-search-query" type="button" data-query="${escapeHtml(query)}">复制关键词</button>
      </div>
    </article>`;
  }).join("");
}

function buildTargetedSearchQueries() {
  const focusTerm = state.focus === "全流程" ? "全妆" : state.focus;
  const levelTerm = ({ "零基础": "新手", "会一点": "入门", "想进阶": "进阶" })[state.experience] || "入门";
  const traitTerms = [state.eyeTrait, state.glassesTrait, state.baseTrait, state.contourTrait].filter((value) => value && value !== "none");
  const core = [levelTerm, ...traitTerms, state.occasion, state.vibe, focusTerm, `${state.time}练妆`]
    .filter(Boolean)
    .join(" ");
  return [
    { platform: "bilibili", query: `${core} 跟练教程` },
    { platform: "douyin", query: `${core} 化妆教程` },
    { platform: "xiaohongshu", query: `${core} 妆教` }
  ];
}

function platformSearchUrl(platform, query) {
  const encoded = encodeURIComponent(query);
  if (platform === "bilibili") return `https://search.bilibili.com/all?keyword=${encoded}`;
  if (platform === "douyin") return `https://www.douyin.com/search/${encoded}`;
  return `https://www.xiaohongshu.com/search_result?keyword=${encoded}`;
}

async function copySearchQuery(query) {
  if (!query) throw new Error("missing_query");
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    await navigator.clipboard.writeText(query);
    return;
  }
  const input = document.createElement("textarea");
  input.value = query;
  input.setAttribute("readonly", "");
  input.style.position = "fixed";
  input.style.opacity = "0";
  document.body.append(input);
  input.select();
  const copied = document.execCommand("copy");
  input.remove();
  if (!copied) throw new Error("copy_failed");
}

function pickTutorials() {
  const sourcePool = state.platform === "all" ? state.tutorials : state.tutorials.filter((item) => item.platform === state.platform);
  const pool = sourcePool.length ? sourcePool : state.tutorials;
  if (state.aiStrategy?.tutorial_ids?.length) {
    const byId = new Map(pool.map((item) => [item.id, item]));
    const ranked = state.aiStrategy.tutorial_ids.map((id) => byId.get(id)).filter(Boolean);
    if (ranked.length) return ranked;
  }
  const selected = [...pool].sort((left, right) => tutorialScore(right) - tutorialScore(left));
  return selected.slice(0, 3);
}

function tutorialScore(tutorial) {
  const focus = tutorial.focus || [];
  const scenario = tutorial.scenario || [];
  const aliases = { "睫毛": ["眼妆"], "腮红唇妆": ["全流程"], "底妆": ["遮瑕"], "拍照": ["约会"], "面试": ["通勤"], "旅行": ["日常"] };
  const focusMatch = focus.includes(state.focus) || (aliases[state.focus] || []).some((value) => focus.includes(value));
  const scenarioMatch = scenario.includes(state.occasion) || (aliases[state.occasion] || []).some((value) => scenario.includes(value));
  const levelMatch = state.experience === "零基础" ? tutorial.difficulty === "beginner" : state.experience === "想进阶" ? tutorial.difficulty === "intermediate" : true;
  const minutes = Number(tutorial.durationMinutes || 0);
  const timeMatch = state.time === "20分钟以上" || !minutes || (state.time === "5分钟" ? minutes <= 6 : minutes <= 12);
  return (focusMatch ? 8 : 0) + (scenarioMatch ? 5 : 0) + (levelMatch ? 2 : 0) + (timeMatch ? 1 : 0);
}

function platformLabel(platform) {
  return ({ bilibili: "哔哩哔哩", douyin: "抖音", xiaohongshu: "小红书" })[platform] || "原平台";
}

function getProfile() {
  if (state.aiStrategy) {
    return {
      label: state.aiStrategy.label,
      name: state.aiStrategy.headline,
      copy: state.aiStrategy.summary,
      notes: state.aiStrategy.notes.length ? state.aiStrategy.notes : ["请在自然光下确认效果", "先从最容易练的一步开始", "根据镜子里的妆面调整"]
    };
  }
  const profiles = {
    "眼妆": { label: "先把眼神练干净", name: "轻量眼妆练习", copy: "先用低饱和的颜色建立眼部轮廓，再决定要不要加重眼线。重点是层次清楚，而不是画得更浓。", notes: ["建议：先练眼影范围", "重点：眼部边界", "时长：8–12 分钟"] },
    "修容": { label: "让层次慢慢出现", name: "自然修容练习", copy: "用少量、薄层的阴影做出轮廓感。每一步都在自然光里退半步观察，比一次下重手更有效。", notes: ["建议：少量叠加", "重点：过渡干净", "时长：10–15 分钟"] },
    "遮瑕": { label: "把底妆放在前面", name: "轻薄底妆练习", copy: "先从需要修饰的位置开始，少量多次叠加。底妆变干净后，眉眼和唇色就不必过度用力。", notes: ["建议：少量多次", "重点：局部遮瑕", "时长：8–12 分钟"] },
    "底妆": { label: "底子薄而均匀", name: "轻薄底妆练习", copy: "先从面中和需要修饰的位置少量铺开，再用海绵轻拍边缘。不要急着追求全遮盖，先把肤感和过渡练干净。", notes: ["建议：少量多次", "重点：面中向外铺开", "时长：8–12 分钟"] },
    "眉毛": { label: "眉形先有秩序", name: "自然眉形练习", copy: "先确定眉头、眉峰和眉尾的位置，用眉笔补空缺，再用眉刷把边缘晕开。两侧不必一模一样，干净自然更重要。", notes: ["建议：先定三点", "重点：眉头轻、眉尾清", "时长：5–8 分钟"] },
    "睫毛": { label: "让眼神更有精神", name: "轻量睫毛眼线练习", copy: "先夹翘睫毛，再从睫毛根部开始薄薄刷开。眼线只填补根部空隙，留出自然的呼吸感。", notes: ["建议：睫毛根部起笔", "重点：少量多层", "时长：5–8 分钟"] },
    "腮红唇妆": { label: "把气色留在脸上", name: "自然气色练习", copy: "腮红从颧骨中央向外轻拍，唇色先薄涂再叠加。把颜色控制在一个体系里，会比叠很多颜色更显干净。", notes: ["建议：薄涂再叠加", "重点：颜色同一体系", "时长：5–8 分钟"] },
    "全流程": { label: state.vibe === "温柔" ? "把气色留在脸上" : "先练一套不易出错的底子", name: state.occasion === "通勤" ? "轻透通勤妆" : "自然完整妆", copy: "先做薄、匀的底妆，再把眉眼和气色做干净。把重点留在一个部位，整体会更轻松。", notes: ["建议：自然光下练习", "重点：干净底妆", "时长：10–15 分钟"] }
  };
  return profiles[state.focus] || profiles["全流程"];
}

async function requestAiStrategy() {
  if (!state.photoDataUrl) throw new Error("照片尚未准备完成，请重新选择后再试。");
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      photoDataUrl: state.photoDataUrl,
      preferences: { occasion: state.occasion, focus: state.focus, vibe: state.vibe, experience: state.experience, available_time: state.time, platform: state.platform, available_tools: [...state.tools] },
      tutorials: state.tutorials.map(({ id, title, tags, scenario, focus, platform, difficulty, durationMinutes }) => ({ id, title, tags, scenario, focus, platform, difficulty, durationMinutes }))
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.strategy) {
    if (data.error === "ai_not_configured") {
      throw new Error("AI 服务尚未配置。");
    }
    if (data.error === "vision_provider_error") {
      const suffix = data.providerCode ? `（${data.providerCode}）` : "";
      throw new Error(`百炼模型返回 HTTP ${data.status || "错误"}${suffix}。`);
    }
    if (data.error === "vision_timeout") {
      throw new Error("百炼响应超过 45 秒，请稍后重试。");
    }
    throw new Error("AI 分析暂时失败，请检查本机服务和模型配置。");
  }
  return data.strategy;
}

async function toAiDataUrl(file) {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const source = new Image();
      source.onload = () => resolve(source);
      source.onerror = reject;
      source.src = objectUrl;
    });
    const longestSide = Math.max(image.naturalWidth, image.naturalHeight);
    const scale = Math.min(1, 1280 / longestSide);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext("2d", { alpha: false }).drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
}
