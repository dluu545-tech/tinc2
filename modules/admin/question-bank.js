import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "../../config/firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const state = {
  grade: "8",
  activeExamId: "",
  importHistory: [],
  questions: [],
  selectedIds: new Set()
};

const el = {
  panel: document.getElementById("questionBankCard"),
  gradeSelect: document.getElementById("gradeSelect"),
  examIdInput: document.getElementById("examIdInput"),
  saveMetaBtn: document.getElementById("saveBankMetaBtn"),
  fileInput: document.getElementById("questionFileInput"),
  dlExcelTplBtn: document.getElementById("dlExcelTplBtn"),
  dlWordTplBtn: document.getElementById("dlWordTplBtn"),
  aiPromptInput: document.getElementById("aiRawInput"),
  aiEndpointInput: document.getElementById("aiProxyUrl"),
  aiImportBtn: document.getElementById("aiImportBtn"),
  exportBankBtn: document.getElementById("exportBankJsonBtn"),
  exportXlsxBtn: document.getElementById("exportBankXlsxBtn"),
  historyBox: document.getElementById("importHistoryBox"),
  tbody: document.getElementById("questionTbody"),
  status: document.getElementById("bankStatus"),
  bulkAddActiveBtn: document.getElementById("bulkAddActiveBtn"),
  bulkRemoveActiveBtn: document.getElementById("bulkRemoveActiveBtn"),
  bulkDeleteQBtn: document.getElementById("bulkDeleteQBtn")
};

const norm = (s = "") => String(s).normalize("NFC").trim();

onAuthStateChanged(auth, async (user) => {
  if (!user || !el.panel) return;
  const roleSnap = await getDoc(doc(db, "admins", user.uid));
  if (!roleSnap.exists() || !roleSnap.data()?.active) return;
  el.panel.classList.remove("hidden");
  await loadBank(state.grade);
});

async function loadBank(grade) {
  state.grade = String(grade);
  state.selectedIds.clear();
  el.status.textContent = "Đang tải kho đề...";

  const snap = await getDoc(doc(db, "school_banks", `grade_${state.grade}`));
  if (snap.exists()) {
    const d = snap.data();
    state.activeExamId = d.activeExamId || `de-hk1-${state.grade}-v1`;
    state.importHistory = d.importHistory || [];
    state.questions = d.questions || [];
  } else {
    const res = await fetch(`../../data/grades/${state.grade}/bank.json`);
    const d = await res.json();
    state.activeExamId = d.activeExamId || `de-hk1-${state.grade}-v1`;
    state.importHistory = d.importHistory || [];
    state.questions = d.questions || [];
  }

  el.examIdInput.value = state.activeExamId;
  renderHistory();
  renderQuestions();
  el.status.textContent = `Khối ${state.grade}: ${state.questions.length} câu hỏi, ${state.importHistory.length} lần nạp.`;
}

async function saveBank(batchMeta = null) {
  if (batchMeta) state.importHistory.unshift(batchMeta);
  state.activeExamId = norm(el.examIdInput.value) || `de-hk1-${state.grade}-v1`;

  await setDoc(doc(db, "school_banks", `grade_${state.grade}`), {
    grade: Number(state.grade),
    activeExamId: state.activeExamId,
    updatedAt: new Date().toISOString(),
    importHistory: state.importHistory,
    questions: state.questions
  });

  renderHistory();
  el.status.textContent = `Đã lưu kho đề Khối ${state.grade} (Đề đang dùng: ${state.activeExamId}).`;
}

function normalizeQuestion(item, idx, batchId) {
  const opts = Array.isArray(item.opts)
    ? item.opts.map(norm)
    : [item.optA, item.optB, item.optC, item.optD].map((x) => norm(x || ""));
  return {
    id: norm(item.id) || `T${state.grade}-Q${Date.now().toString().slice(-4)}-${idx + 1}`,
    batchId: item.batchId || batchId || "manual",
    lesson: norm(item.lesson || "Ôn tập"),
    type: "mcq",
    q: norm(item.q || item.question || ""),
    opts,
    ans: Number.isInteger(item.ans) ? item.ans : Math.max(0, "ABCD".indexOf(String(item.ans || "A").toUpperCase())),
    exp: norm(item.exp || item.explanation || ""),
    inActiveExam: item.inActiveExam !== false
  };
}

function parseDocxTextToQuestions(rawText, batchId) {
  const blocks = rawText.split(/\n\s*(?=Câu\s*\d+[:.]|\d+[.)]\s+)/i).filter(Boolean);
  return blocks.map((blk, i) => {
    const lines = blk.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const qLine = (lines[0] || "").replace(/^(Câu\s*\d+[:.]|\d+[.)])\s*/i, "");
    const opts = ["A", "B", "C", "D"].map((ch) => {
      const found = lines.find((l) => new RegExp(`^${ch}[.)\\s]`, "i").test(l));
      return found ? found.replace(new RegExp(`^${ch}[.)]\\s*`, "i"), "") : "";
    });
    const ansLine = lines.find((l) => /^(Đáp án|Key|Ans)\s*[:：]/i.test(l)) || "A";
    const ansMatch = ansLine.match(/[A-D]/i);
    const expLine = lines.find((l) => /^(Giải thích|Lời giải|Exp)\s*[:：]/i.test(l)) || "";
    return normalizeQuestion({
      q: qLine,
      opts,
      ans: ansMatch ? "ABCD".indexOf(ansMatch[0].toUpperCase()) : 0,
      exp: expLine.replace(/^(Giải thích|Lời giải|Exp)\s*[:：]\s*/i, ""),
      inActiveExam: true
    }, i, batchId);
  }).filter((q) => q.q);
}

function renderHistory() {
  if (!el.historyBox) return;
  el.historyBox.innerHTML = state.importHistory.length
    ? state.importHistory.map((h) =>
        `<div>• <strong>${h.fileName || h.source}</strong> (${h.source}) — ${h.count} câu — ${String(h.importedAt || "").slice(0, 16)}</div>`
      ).join("")
    : "<div>Chưa có lịch sử nạp đề.</div>";
}

function renderQuestions() {
  el.tbody.innerHTML = state.questions.map((q) => `
    <tr data-id="${q.id}">
      <td><input type="checkbox" class="q-chk" ${state.selectedIds.has(q.id) ? "checked" : ""} /></td>
      <td>${q.id}</td>
      <td><input class="q-edit-q" value="${q.q.replace(/"/g, "&quot;")}" style="width:100%;min-width:240px;" /></td>
      <td>
        <select class="q-edit-ans">
          ${["A", "B", "C", "D"].map((lbl, i) => `<option value="${i}" ${q.ans === i ? "selected" : ""}>${lbl}</option>`).join("")}
        </select>
      </td>
      <td>
        <input type="checkbox" class="q-active-chk" ${q.inActiveExam ? "checked" : ""} title="Đưa vào đề đang dùng" />
      </td>
      <td>
        <button type="button" class="secondary save-q-btn">Lưu câu</button>
        <button type="button" class="danger del-q-btn">Xóa</button>
      </td>
    </tr>
  `).join("");
}

el.gradeSelect?.addEventListener("change", (e) => loadBank(e.target.value));
el.saveMetaBtn?.addEventListener("click", () => saveBank());

// Tải mẫu Excel
el.dlExcelTplBtn?.addEventListener("click", () => {
  if (!window.XLSX) {
    el.status.textContent = "Chưa tải được thư viện Excel (XLSX). Vui lòng kiểm tra mạng và tải lại trang.";
    return;
  }
  const sampleRows = [
    {
      lesson: "Bài 1",
      q: "Thiết bị nào sau đây là thiết bị vào?",
      optA: "Màn hình",
      optB: "Máy in",
      optC: "Bàn phím",
      optD: "Loa",
      ans: "C",
      exp: "Bàn phím dùng để nhập dữ liệu vào máy tính."
    },
    {
      lesson: "Bài 2",
      q: "Đơn vị nhỏ nhất để biểu diễn thông tin là gì?",
      optA: "Byte",
      optB: "Bit",
      optC: "KB",
      optD: "MB",
      ans: "B",
      exp: "Bit là đơn vị nhỏ nhất của thông tin."
    }
  ];
  const wb = window.XLSX.utils.book_new();
  const ws = window.XLSX.utils.json_to_sheet(sampleRows);
  window.XLSX.utils.book_append_sheet(wb, ws, "MauDe");
  window.XLSX.writeFile(wb, `mau-nap-de-tin-${state.grade}.xlsx`);
  el.status.textContent = "Đã tải file mẫu Excel (.xlsx).";
});

// Tải mẫu Word (text chuẩn .txt / copy vào Word lưu thành .docx)
el.dlWordTplBtn?.addEventListener("click", () => {
  const sampleText = [
    "Câu 1: Thiết bị nào sau đây là thiết bị vào?",
    "A. Màn hình",
    "B. Máy in",
    "C. Bàn phím",
    "D. Loa",
    "Đáp án: C",
    "Giải thích: Bàn phím dùng để nhập dữ liệu vào máy tính.",
    "",
    "Câu 2: Đơn vị nhỏ nhất để biểu diễn thông tin là gì?",
    "A. Byte",
    "B. Bit",
    "C. KB",
    "D. MB",
    "Đáp án: B",
    "Giải thích: Bit là đơn vị nhỏ nhất của thông tin."
  ].join("\n");
  const blob = new Blob(["\uFEFF" + sampleText], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `mau-nap-de-word-tin-${state.grade}.txt`;
  a.click();
  el.status.textContent = "Đã tải mẫu Word (.txt). Anh copy vào Word rồi lưu thành .docx để nạp.";
});

el.fileInput?.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (!navigator.onLine) {
    el.status.textContent = "Cần kết nối internet để đồng bộ kho đề.";
    return;
  }

  const batchId = `batch-${Date.now()}`;
  let imported = [];
  let source = "file";

  if (file.name.endsWith(".docx")) {
    if (!window.mammoth) {
      el.status.textContent = "Chưa tải được thư viện Word (mammoth). Vui lòng kiểm tra mạng và tải lại trang.";
      return;
    }
    source = "word";
    const buf = await file.arrayBuffer();
    const res = await window.mammoth.extractRawText({ arrayBuffer: buf });
    imported = parseDocxTextToQuestions(res.value || "", batchId);
  } else if (file.name.endsWith(".xlsx") || file.name.endsWith(".xls") || file.name.endsWith(".csv")) {
    if (!window.XLSX) {
      el.status.textContent = "Chưa tải được thư viện Excel (XLSX). Vui lòng kiểm tra mạng và tải lại trang.";
      return;
    }
    source = "excel";
    const buf = await file.arrayBuffer();
    const wb = window.XLSX.read(buf, { type: "array" });
    const rows = window.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
    imported = rows.map((r, i) => normalizeQuestion(r, i, batchId));
  } else if (file.name.endsWith(".json")) {
    source = "json";
    const raw = JSON.parse(await file.text());
    const list = Array.isArray(raw) ? raw : (raw.questions || []);
    imported = list.map((r, i) => normalizeQuestion(r, i, batchId));
  }

  state.questions = [...imported, ...state.questions];
  renderQuestions();
  await saveBank({ batchId, source, fileName: file.name, importedAt: new Date().toISOString(), count: imported.length });
  e.target.value = "";
});

el.aiImportBtn?.addEventListener("click", async () => {
  if (!navigator.onLine) {
    el.status.textContent = "Nạp đề bằng AI yêu cầu có kết nối internet.";
    return;
  }
  const url = norm(el.aiEndpointInput.value);
  const rawText = norm(el.aiPromptInput.value);
  if (!url || !rawText) {
    el.status.textContent = "Nhập URL proxy AI và nội dung đề thô.";
    return;
  }

  const batchId = `ai-${Date.now()}`;
  const resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ grade: Number(state.grade), rawText })
  });
  const payload = await resp.json();
  const imported = (payload.questions || []).map((q, i) => normalizeQuestion(q, i, batchId));
  state.questions = [...imported, ...state.questions];
  renderQuestions();
  await saveBank({ batchId, source: "ai", fileName: "AI Import", importedAt: new Date().toISOString(), count: imported.length });
});

el.tbody?.addEventListener("change", (e) => {
  const tr = e.target.closest("tr");
  if (!tr) return;
  const id = tr.dataset.id;
  if (e.target.classList.contains("q-chk")) {
    e.target.checked ? state.selectedIds.add(id) : state.selectedIds.delete(id);
  }
});

el.tbody?.addEventListener("click", async (e) => {
  const tr = e.target.closest("tr");
  if (!tr) return;
  const id = tr.dataset.id;
  const idx = state.questions.findIndex((q) => q.id === id);
  if (idx === -1) return;

  if (e.target.classList.contains("save-q-btn")) {
    state.questions[idx].q = norm(tr.querySelector(".q-edit-q").value);
    state.questions[idx].ans = Number(tr.querySelector(".q-edit-ans").value);
    state.questions[idx].inActiveExam = tr.querySelector(".q-active-chk").checked;
    await saveBank();
  } else if (e.target.classList.contains("del-q-btn")) {
    state.questions.splice(idx, 1);
    state.selectedIds.delete(id);
    renderQuestions();
    await saveBank();
  }
});

el.bulkAddActiveBtn?.addEventListener("click", async () => {
  state.questions = state.questions.map((q) => state.selectedIds.has(q.id) ? { ...q, inActiveExam: true } : q);
  renderQuestions();
  await saveBank();
});

el.bulkRemoveActiveBtn?.addEventListener("click", async () => {
  state.questions = state.questions.map((q) => state.selectedIds.has(q.id) ? { ...q, inActiveExam: false } : q);
  renderQuestions();
  await saveBank();
});

el.bulkDeleteQBtn?.addEventListener("click", async () => {
  state.questions = state.questions.filter((q) => !state.selectedIds.has(q.id));
  state.selectedIds.clear();
  renderQuestions();
  await saveBank();
});

el.exportBankJsonBtn?.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({
    grade: Number(state.grade),
    activeExamId: state.activeExamId,
    importHistory: state.importHistory,
    questions: state.questions
  }, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `bank-grade-${state.grade}.json`;
  a.click();
});

el.exportBankXlsxBtn?.addEventListener("click", () => {
  if (!window.XLSX) {
    el.status.textContent = "Chưa tải được thư viện Excel (XLSX). Vui lòng kiểm tra mạng và tải lại trang.";
    return;
  }
  const rows = state.questions.map((q) => ({
    id: q.id, lesson: q.lesson, q: q.q,
    optA: q.opts[0] || "", optB: q.opts[1] || "", optC: q.opts[2] || "", optD: q.opts[3] || "",
    ans: "ABCD"[q.ans] || "A", exp: q.exp || "", inActiveExam: q.inActiveExam
  }));
  const wb = window.XLSX.utils.book_new();
  const ws = window.XLSX.utils.json_to_sheet(rows);
  window.XLSX.utils.book_append_sheet(wb, ws, "Questions");
  window.XLSX.writeFile(wb, `bank-grade-${state.grade}.xlsx`);
  el.status.textContent = `Đã xuất file bank-grade-${state.grade}.xlsx.`;
});
