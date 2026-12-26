import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "../../config/firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const state = {
  grade: "8",
  classFilter: "",
  search: "",
  students: [],
  selectedIds: new Set()
};

const el = {
  loginCard: document.getElementById("loginCard"),
  loginForm: document.getElementById("loginForm"),
  emailInput: document.getElementById("emailInput"),
  passwordInput: document.getElementById("passwordInput"),
  authStatus: document.getElementById("authStatus"),
  adminPanel: document.getElementById("adminPanel"),
  adminUser: document.getElementById("adminUser"),
  logoutBtn: document.getElementById("logoutBtn"),
  gradeSelect: document.getElementById("gradeSelect"),
  classFilter: document.getElementById("classFilter"),
  searchInput: document.getElementById("searchInput"),
  csvInput: document.getElementById("csvInput"),
  exportJsonBtn: document.getElementById("exportJsonBtn"),
  addStudentForm: document.getElementById("addStudentForm"),
  newClass: document.getElementById("newClass"),
  newStt: document.getElementById("newStt"),
  newName: document.getElementById("newName"),
  newDob: document.getElementById("newDob"),
  bulkDeleteBtn: document.getElementById("bulkDeleteBtn"),
  bulkClassInput: document.getElementById("bulkClassInput"),
  bulkMoveBtn: document.getElementById("bulkMoveBtn"),
  selectedCount: document.getElementById("selectedCount"),
  selectAllChk: document.getElementById("selectAllChk"),
  studentTbody: document.getElementById("studentTbody"),
  tableStatus: document.getElementById("tableStatus")
};

const norm = (s = "") => String(s).normalize("NFC").trim();

el.loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  el.authStatus.textContent = "Đang xác thực...";
  try {
    await signInWithEmailAndPassword(auth, el.emailInput.value.trim(), el.passwordInput.value);
  } catch (err) {
    el.authStatus.textContent = "Đăng nhập thất bại: " + err.message;
  }
});

el.logoutBtn.addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    el.adminPanel.classList.add("hidden");
    el.loginCard.classList.remove("hidden");
    return;
  }
  const roleSnap = await getDoc(doc(db, "admins", user.uid));
  if (!roleSnap.exists() || !roleSnap.data()?.active) {
    el.authStatus.textContent = "Tài khoản chưa được cấp quyền Admin/GV.";
    await signOut(auth);
    return;
  }
  el.loginCard.classList.add("hidden");
  el.adminPanel.classList.remove("hidden");
  el.adminUser.textContent = `Tài khoản: ${user.email} (Vai trò: ${roleSnap.data().role || "admin"})`;
  await loadGradeStudents(state.grade);
});

async function loadGradeStudents(grade) {
  state.grade = grade;
  state.selectedIds.clear();
  state.classFilter = "";
  el.tableStatus.textContent = "Đang tải danh sách...";
  const snap = await getDoc(doc(db, "school_students", `grade_${grade}`));
  state.students = snap.exists() ? (snap.data().items || []).map(normalizeStudent) : [];
  rebuildClassFilter();
  render();
}

async function saveGradeStudents() {
  await setDoc(doc(db, "school_students", `grade_${state.grade}`), {
    grade: Number(state.grade),
    updatedAt: new Date().toISOString(),
    items: state.students
  });
  el.tableStatus.textContent = `Đã lưu Khối ${state.grade} (${state.students.length} HS).`;
}

function normalizeStudent(item, idx = 0) {
  return {
    id: item.id || `${item.className || "L"}-${item.stt || idx}-${crypto.randomUUID().slice(0, 6)}`,
    className: norm(item.className || item.class || ""),
    stt: Number(item.stt || idx + 1),
    name: norm(item.name || ""),
    dob: norm(item.dob || "")
  };
}

function rebuildClassFilter() {
  const classes = [...new Set(state.students.map((s) => s.className).filter(Boolean))].sort();
  el.classFilter.innerHTML = `<option value="">Tất cả lớp</option>` +
    classes.map((c) => `<option value="${c}">${c}</option>`).join("");
  el.classFilter.value = state.classFilter;
}

function getFilteredStudents() {
  const q = norm(el.searchInput.value).toLowerCase();
  return state.students.filter((s) => {
    const matchClass = !state.classFilter || s.className === state.classFilter;
    const matchName = !q || s.name.toLowerCase().includes(q);
    return matchClass && matchName;
  });
}

function render() {
  const rows = getFilteredStudents();
  el.studentTbody.innerHTML = rows.map((s) => `
    <tr data-id="${s.id}">
      <td><input type="checkbox" class="row-chk" ${state.selectedIds.has(s.id) ? "checked" : ""} /></td>
      <td>${s.className}</td>
      <td>${s.stt}</td>
      <td>${s.name}</td>
      <td>${s.dob}</td>
      <td>
        <button type="button" class="secondary edit-btn">Sửa</button>
        <button type="button" class="danger del-btn">Xóa</button>
      </td>
    </tr>
  `).join("");

  el.selectedCount.textContent = `Đã chọn: ${state.selectedIds.size}`;
  el.selectAllChk.checked = rows.length > 0 && rows.every((r) => state.selectedIds.has(r.id));
  el.tableStatus.textContent = `Hiển thị ${rows.length} / ${state.students.length} học sinh Khối ${state.grade}.`;
}

el.gradeSelect.addEventListener("change", (e) => loadGradeStudents(e.target.value));
el.classFilter.addEventListener("change", (e) => { state.classFilter = e.target.value; render(); });
el.searchInput.addEventListener("input", render);

el.addStudentForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  state.students.push(normalizeStudent({
    className: el.newClass.value,
    stt: el.newStt.value,
    name: el.newName.value,
    dob: el.newDob.value
  }));
  rebuildClassFilter();
  render();
  await saveGradeStudents();
  el.newName.value = "";
  el.newDob.value = "";
});

el.studentTbody.addEventListener("change", (e) => {
  if (!e.target.classList.contains("row-chk")) return;
  const id = e.target.closest("tr").dataset.id;
  e.target.checked ? state.selectedIds.add(id) : state.selectedIds.delete(id);
  el.selectedCount.textContent = `Đã chọn: ${state.selectedIds.size}`;
});

el.selectAllChk.addEventListener("change", (e) => {
  const rows = getFilteredStudents();
  rows.forEach((r) => e.target.checked ? state.selectedIds.add(r.id) : state.selectedIds.delete(r.id));
  render();
});

el.studentTbody.addEventListener("click", async (e) => {
  const tr = e.target.closest("tr");
  if (!tr) return;
  const id = tr.dataset.id;
  const idx = state.students.findIndex((s) => s.id === id);
  if (idx === -1) return;

  if (e.target.classList.contains("del-btn")) {
    state.students.splice(idx, 1);
    state.selectedIds.delete(id);
    rebuildClassFilter();
    render();
    await saveGradeStudents();
  } else if (e.target.classList.contains("edit-btn")) {
    const cur = state.students[idx];
    const name = prompt("Họ và tên:", cur.name);
    if (name === null) return;
    const className = prompt("Lớp:", cur.className) ?? cur.className;
    const dob = prompt("Ngày sinh:", cur.dob) ?? cur.dob;
    state.students[idx] = normalizeStudent({ ...cur, name, className, dob });
    rebuildClassFilter();
    render();
    await saveGradeStudents();
  }
});

el.bulkDeleteBtn.addEventListener("click", async () => {
  if (!state.selectedIds.size) return;
  state.students = state.students.filter((s) => !state.selectedIds.has(s.id));
  state.selectedIds.clear();
  rebuildClassFilter();
  render();
  await saveGradeStudents();
});

el.bulkMoveBtn.addEventListener("click", async () => {
  const targetClass = norm(el.bulkClassInput.value);
  if (!targetClass || !state.selectedIds.size) return;
  state.students = state.students.map((s) =>
    state.selectedIds.has(s.id) ? { ...s, className: targetClass } : s
  );
  state.selectedIds.clear();
  rebuildClassFilter();
  render();
  await saveGradeStudents();
});

el.csvInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const text = await file.text();

  if (file.name.endsWith(".json")) {
    const arr = JSON.parse(text);
    state.students = arr.map(normalizeStudent);
  } else {
    const lines = text.split(/\r?\n/).filter(Boolean).slice(1);
    state.students = lines.map((line, i) => {
      const [className, stt, name, dob] = line.split(",").map((x) => x?.replace(/^"|"$/g, ""));
      return normalizeStudent({ className, stt: stt || i + 1, name, dob });
    });
  }
  rebuildClassFilter();
  render();
  await saveGradeStudents();
  e.target.value = "";
});

el.exportJsonBtn.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state.students, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `students-grade-${state.grade}.json`;
  a.click();
});
