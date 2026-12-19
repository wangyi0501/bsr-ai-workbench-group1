/* =========================================================
   cloudsync.js · v3.0 上云数据层（前台 index.html / 后台 admin 共用）
   ---------------------------------------------------------
   · 认证：WorkBuddy 云 auth（手机号 + 密码 / 短信验证码）
   · 数据：wb_records 一行一条业务记录，主键 (module, id)
   · 身份：wb_members 存队内档案（姓名 / 组别 / 角色 / 审核状态）
   · 本机 localStorage 只作缓存；权威数据在云端
   依赖宿主页面的全局：S、ME、LS_KEY、seed()、toast()、ROLE_SEED、nowStr()
   ========================================================= */
"use strict";

const CLOUD_CFG = {
  endpoint: "https://rescue-team-workbench.app.workbuddy.host",
  oauthRelayBaseUrl: "https://www.workbuddy.cn/v2/as/genie-baas/oauth",
  publishableKey: "wbpk_NUb0oX5HZSE1khp0oiDKJi_HFzNeKpVRFMbklxGQPE97cPlFpCweDsw"
};

let CLOUD = null, CLOUD_USER = null, CLOUD_MEMBER = null, CLOUD_ON = false;
let _cloudSnap = null, _pushTimer = null, _pushing = false, _pushAgain = false;
let CLOUD_ERR = "";

function cloudInit() {
  if (CLOUD) return CLOUD;
  try {
    if (typeof WorkBuddyCloud === "undefined") { CLOUD_ERR = "云组件未加载（需联网打开页面）"; return null; }
    CLOUD = WorkBuddyCloud.createWorkBuddyCloud(CLOUD_CFG);
    return CLOUD;
  } catch (e) { CLOUD_ERR = "云组件初始化失败：" + (e && e.message || e); return null; }
}
function cloudMsg(e) {
  const m = e && (e.message || e.error_description || e.hint || e.code || e);
  const s = String(m || "").slice(0, 140);
  if (/network|Failed to fetch|fetch failed/i.test(s)) return "网络不可用，请检查连接后重试";
  if (/rate|too many|LimitExceeded|limit/i.test(s)) return "操作太频繁或短信额度已用完，请稍后再试";
  if (/invalid_username_or_password/i.test(s)) return "手机号或密码不正确";
  if (/invalid|expired|token/i.test(s) && /otp|verif|code/i.test(s)) return "验证码不正确或已过期，请重新获取";
  return s || "操作失败，请重试";
}

/* ---------- 模块 → 主键映射 ---------- */
const ROW_KEY = {
  projects: r => r.project_id, tasks: r => r.task_id, members: r => r.member_id,
  res: r => r.res_id, materials: r => r.material_id, logs: r => r.log_id,
  packs: r => r.pack_id, reports: r => r.report_id, batches: r => r.batch_id,
  backups: r => r.backup_id, accounts: r => r.user_id, roles: r => r.key,
  kb: r => r.kb_id + "@" + r.version,
  todos: r => r.todo_id          /* v3.1 个人待办 */
};
const BLOB_MODULES = ["mhistory", "traces"];
const STATE_KEYS = ["demoDate", "seq", "config", "mig_proj_cat", "mig_mat", "mig_log"];

function rowMap(list, keyOf) {
  const m = new Map();
  (list || []).forEach(r => { try { const k = keyOf(r); if (k != null) m.set(String(k), r); } catch (e) { } });
  return m;
}
function stripSecret(row) {
  if (!row || typeof row !== "object") return row;
  const c = Object.assign({}, row);
  delete c.pwd;                     /* 明文密码绝不上云 */
  return c;
}
function sameRow(a, b) {
  const ca = Object.assign({}, a || {}), cb = Object.assign({}, b || {});
  delete ca.__ord; delete cb.__ord;
  return JSON.stringify(ca) === JSON.stringify(cb);
}

/* ---------- 拉取 ---------- */
async function cloudFetchAll() {
  const { data, error } = await CLOUD.database.from("wb_records").select("module,id,data");
  if (error) throw new Error(error.message || "读取云端数据失败");
  return data || [];
}
function applyCloudRows(rows) {
  const g = {};
  (rows || []).forEach(r => { (g[r.module] = g[r.module] || []).push(r); });
  const out = (typeof seed === "function") ? seed() : {};
  Object.keys(ROW_KEY).forEach(m => {
    out[m] = g[m] ? g[m].slice()
      .sort((a, b) => Number((a.data && a.data.__ord) || 0) - Number((b.data && b.data.__ord) || 0))
      .map(r => r.data) : [];
  });
  BLOB_MODULES.forEach(m => { if (g[m] && g[m][0]) out[m] = g[m][0].data || []; });
  if (g.__state && g.__state[0]) Object.assign(out, g.__state[0].data || {});
  if (!Array.isArray(out.roles) || !out.roles.length) {
    out.roles = (typeof ROLE_SEED !== "undefined") ? JSON.parse(JSON.stringify(ROLE_SEED)) : [];
  }
  if (!Array.isArray(out.accounts)) out.accounts = [];
  return out;
}

/* ---------- 推送（diff → 批量 upsert / delete） ---------- */
async function cloudPushDiff(prev, next) {
  if (!CLOUD || !CLOUD_ON) return;
  const up = [], del = {};
  Object.keys(ROW_KEY).forEach(m => {
    const keyOf = ROW_KEY[m];
    const pm = rowMap(prev[m], keyOf), nm = rowMap(next[m], keyOf);
    let i = 0;
    nm.forEach((row, id) => {
      const data = Object.assign(stripSecret(row), { __ord: i++ });
      if (!pm.has(id) || !sameRow(pm.get(id), data)) up.push({ module: m, id, data, updated_by: (ME ? ME.name : null) });
    });
    pm.forEach((row, id) => { if (!nm.has(id)) (del[m] = del[m] || []).push(id); });
  });
  BLOB_MODULES.forEach(m => {
    if (JSON.stringify(prev[m] || []) !== JSON.stringify(next[m] || []))
      up.push({ module: m, id: "__all__", data: next[m] || [], updated_by: (ME ? ME.name : null) });
  });
  const st = {}, pst = {};
  STATE_KEYS.forEach(k => { st[k] = next[k]; pst[k] = prev[k]; });
  if (JSON.stringify(pst) !== JSON.stringify(st)) up.push({ module: "__state", id: "__state", data: st });
  if (up.length) {
    for (let i = 0; i < up.length; i += 150) {
      const chunk = up.slice(i, i + 150);
      const { error } = await CLOUD.database.from("wb_records").upsert(chunk, { onConflict: "module,id" });
      if (error) throw new Error(error.message || "写入云端失败");
    }
  }
  for (const m of Object.keys(del)) {
    const { error } = await CLOUD.database.from("wb_records").delete().eq("module", m).in("id", del[m]);
    if (error) throw new Error(error.message || "删除云端记录失败");
  }
}
function cloudQueue() {
  if (!CLOUD_ON || !CLOUD_USER) return;
  clearTimeout(_pushTimer);
  _pushTimer = setTimeout(cloudFlush, 400);
}
async function cloudFlush() {
  if (!CLOUD_ON || !CLOUD_USER) return;
  if (_pushing) { _pushAgain = true; return; }
  if (!_cloudSnap) { _cloudSnap = JSON.stringify(S); return; }
  let prev;
  try { prev = JSON.parse(_cloudSnap); } catch (e) { _cloudSnap = JSON.stringify(S); return; }
  const next = JSON.parse(JSON.stringify(S));
  _pushing = true;
  try {
    await cloudPushDiff(prev, next);
    _cloudSnap = JSON.stringify(S);
    cloudBadge("已同步");
  } catch (e) {
    console.warn("[cloud] push", e && e.message);
    cloudBadge("未同步", true);
    if (typeof toast === "function") toast("云端保存失败：" + cloudMsg(e));
  } finally {
    _pushing = false;
    if (_pushAgain) { _pushAgain = false; cloudFlush(); }
  }
}
function cloudBadge(txt, bad) {
  const el = document.getElementById("clouddot");
  if (!el) return;
  el.textContent = txt;
  el.className = "clouddot" + (bad ? " bad" : "");
}

/* ---------- 身份 ---------- */
async function cloudMemberGet(uid) {
  const { data, error } = await CLOUD.database.from("wb_members").select("*").eq("uid", uid).maybeSingle();
  if (error) throw new Error(error.message || "读取队内档案失败");
  return data || null;
}
async function cloudEnsureMember(user) {
  let m = await cloudMemberGet(user.id);
  if (m) {
    /* v3.1 修补：兜底建档可能缺手机号/姓名（auth 会话对象带上了就回填） */
    const patch = {};
    if (!m.phone && user.phone) patch.phone = user.phone;
    if ((!m.name || m.name === "未命名队员") && user.name) patch.name = user.name;
    if (Object.keys(patch).length) {
      const { error } = await CLOUD.database.from("wb_members").update(patch).eq("uid", user.id);
      if (!error) m = Object.assign({}, m, patch);
    }
    return m;
  }
  const phone = user.phone || "";
  const local = (S.accounts || []).find(a => a.phone && a.phone === phone);
  let first = false;
  try {
    const { count } = await CLOUD.database.from("wb_members").select("uid", { count: "exact", head: true });
    first = !count;
  } catch (e) { first = false; }
  const row = {
    uid: user.id, phone: phone || null,
    name: (local && local.name) || user.name || "未命名队员",
    role_key: first ? "super" : ((local && local.role) || "member"),
    dept: (local && local.dept) || null,
    status: first ? "已通过" : "待审核",
    join_date: null, profile: {}
  };
  const r = await CLOUD.database.from("wb_members").insert(row).select();
  if (r.error) throw new Error(r.error.message || "建立队内档案失败");
  return (r.data && r.data[0]) || row;
}
function cloudBindAccount(mem) {
  S.accounts = S.accounts || [];
  let a = S.accounts.find(x => x.user_id === mem.uid)
    || S.accounts.find(x => x.is_demo !== 1 && mem.phone && x.phone === mem.phone);
  const stMap = { "已通过": "启用", "停用": "停用", "已驳回": "已驳回" };
  const st = stMap[mem.status] || "待审核";
  if (!a) {
    a = {
      user_id: mem.uid, account: mem.phone || "", name: mem.name || "未命名", phone: mem.phone || "",
      role: mem.role_key || "member", member_id: "", dept: mem.dept || "", join_at: mem.join_date || "",
      emergency: "", status: st, note: "云账号", is_demo: 0, created_at: mem.created_at || nowStr(), last_login: ""
    };
    S.accounts.push(a);
  } else {
    a.user_id = mem.uid;
    if (mem.name) a.name = mem.name;
    if (mem.phone) a.phone = mem.phone;
    a.role = mem.role_key || a.role;
    a.status = st;
    if (mem.dept != null) a.dept = mem.dept || "";
    if (mem.join_date) a.join_at = mem.join_date;
  }
  return a;
}

/* v3.1 修复「待审核看不见」：登录装载时把全队 wb_members 合并进账号列表
   （注册只写 wb_members，此前账号列表只认 accounts 模块 → 新注册者永远不出现） */
async function cloudFetchMembers() {
  const { data, error } = await CLOUD.database.from("wb_members").select("*").order("created_at");
  if (error) throw new Error(error.message || "读取队员档案失败");
  return data || [];
}
function cloudApplyMembers(members) {
  S.accounts = S.accounts || [];
  (members || []).forEach(m => cloudBindAccount(m));
  /* 云档案里已不存在的云账号（被删）从列表摘除（演示账号 U 开头不受影响） */
  const uids = new Set((members || []).map(m => m.uid));
  S.accounts = S.accounts.filter(a => a.is_demo === 1 || /^U\d+$/.test(a.user_id) || uids.has(a.user_id));
  return S.accounts;
}
/* 手动刷新云端数据（后台「账号与审核」页用它拉最新注册） */
async function cloudRefreshData() {
  if (!CLOUD || !CLOUD_ON) return false;
  const rows = await cloudFetchAll();
  if (rows.length) { S = applyCloudRows(rows); }
  cloudApplyMembers(await cloudFetchMembers());
  _cloudSnap = JSON.stringify(S);
  if (typeof persistLocal === "function") persistLocal();
  return true;
}

/* ---------- 登录后装载 ---------- */
async function cloudAdopt(user) {
  CLOUD_USER = user; CLOUD_ON = true;
  CLOUD_MEMBER = await cloudEnsureMember(user);
  let rows = await cloudFetchAll();
  const active = CLOUD_MEMBER && CLOUD_MEMBER.status === "已通过";
  if (!rows.length && active) {             /* 云端为空且我是正式队员：把当前这套数据推上去（待审核/无写权者绝不推，防覆盖全队） */
    const tmp = _cloudSnap; _cloudSnap = null;
    await cloudPushDiff({}, S);
    _cloudSnap = tmp;
    rows = await cloudFetchAll();
    if (rows.length && typeof toast === "function") toast("云端已初始化：本机数据已上传");
  }
  S = applyCloudRows(rows);
  cloudApplyMembers(await cloudFetchMembers());   /* v3.1：合并全队档案（含待审核） */
  const a = cloudBindAccount(CLOUD_MEMBER);
  if (typeof persistLocal === "function") persistLocal();
  if (a.status === "启用") {
    ME = a;
    try { localStorage.setItem(USER_KEY, a.user_id); } catch (e) { }
  } else {
    ME = null;
    try { localStorage.removeItem(USER_KEY); } catch (e) { }
  }
  _cloudSnap = JSON.stringify(S);
  return a;
}
function persistLocal() {
  try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) { }
}

/* =========================================================
   云存储 · 照片（v3.0）
   ---------------------------------------------------------
   平台存储没有「公开 URL」，只有 1~3600 秒的签名地址；
   所以照片字段里存的是**对象路径**（shared/<uid>/photos/xxx.jpg），
   展示时才签一个短期地址（本地缓存 50 分钟，批量签）。
   shared/ 前缀 = 全队登录用户都能看；只有上传者本人能删。
   ========================================================= */
const PHOTO_PREFIX = /^(shared|users)\//;
const _urlCache = {};          /* path -> { url, exp } */
const URL_TTL = 3600, URL_REFRESH = 3000;

function isCloudPhoto(v) { return PHOTO_PREFIX.test(String(v || "")); }
function cloudStorageOK() {
  return !!(CLOUD && CLOUD_USER && CLOUD.storage && typeof CLOUD.storage.upload === "function");
}
function pickUrl(d) {
  if (!d) return "";
  if (typeof d === "string") return d;
  return d.signedUrl || d.signedURL || d.url || d.publicUrl || "";
}

/* 上传：返回对象路径；无会话/无存储在时返回 null（调用方回落本机） */
async function cloudPhotoPut(blob, kind) {
  if (!cloudStorageOK()) return null;
  const uid = CLOUD_USER.id;
  const name = "photos/" + (kind || "misc") + "/" +
    Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + ".jpg";
  const path = CLOUD.storage.sharedPath(uid, name);
  const r = await CLOUD.storage.upload(path, blob, {
    contentType: (blob && blob.type) || "image/jpeg",
    cacheControl: "31536000",
    upsert: false
  });
  if (r && r.error) throw new Error(r.error.message || "照片上传失败");
  return path;
}

/* 单个签名 */
async function cloudPhotoUrl(path) {
  if (!isCloudPhoto(path) || !cloudStorageOK()) return "";
  const now = Date.now(), c = _urlCache[path];
  if (c && c.exp > now) return c.url;
  try {
    const r = await CLOUD.storage.createSignedUrl(path, URL_TTL);
    const url = pickUrl(r && r.data);
    if (!url) return "";
    _urlCache[path] = { url, exp: now + URL_REFRESH * 1000 };
    return url;
  } catch (e) { return ""; }
}

/* 批量签名（首屏一次签完，别一条一条来）；缓存里还有效的直接复用 */
async function cloudPhotoUrls(paths) {
  const out = {};
  const need = [];
  [...new Set((paths || []).filter(p => isCloudPhoto(p)))].forEach(p => {
    const c = _urlCache[p];
    if (c && c.exp > Date.now()) out[p] = c.url;
    else need.push(p);
  });
  if (!need.length || !cloudStorageOK()) return out;
  try {
    const r = await CLOUD.storage.createSignedUrls(need, URL_TTL);
    const arr = (r && r.data) || [];
    if (Array.isArray(arr) && arr.length === need.length) {
      need.forEach((p, i) => {
        const url = pickUrl(arr[i]);
        if (url) { out[p] = url; _urlCache[p] = { url, exp: Date.now() + URL_REFRESH * 1000 }; }
      });
      return out;
    }
  } catch (e) { console.warn("[cloud] sign batch", e && e.message); }
  for (const p of need) { const u = await cloudPhotoUrl(p); if (u) out[p] = u; }
  return out;
}

async function cloudPhotoDel(path) {
  if (!isCloudPhoto(path) || !cloudStorageOK()) return false;
  try {
    const r = await CLOUD.storage.remove([path]);
    if (r && r.error) return false;
    delete _urlCache[path];
    return true;
  } catch (e) { return false; }
}
function cloudPhotoForget(path) { delete _urlCache[path]; }

/* =========================================================
   身份写回（v3.0）
   ---------------------------------------------------------
   · 本人资料：走 wb_members 自助更新（列级 GRANT 只放 name/phone/dept/join_date/profile）
   · 管理员审批 / 调角色 / 停用：必须走 SECURITY DEFINER 函数 wb_admin_set_member
     （status / role_key 两列对普通用户不可写，这是刻意留的一把锁）
   ========================================================= */
const LOCAL_ID = /^U\d+$/;          /* 演示账号的本地编号，云端没有档案 */

function cloudAdminSetMember(uid, patch) {
  if (!CLOUD || !CLOUD_USER) return Promise.resolve({ ok: false, error: "未登录云端，无法修改权限" });
  if (!uid || LOCAL_ID.test(String(uid))) return Promise.resolve({ ok: true, local: true });  /* 演示账号：仅本地 */
  const p = { p_uid: uid };
  if (patch.status != null) p.p_status = patch.status;
  if (patch.role != null) p.p_role = patch.role;
  if (patch.dept != null) p.p_dept = patch.dept;
  if (patch.join != null) p.p_join = patch.join;
  if (patch.name != null) p.p_name = patch.name;
  const CODE = {
    forbidden: "当前身份没有审核权限（仅超管 / 队长 / 队务干事可操作）",
    self_lock: "不能停用或驳回自己当前登录的账号",
    self_demote: "不能把自己降级为非管理角色",
    bad_status: "状态值不合法", bad_role: "角色值不合法"
  };
  try {
    return CLOUD.database.rpc("wb_admin_set_member", p).then(({ data, error }) => {
      if (error) return { ok: false, error: error.message || "云端保存失败" };
      const d = Array.isArray(data) ? data[0] : data;
      if (!d || d.ok === false) return { ok: false, error: CODE[d && d.error] || "云端拒绝：" + ((d && d.error) || "未知原因") };
      return { ok: true, rows: d.rows };
    });
  } catch (e) { return Promise.resolve({ ok: false, error: (e && e.message) || "云端保存失败" }); }
}

async function cloudUpdateSelf(patch) {
  if (!CLOUD || !CLOUD_USER) return { ok: false, error: "未登录云端" };
  const row = {};
  if (patch.name != null) row.name = patch.name;
  if (patch.phone != null) row.phone = patch.phone;
  if (patch.dept != null) row.dept = patch.dept;
  if (patch.join != null) row.join_date = patch.join || null;
  if (patch.profile != null) row.profile = patch.profile;
  if (!Object.keys(row).length) return { ok: true };
  row.updated_at = new Date().toISOString();
  try {
    const { error } = await CLOUD.database.from("wb_members").update(row).eq("uid", CLOUD_USER.id);
    if (error) return { ok: false, error: error.message || "资料保存失败" };
    return { ok: true };
  } catch (e) { return { ok: false, error: (e && e.message) || "资料保存失败" }; }
}

async function cloudChangePwd(oldPassword, newPassword) {
  if (!CLOUD || !CLOUD_USER) return { ok: false, error: "未登录云端" };
  if (!CLOUD.auth || typeof CLOUD.auth.resetPasswordForOld !== "function") return { ok: false, error: "当前云环境未开启改密能力" };
  try {
    const r = await CLOUD.auth.resetPasswordForOld({ oldPassword, newPassword });
    if (r && r.error) return { ok: false, error: cloudMsg(r.error) };
    return { ok: true };
  } catch (e) { return { ok: false, error: cloudMsg(e) }; }
}
