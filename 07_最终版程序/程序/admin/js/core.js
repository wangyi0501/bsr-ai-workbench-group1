/* ============================================================
   后台管理 · 核心层
   数据与前台原型同源：localStorage["fp_proto_v2"]
   改动通过 storage 事件双向同步（前台 ↔ 后台）
   ============================================================ */
"use strict";

const LS_KEY = "fp_proto_v2";
const WHO_KEY = "fp_admin_who";
const ROLE_KEY = "fp_admin_role";

const ROLES = [
  { id: "L", name: "黄杰", duty: "统筹与集成", scope: "全部模块" },
  { id: "A", name: "王燕斌", duty: "知识库与资料", scope: "知识库 / 项目" },
  { id: "B", name: "陈晨", duty: "功能与界面", scope: "任务 / 项目 / 工作台" },
  { id: "C", name: "栢涵", duty: "物资与数据", scope: "物资台账 / 数据导入" },
  { id: "D", name: "毛佳义", duty: "AI 与日报", scope: "AI 任务包 / 工作日志" },
  { id: "E", name: "张洋", duty: "测试与交付", scope: "设置备份 / 审计痕迹" }
];
const ADMIN_ROLE = "管理员";

/* ---------- 账号 · 角色 · 权限（v1.2 新增；与前台 index.html 完全同源）
   v1.4：账号增加 idcard（身份证）字段 —— 演示虚构号码，仅超管/队长/账号管理员及本人可见 */
const AUTH_MODULES = [
  ["dash","工作台"],["tasks","任务中心"],["projects","项目管理"],["kb","知识库"],
  ["mats","物资台账"],["logs","工作日志"],["ai","AI 任务包"],["import","数据导入"],
  ["members","队员档案"],["accounts","账号与审核"],["roles","角色与权限"],
  ["settings","设置与备份"],["traces","审计痕迹"]
];
const PERM_LEVELS = ["none","view","edit","admin"];
const PERM_TEXT = {none:"无权限",view:"只读",edit:"可编辑",admin:"可管理"};
const PERM_RANK = {none:0,view:1,edit:2,admin:3};
function permsAll(l){ const o={}; AUTH_MODULES.forEach(m=>{o[m[0]]=l;}); return o; }
function permsMix(base,over){ return Object.assign(permsAll(base),over); }

const ROLE_SEED = [
  {key:"super",name:"超级管理员",rank:1,builtin:1,desc:"系统最高权限：账号与角色、备份恢复、全量数据与审计痕迹",perms:permsAll("admin")},
  {key:"captain",name:"队长",rank:2,builtin:1,desc:"业务全权：全部业务模块可管理；账号与设置只读，不可改角色权限",perms:permsMix("admin",{accounts:"view",roles:"view",settings:"view"})},
  {key:"clerk",name:"队务干事",rank:3,builtin:1,desc:"队务主责：任务、项目、知识、日志、队员档案可编辑；入队申请审核（v2.1）",perms:permsMix("none",{dash:"view",tasks:"edit",projects:"edit",kb:"edit",logs:"edit",ai:"edit",members:"edit",mats:"view",accounts:"edit"})},
  {key:"keeper",name:"库管员",rank:3,builtin:1,desc:"物资主责：台账可管理，导入可编辑，任务可编辑",perms:permsMix("none",{dash:"view",tasks:"edit",projects:"view",kb:"view",mats:"admin",logs:"edit",ai:"view",import:"edit",members:"view"})},
  {key:"trainer",name:"培训教官",rank:3,builtin:1,desc:"培训与考核：任务、知识库、日志、AI 任务包可编辑",perms:permsMix("none",{dash:"view",tasks:"edit",projects:"view",kb:"edit",logs:"edit",ai:"edit",mats:"view",members:"view"})},
  {key:"member",name:"队员",rank:4,builtin:1,desc:"只读业务数据；可写自己的日志与个人资料",perms:permsMix("none",{dash:"view",tasks:"view",projects:"view",kb:"view",mats:"view",logs:"edit",ai:"view"})}
];
const ROLE_NONE = {key:"",name:"未分配",rank:9,desc:"尚未分配角色，无任何模块权限",perms:permsAll("none")};

const ACCOUNT_SEED = [
  {user_id:"U001",account:"admin",pwd:"123456",name:"黄杰",phone:"15285735200",idcard:"",role:"super",member_id:"",dept:"队部",join_at:"",emergency:"",status:"启用",note:"超级管理员 · 兼队长 · 个人信息待本人补充",is_demo:1,created_at:"2026-09-01 09:00:00",last_login:"2026-10-28 08:12:00"},
  {user_id:"U002",account:"wangyb",pwd:"123456",name:"王燕斌",phone:"13800000002",idcard:"520102198902020022",role:"captain",member_id:"",dept:"队部",join_at:"2024-05-12",emergency:"王燕 13900000002",status:"启用",note:"副队长 · 知识库与资料主责",is_demo:1,created_at:"2026-09-01 09:05:00",last_login:"2026-10-27 19:40:00"},
  {user_id:"U003",account:"zhoufang",pwd:"123456",name:"周芳",phone:"13800000003",idcard:"520102199003030033",role:"clerk",member_id:"V002",dept:"队务",join_at:"2025-01-08",emergency:"周建 13900000003",status:"启用",note:"队务干事",is_demo:1,created_at:"2026-09-02 10:20:00",last_login:"2026-10-28 09:02:00"},
  {user_id:"U004",account:"hewei",pwd:"123456",name:"何伟",phone:"13800000005",idcard:"520102199104040044",role:"keeper",member_id:"V007",dept:"物资",join_at:"2024-11-20",emergency:"何丽 13900000005",status:"启用",note:"库管员 · 台账 A 柜责任人",is_demo:1,created_at:"2026-09-02 10:26:00",last_login:"2026-10-28 07:55:00"},
  {user_id:"U005",account:"zhengjie",pwd:"123456",name:"郑洁",phone:"13800000006",idcard:"520102199205050055",role:"trainer",member_id:"V004",dept:"培训",join_at:"2025-03-15",emergency:"郑强 13900000006",status:"启用",note:"培训教官 · 理论考核组织",is_demo:1,created_at:"2026-09-03 08:30:00",last_login:"2026-10-27 16:20:00"},
  {user_id:"U006",account:"liming",pwd:"123456",name:"李明",phone:"13800000007",idcard:"520102199306060066",role:"member",member_id:"V001",dept:"队务",join_at:"2025-06-01",emergency:"李娟 13900000007",status:"启用",note:"普通队员 · 只读业务数据",is_demo:1,created_at:"2026-09-05 14:10:00",last_login:"2026-10-26 20:05:00"},
  {user_id:"U007",account:"shentao",pwd:"123456",name:"沈涛",phone:"13800000008",idcard:"",role:"member",member_id:"V011",dept:"活动",join_at:"2026-10-20",emergency:"沈云 13900000008",status:"待审核",note:"自主注册 · 邀请码 FD-2026 · 待队务审核",is_demo:1,created_at:"2026-10-27 21:18:00",last_login:""},
  {user_id:"U008",account:"bohan",pwd:"123456",name:"栢涵",phone:"13807680029",idcard:"",role:"trainer",member_id:"",dept:"培训",join_at:"",emergency:"",status:"启用",note:"培训教官 · 个人信息待本人补充",is_demo:0,created_at:"2026-11-02 20:00:00",last_login:""},
  {user_id:"U009",account:"zhangyang",pwd:"123456",name:"张洋",phone:"13158010821",idcard:"",role:"super",member_id:"",dept:"队部",join_at:"",emergency:"",status:"启用",note:"超级管理员 · 个人信息待本人补充",is_demo:0,created_at:"2026-11-02 20:00:00",last_login:""},
  {user_id:"U010",account:"maojiayi",pwd:"123456",name:"毛佳义",phone:"19915898375",idcard:"",role:"clerk",member_id:"",dept:"队务",join_at:"",emergency:"",status:"启用",note:"队务干事 · 个人信息待本人补充",is_demo:0,created_at:"2026-11-02 20:00:00",last_login:""},
  {user_id:"U011",account:"chenchen",pwd:"123456",name:"陈晨",phone:"18185016801",idcard:"",role:"keeper",member_id:"",dept:"物资",join_at:"",emergency:"",status:"启用",note:"库管员 · 物资台账管理权 · 个人信息待本人补充",is_demo:0,created_at:"2026-11-02 20:00:00",last_login:""},
  {user_id:"U012",account:"yangwenzhu",pwd:"123456",name:"杨文筑",phone:"18985101131",idcard:"",role:"member",member_id:"",dept:"搜救组",join_at:"",emergency:"",status:"启用",note:"队员 · 只读业务数据（无后台权限）· 个人信息待本人补充",is_demo:0,created_at:"2026-11-02 20:00:00",last_login:""}
];

const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sysToday = () => { const d = new Date(), p = n => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };
const curDate = () => (S && S.demoDate) || sysToday();
/* 基准日期 + n 天（与前台 index.html 同名同义） */
const addDays = (base, n) => { const [y, m, d] = String(base).split("-").map(Number);
  const t = new Date(y, m - 1, d + n), p = x => String(x).padStart(2, "0");
  return t.getFullYear() + "-" + p(t.getMonth() + 1) + "-" + p(t.getDate()); };
/* 本地「演示日期 + 当前时刻」的 datetime-local 值（避免演示日期与系统日冲突） */
const nowLocalInput = () => { const d = new Date(), p = n => String(n).padStart(2, "0");
  return curDate() + "T" + p(d.getHours()) + ":" + p(d.getMinutes()); };
/* v2.3：把 "2026-10-28 09:30" 还原成 datetime-local 值；只有日期补 09:00 */
const toLocalDT = v => {
  const s = String(v || "").trim().replace(" ", "T");
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return s.slice(0, 16);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s + "T09:00";
  return "";
};

/* ---------- v2.0：与前台同源的手机号 / 身份证校验（审核、编辑账号共用） ---------- */
const DEPTS = ["队务", "培训", "物资", "活动", "队部", "搜救组"];
const validPhone = v => /^1[3-9]\d{9}$/.test(String(v || "").trim());
function validIdCard(v) {
  const s = String(v || "").trim().toUpperCase();
  if (!s) return { ok: true, empty: true };
  if (!/^\d{17}[\dX]$/.test(s)) return { ok: false, msg: "身份证号必须 18 位（17 位数字 + 数字或 X），当前 " + s.length + " 位" };
  const y = +s.slice(6, 10), m = +s.slice(10, 12), d = +s.slice(12, 14);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return { ok: false, msg: "身份证第 7–14 位的出生日期不合法" };
  if (y < 1900 || dt > new Date()) return { ok: false, msg: "身份证出生日期超出合理范围" };
  const W = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2], C = "10X98765432";
  let sum = 0; for (let i = 0; i < 17; i++) sum += (+s[i]) * W[i];
  if (C[sum % 11] !== s[17]) return { ok: false, msg: "身份证校验码不对（末位应为 " + C[sum % 11] + "），请核对是否抄错" };
  return { ok: true };
}
const pad = n => String(n).padStart(2, "0");
const nowStr = () => { const d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds()); };
const ID_RE = /^[A-Za-z0-9_-]{1,20}$/;
const num = v => Number(v) || 0;

/* ---------- 种子（与前台完全一致，仅用于本地无数据时兜底） ---------- */
function seed() {
  return {
    demoDate: "2026-10-28",
    projects: [
      { project_id: "P-PX-01", name: "队员能力提升培训", category: "培训", goal: "完成全体队员理论/体能/技能培训与考核记录归档", start_date: "2026-10-26", end_date: "2026-10-30", status: "进行中", is_demo: 1 },
      { project_id: "P-WZ-01", name: "装备物资盘点交接", category: "物资", goal: "完成物资盘点、待检处理与交接单签署", start_date: "2026-10-27", end_date: "2026-10-30", status: "进行中", is_demo: 1 }
    ],
    tasks: [
      { task_id: "K01", title: "培训场地确认与布置", project_id: "P-PX-01", owner: "王燕斌", due_date: "2026-10-27", priority: "高", status: "完成", category: "培训", note: "含签到台与投影调试", is_demo: 1 },
      { task_id: "K02", title: "培训教材印发", project_id: "P-PX-01", owner: "陈晨", due_date: "2026-10-28", priority: "中", status: "进行中", category: "培训", note: "12 份", is_demo: 1 },
      { task_id: "K03", title: "装备清点复核", project_id: "P-WZ-01", owner: "栢涵", due_date: "2026-10-29", priority: "高", status: "进行中", category: "物资", note: "对照台账 M01–M10", is_demo: 1 },
      { task_id: "K04", title: "物资交接单签署", project_id: "P-WZ-01", owner: "栢涵", due_date: "2026-10-30", priority: "中", status: "待办", category: "物资", note: "", is_demo: 1 },
      { task_id: "K05", title: "新队员建档", project_id: "P-PX-01", owner: "周芳", due_date: "2026-10-28", priority: "中", status: "待办", category: "队务", note: "", is_demo: 1 },
      { task_id: "K06", title: "周报事实核对", project_id: "P-PX-01", owner: "毛佳义", due_date: "2026-10-27", priority: "高", status: "完成", category: "队务", note: "引用 KB02@v2", is_demo: 1 },
      { task_id: "K07", title: "急救包送检", project_id: "P-WZ-01", owner: "龙梅", due_date: "2026-10-30", priority: "中", status: "待办", category: "物资", note: "关联 M04 待检", is_demo: 1 },
      { task_id: "K08", title: "培训签到表整理", project_id: "P-PX-01", owner: "张洋", due_date: "2026-10-29", priority: "低", status: "进行中", category: "培训", note: "", is_demo: 1 },
      { task_id: "K09", title: "理论考核组织（救援知识笔试）", project_id: "P-PX-01", owner: "郑洁", due_date: "2026-10-29", priority: "高", status: "进行中", category: "考核", note: "笔试 60 分钟，全员参加", is_demo: 1 },
      { task_id: "K10", title: "体能考核记录整理", project_id: "P-PX-01", owner: "冯凯", due_date: "2026-10-30", priority: "中", status: "待办", category: "考核", note: "3km 跑 / 俯卧撑 / 负重行军成绩归档", is_demo: 1 }
    ],
    members: [["V001", "李明", "队务"], ["V002", "周芳", "队务"], ["V003", "吴强", "队务"],
      ["V004", "郑洁", "培训"], ["V005", "冯凯", "培训"], ["V006", "许静", "培训"],
      ["V007", "何伟", "物资"], ["V008", "龙梅", "物资"], ["V009", "任磊", "物资"],
      ["V010", "姚雪", "活动"], ["V011", "沈涛", "活动"], ["V012", "韩璐", "活动"]]
      .map((m, i) => ({ member_id: m[0], name: m[1], role: m[2], is_demo: 1, phone: "", idcard: "", hidden: m[0] === "V012" ? 1 : 0 })),
    kb: [
      /* KB 正文 = 分发包 05_模拟队务知识文档 原文（逐字），与前台一致 */
      { kb_id: "KB01", version: "v1", version_status: "当前有效", category: "培训管理", title: "培训筹备检查", body: "培训前明确对象、目标、电脑与账号准备、练习材料和验收方式。记录实际签到与完成情况。未发生的满意度不能写成实测结果。", source: "05_模拟队务知识文档/KB01_v1_培训筹备检查.md", date: "2026-10-28", project_id: "P-PX-01", is_demo: 1 },
      { kb_id: "KB02", version: "v1", version_status: "历史", category: "物资管理", title: "物资借还登记", body: "旧版模拟规则：借还记录填写物资ID、借用人和日期。本版本仅保留历史，默认使用当前有效版本。", source: "05_模拟队务知识文档/KB02_v1_物资借还登记.md", date: "2026-10-28", project_id: "P-WZ-01", is_demo: 1 },
      { kb_id: "KB02", version: "v2", version_status: "当前有效", category: "物资管理", title: "物资借还登记", body: "本赛模拟规则：先登记，再交接。每笔写物资ID、借用人代号、数量、单位、关联活动、借出日期、计划归还日期、实际归还日期和归还状态；缺失项标待确认。归还数量与完好情况分开记录，待检不能自动标为可用。", source: "05_模拟队务知识文档/KB02_v2_物资借还登记.md", date: "2026-10-30", project_id: "P-WZ-01", is_demo: 1 },
      { kb_id: "KB03", version: "v1", version_status: "当前有效", category: "队务管理", title: "队员信息整理", body: "演示使用虚构队员代号，不使用真实电话和身份信息。按队员ID关联培训记录，缺失资格信息标待确认，不因参与培训就推断有专业资质。", source: "05_模拟队务知识文档/KB03_v1_队员信息整理.md", date: "2026-10-28", project_id: "P-PX-01", is_demo: 1 },
      { kb_id: "KB04", version: "v1", version_status: "当前有效", category: "复盘与报告", title: "周报事实核对", body: "周报分已完成、进行中、待确认和下一步建议。每个事实附日志或任务来源。草稿拟好不等于通知发送，档案目录完成不等于实物盘点完成。", source: "05_模拟队务知识文档/KB04_v1_周报事实核对.md", date: "2026-10-28", project_id: "P-PX-01", is_demo: 1 },
      { kb_id: "KB05", version: "v1", version_status: "当前有效", category: "资料归档", title: "活动资料归档", body: "按活动ID关联通知草稿、签到、照片说明、任务、物资记录和复盘。保留文件版本、生成日期与负责人，未获确认的信息不自动写入正式结论。", source: "05_模拟队务知识文档/KB05_v1_活动资料归档.md", date: "2026-10-28", project_id: "P-PX-01", is_demo: 1 },
      { kb_id: "KB06", version: "v1", version_status: "当前有效", category: "AI使用", title: "AI任务交接规则", body: "只选择本次所需材料，生成唯一任务包ID；保留知识版本和事实来源。WorkBuddy实际处理后导回校验，人工确认后采纳。资料不足标待补充，界面不可展示虚假处理进度。", source: "05_模拟队务知识文档/KB06_v1_AI任务交接规则.md", date: "2026-10-28", project_id: "P-PX-01", is_demo: 1 }
    ],
    res: [
      /* RES 正文 = 分发包 04_资料索引.csv 原文（逐字） */
      { res_id: "RES01", title: "需求说明", category: "项目资料", body: "需求：资料整理、表格分析、方案制作。尚未完成全部参训需求收集。", source: "03_模拟项目与任务数据/04_资料索引.csv", project_id: "P-PX-01", is_demo: 1 },
      { res_id: "RES02", title: "筹备会议笔记", category: "项目资料", body: "通知草稿已拟，尚未发送。教室、设备负责人及检查日期均待确认。", source: "03_模拟项目与任务数据/04_资料索引.csv", project_id: "P-PX-01", is_demo: 1 },
      { res_id: "RES03", title: "新人资料目录", category: "项目资料", body: "已盘点：物资目录、借还表、盘点记录。目录完成不等于全部内容校对完成。", source: "03_模拟项目与任务数据/04_资料索引.csv", project_id: "P-WZ-01", is_demo: 1 },
      { res_id: "RES04", title: "物资记录校对说明", category: "项目资料", body: "校对进行中，两笔借还记录待补。没有已发布或校对完成的依据。", source: "03_模拟项目与任务数据/04_资料索引.csv", project_id: "P-WZ-01", is_demo: 1 }
    ],
    materials: [
      { material_id: "M01", code: "WZ-001", model: "", in_date: "2026-09-01", name: "头灯", category: "照明", qty: 8, unit: "个", status: "可用", location: "A柜-1层", owner: "何伟", check_date: "2026-10-27", borrower: "", due_return: "", is_demo: 1 },
      { material_id: "M02", code: "WZ-002", model: "", in_date: "2026-09-01", name: "头盔", category: "防护", qty: 8, unit: "顶", status: "可用", location: "A柜-2层", owner: "何伟", check_date: "2026-10-27", borrower: "", due_return: "", is_demo: 1 },
      { material_id: "M03", code: "WZ-003", model: "", in_date: "2026-09-01", name: "对讲机", category: "通信", qty: 6, unit: "台", status: "借用中", location: "B柜-1层", owner: "龙梅", check_date: "2026-10-28", borrower: "姚雪", due_return: "2026-10-27", is_demo: 1 },
      { material_id: "M04", code: "WZ-004", model: "", in_date: "2026-09-01", name: "急救包", category: "医疗", qty: 4, unit: "套", status: "待检", location: "B柜-2层", owner: "龙梅", check_date: "", borrower: "", due_return: "", is_demo: 1 },
      { material_id: "M05", code: "WZ-005", model: "", in_date: "2026-09-01", name: "反光背心", category: "防护", qty: 12, unit: "件", status: "借用中", location: "C架-1层", owner: "任磊", check_date: "2026-10-27", borrower: "沈涛", due_return: "2026-10-30", is_demo: 1 },
      { material_id: "M06", code: "WZ-006", model: "", in_date: "2026-09-01", name: "充电器", category: "通信", qty: 3, unit: "个", status: "可用", location: "B柜-1层", owner: "龙梅", check_date: "2026-10-28", borrower: "", due_return: "", is_demo: 1 },
      { material_id: "M07", code: "WZ-007", model: "", in_date: "2026-09-01", name: "绳包", category: "救援", qty: 2, unit: "套", status: "待检", location: "D架-1层", owner: "任磊", check_date: "", borrower: "", due_return: "", is_demo: 1 },
      { material_id: "M08", code: "WZ-008", model: "", in_date: "2026-09-01", name: "折叠桌", category: "后勤", qty: 2, unit: "张", status: "可用", location: "仓库-角落", owner: "何伟", check_date: "2026-10-26", borrower: "", due_return: "", is_demo: 1 },
      { material_id: "M09", code: "WZ-009", model: "", in_date: "2026-09-01", name: "指示牌", category: "后勤", qty: 4, unit: "个", status: "可用", location: "仓库-角落", owner: "何伟", check_date: "2026-10-26", borrower: "", due_return: "", is_demo: 1 },
      { material_id: "M10", code: "WZ-010", model: "", in_date: "2026-09-01", name: "笔记本电脑", category: "办公", qty: 3, unit: "台", status: "可用", location: "办公室", owner: "李明", check_date: "2026-10-29", borrower: "", due_return: "", is_demo: 1 }
    ],
    mhistory: [], todos: [], logs: [
      { log_id: "L01", date: "2026-10-26", project_id: "P-PX-01", task_id: "K01", content: "完成培训场地确认，照片已归档。", operator: "王燕斌", photos: [], evidence_id: "", status: "已发送", is_demo: 1 },
      { log_id: "L02", date: "2026-10-26", project_id: "P-PX-01", task_id: "K02", content: "教材初稿完成，待印。", operator: "陈晨", photos: [], evidence_id: "", status: "草稿", is_demo: 1 },
      { log_id: "L03", date: "2026-10-27", project_id: "P-WZ-01", task_id: "K03", content: "启动装备清点，M04/M07 标记待检；M03 对讲机借出未还已超期。", operator: "栢涵", photos: [], evidence_id: "", status: "已发送", is_demo: 1 },
      { log_id: "L04", date: "2026-10-27", project_id: "P-PX-01", task_id: "K06", content: "周报事实核对完成，全部引用可溯源。", operator: "毛佳义", photos: [], evidence_id: "", status: "已发送", is_demo: 1 },
      { log_id: "L05", date: "2026-10-28", project_id: "P-WZ-01", task_id: "K07", content: "急救包送检单位联系方式缺失，待确认。", operator: "龙梅", photos: [], evidence_id: "", status: "草稿", is_demo: 1 },
      { log_id: "L06", date: "2026-10-28", project_id: "P-PX-01", task_id: "K08", content: "签到表模板定稿。", operator: "张洋", photos: [], evidence_id: "", status: "已发送", is_demo: 1 }
    ],
    packs: [], reports: [], batches: [], backups: [], traces: [], seq: 100, versions: [],
    /* v1.2：账号与角色（与前台同源） */
    accounts: JSON.parse(JSON.stringify(ACCOUNT_SEED)),
    roles: JSON.parse(JSON.stringify(ROLE_SEED)),
    config: { org: "毕节市蓝天救援队 · 方片组", invite: "FD-2026", pwd_min: 6, reg_open: 1 }
  };
}

/* ---------- 数据层 ---------- */
let S = null;
const AUSER_KEY = "fp_admin_user";
let ME = null;
let LAST_SYNC = "";

/* ============================================================
   v2.0：项目分类（ID 按分类编号）与物资/日志字段迁移
   与前台 index.html 同一套规则，保证两端数据口径一致
   ============================================================ */
const PROJ_CATS = [["PX", "培训"], ["WZ", "物资"], ["HD", "活动"], ["DW", "队务"], ["JY", "救援"]];
function projCatCode(cat) { const f = PROJ_CATS.find(x => x[1] === cat); return f ? f[0] : "QT"; }
function projCatName(code) { const f = PROJ_CATS.find(x => x[0] === code); return f ? f[1] : "其他"; }
function guessProjCat(p) {
  const byId = /^P-([A-Z]{2})-\d+$/.exec(p.project_id || "");
  if (byId) return projCatName(byId[1]);
  const n = (p.name || "") + (p.goal || "");
  if (/培训|考核|教学|授课/.test(n)) return "培训";
  if (/物资|装备|盘点|库房/.test(n)) return "物资";
  if (/活动|宣传|演练|拉练/.test(n)) return "活动";
  if (/救援|搜救|抢险/.test(n)) return "救援";
  return "队务";
}
function nextProjId(cat) {
  const code = projCatCode(cat || "队务");
  let mx = 0;
  (S.projects || []).forEach(p => {
    const m = new RegExp("^P-" + code + "-(\\d+)$").exec(p.project_id || "");
    if (m) mx = Math.max(mx, parseInt(m[1]));
  });
  return "P-" + code + "-" + String(mx + 1).padStart(2, "0");
}
function migrateProjectsAdmin() {
  if (!S || S.mig_proj_cat) return;
  const map = {}, cnt = {};
  (S.projects || []).forEach(p => {
    if (!p.category) p.category = guessProjCat(p);
    const code = projCatCode(p.category);
    cnt[code] = (cnt[code] || 0) + 1;
    const nid = "P-" + code + "-" + String(cnt[code]).padStart(2, "0");
    if (p.project_id !== nid) { map[p.project_id] = nid; p.project_id = nid; }
  });
  if (Object.keys(map).length) {
    ["tasks", "kb", "res", "logs"].forEach(k => (S[k] || []).forEach(x => { if (map[x.project_id]) x.project_id = map[x.project_id]; }));
  }
  S.mig_proj_cat = 1;
}
function migrateMatsAdmin() {
  (S.materials || []).forEach(m => {
    if (!m.code) { const n = String(m.material_id || "").replace(/\D/g, ""); m.code = "WZ-" + (n ? n.padStart(3, "0") : "000"); }
    if (m.model === undefined) m.model = "";
    if (m.in_date === undefined) m.in_date = m.check_date || "";
    if (m.borrow_at === undefined) m.borrow_at = "";
    if (m.borrow_qty === undefined) m.borrow_qty = "";
    if (m.return_at === undefined) m.return_at = "";
    if (m.check_result === undefined) m.check_result = "";
    if (!Array.isArray(m.ret_photos)) m.ret_photos = [];
    if (m.scrap_at === undefined) m.scrap_at = "";
    if (m.scrap_reason === undefined) m.scrap_reason = "";
    if (m.scrap_by === undefined) m.scrap_by = "";
    if (!Array.isArray(m.borrow_photos)) m.borrow_photos = [];
    if (m.loan_task === undefined) m.loan_task = "";
    if (m.borrow_note === undefined) m.borrow_note = "";
    if (m.return_qty === undefined) m.return_qty = "";
    if (m.partial_loss === undefined) m.partial_loss = 0;
    if (m.loss_note === undefined) m.loss_note = "";
    if (m.expire_date === undefined) m.expire_date = "";
  });
}

function loadS() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    S = raw ? JSON.parse(raw) : seed();
  } catch (e) {
    try { localStorage.setItem(LS_KEY + "_corrupt_backup", localStorage.getItem(LS_KEY) || ""); } catch (_) { }
    S = seed();
  }
  /* 与前台保持同一套归一化规则 */
  if (!S.demoDate && S.demoDate !== null) S.demoDate = null;
  ["res", "mhistory", "packs", "reports", "batches", "backups", "traces", "members", "versions"].forEach(k => { if (!S[k]) S[k] = []; });
  (S.tasks || []).forEach(t => { if (t.status === "已完成") t.status = "完成"; });
  /* v1.2 账号与角色补种（老数据升级，不覆盖已有账号） */
  if (!Array.isArray(S.accounts) || !S.accounts.length) S.accounts = JSON.parse(JSON.stringify(ACCOUNT_SEED));
  if (!Array.isArray(S.roles) || !S.roles.length) S.roles = JSON.parse(JSON.stringify(ROLE_SEED));
  S.roles.forEach(r => { if (!r.perms) r.perms = permsAll("none"); AUTH_MODULES.forEach(m => { if (!r.perms[m[0]]) r.perms[m[0]] = "none"; }); });
  const rk = S.roles.map(r => r.key);
  (S.accounts || []).forEach(a => { if (!rk.includes(a.role)) a.role = "";
    if (a.idcard === undefined) a.idcard = ""; });                 /* v1.4：身份证字段补种 */
  (S.members || []).forEach(m => { if (m.hidden === undefined) m.hidden = 0; });  /* v1.4：隐藏标记补种 */
  /* v1.4：演示任务 K05/K07 补齐负责人与截止时间（老浏览器数据自动升级） */
  (S.tasks || []).forEach(t => {
    if (t.is_demo === 1 && t.task_id === "K05" && !t.owner) { t.owner = "周芳"; t.due_date = t.due_date || "2026-10-28"; t.note = ""; }
    if (t.is_demo === 1 && t.task_id === "K07" && !t.owner) { t.owner = "龙梅"; t.due_date = t.due_date || "2026-10-30"; t.note = "关联 M04 待检"; }
  });
  if (!S.config) S.config = { org: "毕节市蓝天救援队 · 方片组", invite: "FD-2026", pwd_min: 6, reg_open: 1 };
  /* v1.5：新增真实账号补种（老浏览器数据不清空也能看到），并修正黄杰真实手机号 */
  try {
    ACCOUNT_SEED.forEach(a => {
      const ex = (S.accounts || []).find(x => x.user_id === a.user_id);
      if (!ex) (S.accounts = S.accounts || []).push(JSON.parse(JSON.stringify(a)));
      else if (a.user_id === "U001") { ex.phone = a.phone; ex.note = a.note; }
    });
  } catch (e) { }
  /* v2.0：项目分类与 ID 重编 + 物资新字段 + 日志现场照片（与前台同一套规则） */
  migrateProjectsAdmin();
  migrateMatsAdmin();
  (S.logs || []).forEach(l => {
    if (!Array.isArray(l.photos)) l.photos = [];
    if (l.operator === undefined) l.operator = "";
    if (l.evidence_id && !l.legacy_evidence) { l.legacy_evidence = l.evidence_id; l.evidence_id = ""; }
  });
  meLoad();
  LAST_SYNC = nowStr();
}

/* ---------- v1.4：敏感字段与隐藏队员的可见性（与前台同源） ---------- */
function canSeeId(target) {
  if (!ME) return false;
  if (target && target.user_id && target.user_id === ME.user_id) return true;
  return ME.role === "super" || ME.role === "captain" || can("accounts", "admin");
}
function canSeeHid() { return ME && (ME.role === "super" || ME.role === "captain" || can("members", "admin")); }
function visMembers() { return (S.members || []).filter(m => !m.hidden || canSeeHid()); }
/* v2.0：借用人候选 = 队员档案 ∪ 启用账号（新账号可能尚未关联队员档案，否则选不到本人） */
function peopleNames() {
  const set = new Set();
  visMembers().forEach(m => { if (m.name) set.add(m.name); });
  (S.accounts || []).filter(a => a.status === "启用").forEach(a => { if (a.name) set.add(a.name); });
  return Array.from(set).sort((a, b) => String(a).localeCompare(String(b), "zh"));
}

function saveS(quiet) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(S));
    LAST_SYNC = nowStr();
    if (!quiet) paintSync();
  } catch (e) { toast("保存失败：浏览器存储空间可能已满"); }
  cloudQueue();          /* v3.0：写操作排队同步到云端 */
}

function paintSync() {
  const el = document.getElementById("synct");
  if (el) el.textContent = LAST_SYNC || "—";
}

/* ---------- 登录态与权限（v1.2） ---------- */
function meLoad() {
  const id = localStorage.getItem(AUSER_KEY);
  const a = (S.accounts || []).find(x => x.user_id === id);
  ME = (a && a.status === "启用") ? a : null;
  if (!ME && id) localStorage.removeItem(AUSER_KEY);
}
function roleOf(a) { return (S.roles || []).find(r => r.key === (a ? a.role : "")) || ROLE_NONE; }
function myRole() { return roleOf(ME); }
function myPerm(mod) { if (!ME) return "none"; return (myRole().perms || {})[mod] || "none"; }
function can(mod, lv) { return PERM_RANK[myPerm(mod)] >= PERM_RANK[lv || "view"]; }
function need(mod, lv) {
  if (can(mod, lv)) return true;
  const m = (AUTH_MODULES.find(x => x[0] === mod) || ["", "该模块"])[1];
  toast("权限不足：" + m + " 需要「" + PERM_TEXT[lv || "view"] + "」及以上权限");
  trace("越权拦截", m, "角色 " + (ME ? myRole().name : "未登录") + " 尝试「" + PERM_TEXT[lv || "view"] + "」");
  return false;
}

/* 当前操作人＝登录账号；超级管理员可临时切换演示身份 */
function whoName() { return ME ? ME.name : "未登录"; }
function whoRole() { return ME ? myRole().name : "无角色"; }
function isSuper() { return ME && ME.role === "super"; }

function trace(act, target, detail) {
  S.traces.unshift({ at: nowStr(), who: whoName(), act, target: target || "", detail: detail || "" });
  if (S.traces.length > 500) S.traces.length = 500;
}

/* 统一提交：写库 + 痕迹 + 重绘 */
function commit(act, target, detail) {
  trace(act, target, detail);
  saveS();
  render();
}

/* v3.0：审批 / 调角色 / 停用 必须落到云端 wb_members 才算数（本地只是镜像）。
   没有云层（离线、或 cloudsync.js 未加载）时退化为仅本地演示。 */
function adminSetMember(uid, patch) {
  if (typeof cloudAdminSetMember === "function") return cloudAdminSetMember(uid, patch);
  return Promise.resolve({ ok: true, local: true });
}
function isCloudAccount(a) { return !!(a && a.user_id && !/^U\d+$/.test(String(a.user_id))); }

/* ---------- 轻提示 / 确认框 / 抽屉 ---------- */
function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.classList.add("on");
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("on"), 2600);
}

let _dlgCb = null;
function ask(title, html, okText, cb, danger) {
  const d = document.getElementById("dlg");
  d.innerHTML = '<div class="dlg"><div class="dh2">' + esc(title) + '</div><div class="db2">' + html + '</div>' +
    '<div class="df2"><button class="btn ghost" onclick="closeAsk()">取消</button>' +
    '<button class="btn ' + (danger ? "danger" : "") + '" id="dlgok">' + esc(okText || "确定") + '</button></div></div>';
  d.classList.add("on"); _dlgCb = cb;
  document.getElementById("dlgok").onclick = () => { const f = _dlgCb; closeAsk(); if (f) f(); };
}
function closeAsk() { document.getElementById("dlg").classList.remove("on"); _dlgCb = null; }

function drawer(title, sub, body, footer) {
  const el = document.getElementById("drawer");
  el.innerHTML = '<div class="dh"><h3>' + title + '</h3><div class="sub">' + (sub || "") + '</div>' +
    '<button class="x" onclick="closeDrawer()">✕</button></div>' +
    '<div class="db">' + body + '</div>' +
    (footer ? '<div class="df">' + footer + '</div>' : "");
  el.classList.add("on");
  document.getElementById("mask").classList.add("on");
  document.body.style.overflow = "hidden";
}
function closeDrawer() {
  document.getElementById("drawer").classList.remove("on");
  document.getElementById("mask").classList.remove("on");
  document.body.style.overflow = "";
}

/* ---------- 通用小组件 ---------- */
const PILLMAP = {
  "完成": "ok", "进行中": "brand", "待办": "gray", "已发送": "ok", "草稿": "gray",
  "可用": "ok", "借用中": "brand", "待检": "warn", "停用": "gray",
  "当前有效": "ok", "历史": "gray", "已采纳": "ok", "退回": "bad", "待校验": "warn", "待采纳": "warn",
  "高": "bad", "中": "warn", "低": "gray", "进行中项目": "brand", "已归档": "gray"
};
function pill(v, cls) {
  if (v == null || v === "") return '<span class="tbd">待确认</span>';
  return '<span class="pill ' + (cls || PILLMAP[v] || "gray") + '">' + esc(v) + "</span>";
}
function catPill(c) {
  const m = { "考核": "bad", "培训": "info", "物资": "warn", "队务": "gray", "活动": "brand" };
  return c ? '<span class="pill ' + (m[c] || "gray") + '">' + esc(c) + "</span>" : '<span class="tbd">未分类</span>';
}
function empty(big, small) { return '<div class="empty"><b>' + esc(big) + "</b>" + esc(small || "") + "</div>"; }
function stat(o) {
  return '<div class="stat ' + (o.tone || "") + '"' + (o.go ? ' onclick="' + o.go + '"' : "") + '>' +
    '<div class="lb"><i></i>' + esc(o.label) + '</div>' +
    '<div class="v">' + o.value + (o.unit ? "<small>" + esc(o.unit) + "</small>" : "") + "</div>" +
    '<div class="foot">' + esc(o.foot || "") + "</div>" +
    (o.pct != null ? '<div class="bar"><i style="width:' + Math.max(0, Math.min(100, o.pct)) + '%"></i></div>' : "") +
    "</div>";
}
function head(kick, no, title, desc, acts) {
  return '<div class="pg"><div class="kick">' + esc(kick) + '</div>' +
    '<h1 data-no="' + esc(no) + '">' + esc(title) + "</h1>" +
    '<div class="desc">' + desc + "</div>" +
    (acts ? '<div class="acts">' + acts + "</div>" : "") + "</div>";
}
function sel(id, opts, val, onchange, cls) {
  return '<select class="sel ' + (cls || "") + '" id="' + id + '"' + (onchange ? ' onchange="' + onchange + '"' : "") + ">" +
    opts.map(o => { const v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (String(v) === String(val) ? " selected" : "") + ">" + esc(l) + "</option>"; }).join("") +
    "</select>";
}
function csvCell(v) {
  let s = String(v == null ? "" : v);
  if (/^[=+\-@]/.test(s)) s = "'" + s;              /* CSV 公式注入转义（NFR-S6） */
  return '"' + s.replace(/"/g, '""') + '"';
}
function download(name, text, mime) {
  const blob = new Blob(["\ufeff" + text], { type: (mime || "text/csv") + ";charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  trace("导出", name, "前台后台同源导出");
  saveS();
}
function pageN(total, per, cur) {
  const pages = Math.max(1, Math.ceil(total / per));
  const p = Math.min(Math.max(1, cur), pages);
  let html = '<div class="pager"><span>共 <b>' + total + "</b> 条 · 每页 " + per + " 条</span><span class=\"grow\"></span>";
  html += '<button class="pbtn" onclick="setPage(' + (p - 1) + ')">‹</button>';
  const arr = [];
  for (let i = 1; i <= pages; i++) { if (i === 1 || i === pages || Math.abs(i - p) <= 1) arr.push(i); else if (arr[arr.length - 1] !== "…") arr.push("…"); }
  arr.forEach(i => { html += i === "…" ? '<span style="color:#B4B3AC">…</span>' : '<button class="pbtn ' + (i === p ? "on" : "") + '" onclick="setPage(' + i + ')">' + i + "</button>"; });
  html += '<button class="pbtn" onclick="setPage(' + (p + 1) + ')">›</button></div>';
  return html;
}
function setPage(n) { Object.keys(FILT).forEach(k => { if (FILT[k] && FILT[k].page != null) FILT[k].page = n; }); render(); }

/* ---------- 导航 ---------- */
const NAV = [
  { g: "概览" },
  { k: "dash", ic: "01", label: "工作台", fr: "FR-01" },
  { g: "业务模块" },
  { k: "tasks", ic: "02", label: "任务中心", fr: "FR-02" },
  { k: "projects", ic: "03", label: "项目管理", fr: "FR-03" },
  { k: "kb", ic: "04", label: "知识库", fr: "FR-04" },
  { k: "mats", ic: "05", label: "物资台账", fr: "FR-05" },
  { k: "logs", ic: "06", label: "工作日志", fr: "FR-06" },
  { k: "ai", ic: "07", label: "AI 任务包", fr: "FR-07" },
  { k: "import", ic: "08", label: "数据导入", fr: "FR-08" },
  { g: "组织与权限" },
  { k: "members", ic: "09", label: "队员档案", fr: "FR-02/05" },
  { k: "accounts", ic: "10", label: "账号与审核", fr: "FR-10" },
  { k: "roles", ic: "11", label: "角色与权限", fr: "FR-11" },
  { g: "系统" },
  { k: "settings", ic: "12", label: "设置与备份", fr: "FR-09" },
  { k: "traces", ic: "13", label: "审计痕迹", fr: "NFR-S8" }
];

function navLock(k) {
  const m = (AUTH_MODULES.find(x => x[0] === k) || ["", "该模块"])[1];
  toast("「" + m + "」当前角色无访问权限，请联系超级管理员在「角色与权限」中分配");
}

function badCount(k) {
  if (k === "tasks") return S.tasks.filter(t => !t.owner || !t.due_date).length;
  if (k === "mats") return S.materials.filter(m => m.status === "待检" || (m.status === "借用中" && m.due_return && m.due_return < curDate())).length;
  if (k === "logs") return S.logs.filter(l => l.status === "草稿").length;
  if (k === "ai") return (S.packs || []).filter(p => p.status === "待校验").length;
  if (k === "projects") return 0;
  return 0;
}

function renderNav(active) {
  const nav = document.getElementById("nav");
  nav.innerHTML = NAV.map(n => {
    if (n.g) return '<div class="grp">' + esc(n.g) + "</div>";
    const ok = can(n.k, "view");
    const c = badCount(n.k);
    return '<div class="navitem ' + (n.k === active ? "active" : "") + (ok ? "" : " locked") + '" title="' + (ok ? "" : "当前角色无访问权限") + '" onclick="' + (ok ? "go('" + n.k + "')" : "navLock('" + n.k + "')") + '">' +
      '<span class="ic">' + n.ic + "</span>" + esc(n.label) +
      (c ? '<span class="cnt">' + c + "</span>" : '<span class="fr">' + n.fr + "</span>") +
      (ok ? "" : '<span class="lkm">· 无权限</span>') + "</div>";
  }).join("");
  paintSync();
}

/* ---------- 路由 ---------- */
function go(k, arg) {
  location.hash = "#/" + k + (arg ? "/" + arg : "");
}
function currentRoute() {
  const raw = location.hash.replace(/^#\/?/, "");
  const [k, arg] = raw.split("/");
  return [VIEWS[k] ? k : "dash", arg || ""];
}
function noPermPanel(k) {
  const m = (AUTH_MODULES.find(x => x[0] === k) || ["", "该模块"])[1];
  return '<div class="noperm"><div class="ic">🔒</div><h3>「' + esc(m) + '」不可访问</h3>' +
    '<p>你的角色是<b>' + esc(myRole().name) + '</b>，未被授予该模块的访问权限。<br>权限由超级管理员在「角色与权限」中按模块 × 等级统一分配，修改后刷新即生效。</p>' +
    '<span class="ro">角色：' + esc(myRole().name) + ' · 模块：' + esc(m) + ' · 等级：none</span></div>';
}
function render() {
  if (!ME) { showGate(); return; }
  const [k, arg] = currentRoute();
  const v = VIEWS[k];
  const view = can(k, "view") ? v(arg || "") : noPermPanel(k);
  document.getElementById("view").innerHTML = view;
  renderNav(k);
  document.getElementById("crumb").textContent = (NAV.find(n => n.k === k) || {}).label || "工作台";
  paintWho();
  paintSync();
  /* v1.4：浮动功能键 —— 工作台隐藏「返回」，其余页面可用 */
  const fb = document.getElementById("fabback");
  if (fb) fb.style.display = (k === "dash") ? "none" : "flex";
}

/* ---------- 跨页同步：前台/后台双向 ---------- */
function setupSync() {
  window.addEventListener("storage", e => {
    if (e.key !== LS_KEY) return;
    const wasMe = ME ? ME.user_id : null;
    loadS();
    if (wasMe && !ME) { showGate(); toast("账号状态已被后台变更，请重新登录"); return; }
    const editing = document.getElementById("drawer").classList.contains("on") ||
      document.getElementById("dlg").classList.contains("on");
    if (editing) { toast("前台数据已更新，关闭当前面板后自动刷新"); return; }
    render();
    toast("已同步前台改动 · " + LAST_SYNC.slice(11));
  });
  /* 同一浏览器多标签页，BroadcastChannel 兜底（部分环境 storage 事件不触发） */
  try {
    const bc = new BroadcastChannel("fp_sync");
    bc.onmessage = () => { };
    window.__bc = bc;
  } catch (e) { }
}

function setWho(uid) {
  if (!isSuper() && uid !== (ME && ME.user_id)) { toast("仅超级管理员可切换演示身份"); return; }
  const a = (S.accounts || []).find(x => x.user_id === uid && x.status === "启用");
  if (!a) { toast("目标账号不存在或未启用"); return; }
  localStorage.setItem(AUSER_KEY, a.user_id);
  ME = a;
  trace("切换演示身份", a.name + "（" + roleOf(a).name + "）", isSuper() ? "超级管理员模拟身份 · 痕迹记录人随之变更" : "重新登录");
  saveS(); render();
  toast("当前身份：" + a.name + " · " + roleOf(a).name);
}

function adminLogin(account, pwd) {
  const a = (S.accounts || []).find(x => x.account === account || x.phone === account);
  if (!a) return "账号不存在";
  if (a.pwd !== pwd) return "密码不正确（演示密码 123456）";
  if (a.status === "待审核") return "账号待审核：请等待队务干事审核通过";
  if (a.status === "停用") return "账号已停用，请联系超级管理员";
  localStorage.setItem(AUSER_KEY, a.user_id);
  a.last_login = nowStr();
  trace("后台登录", a.name + "（" + a.account + "）", "角色 " + roleOf(a).name);
  saveS();
  ME = a;
  return "";
}

function adminLogout() {
  trace("后台退出", ME ? ME.name : "—", "会话结束");
  saveS();
  localStorage.removeItem(AUSER_KEY);
  ME = null;
  showGate();
}

function setDemoDate(v) {
  S.demoDate = v || null;
  trace("切换演示日期", v || "系统当日", "SRS 5.5：模拟日期切换须明确标注");
  saveS(); render();
  toast("演示日期 → " + (v || "系统当日") + "（已标注并留痕）");
}

/* ============================================================
   v1.2 新增：后台登录门禁（黑白纸 · 橙线）
   ============================================================ */
function showGate() { document.body.classList.add("gate"); renderGate(); }
function hideGate() { document.body.classList.remove("gate"); }
function paintWho() {
  const sel = document.getElementById("whosel");
  if (!sel) return;
  const accs = (S.accounts || []).filter(a => a.status === "启用");
  sel.innerHTML = accs.map(a => '<option value="' + a.user_id + '"' + (ME && a.user_id === ME.user_id ? " selected" : "") + ">" +
    esc(a.name) + " · " + esc(roleOf(a).name) + "</option>").join("");
  sel.disabled = !isSuper();
  sel.title = isSuper() ? "超级管理员可切换演示身份（痕迹记录人随之变更）" : "仅超级管理员可切换身份";
  const chip = document.getElementById("whochip");
  if (chip) chip.innerHTML = '<span class="wav">' + esc((ME ? ME.name : "?").slice(0, 1)) + "</span>" +
    '<span class="wnm">' + esc(ME ? ME.name : "未登录") + "<small>" + esc(myRole().name) + " · " + esc(ME ? ME.user_id : "—") + "</small></span>";
}
function renderGate() {
  const g = document.getElementById("gate");
  if (!g) return;
  const demoBtns = "";
  g.innerHTML =
    '<div class="gwrap">' +
    '<div class="gside">' +
    '<div class="gbrand"><span class="gm">救</span><div><b>救援机构 AI 工作台</b><span>ADMIN CONSOLE</span></div></div>' +
    '<div class="ghero"><h1>后台管理<br><em>黑白分明 · 权限到人</em></h1>' +
    '<p>账号、角色、备份与审计痕迹的统一管理入口。所有写操作自动留痕，痕迹只追加不可改删。</p>' +
    '<div class="gfeats"><div><i>01</i><div><b>账号与审核</b><span>注册审核 / 启停 / 角色分配 / 重置密码</span></div></div>' +
    '<div><i>02</i><div><b>角色与权限</b><span>6 角色 × 13 模块 × 4 等级的权限矩阵</span></div></div>' +
    '<div><i>03</i><div><b>同源双端</b><span>与前台原型共用一份数据，审核结果实时可见</span></div></div></div></div>' +
    '<div class="gfoot">云端已接入 · 全队共享一份队务数据 · <b>v3.0</b></div>' +
    "</div>" +
    '<div class="gpanel"><div class="gcard">' +
    '<div class="gttl">管理员登录</div><div class="gsub">手机号 + 密码登录；需具备后台管理权限的角色</div>' +
    '<div class="gfld"><label>手机号</label><input id="g_acc" inputmode="numeric" maxlength="11" placeholder="11 位手机号" onkeydown="if(event.key===&quot;Enter&quot;)gateLogin()"></div>' +
    '<div class="gfld"><label>密码</label><input id="g_pwd" type="password" placeholder="账号密码" onkeydown="if(event.key===&quot;Enter&quot;)gateLogin()"></div>' +
    '<div class="gmsg" id="g_msg"></div>' +
    '<button class="gbtn" onclick="gateLogin()">登 录</button>' +
    '<div class="gnote">还没有账号？请在前台「注册入队」提交申请，由队务干事在此审核并分配角色；账号与前台通用。</div>' +
    "</div></div></div>";
}
function gateErr(m) { const e = document.getElementById("g_msg"); if (e) { e.textContent = m; e.classList.add("on"); } }
/* v3.0：后台登录改走云端认证（与前台同一套手机号 + 密码） */
async function gateLogin() {
  const acc = (document.getElementById("g_acc").value || "").trim();
  const pwd = (document.getElementById("g_pwd").value || "").trim();
  if (!acc || !pwd) return gateErr("请填写手机号与密码");
  if (!/^1[3-9]\d{9}$/.test(acc)) return gateErr("请输入 11 位手机号（后台账号即手机号）");
  const c = cloudInit();
  if (!c) return gateErr(CLOUD_ERR || "云服务未加载，请联网后刷新");
  gateErr("正在登录…");
  const { data, error } = await c.auth.signInWithPassword({ phone: acc, password: pwd });
  if (error) return gateErr(cloudMsg(error));
  try {
    const a = await cloudAdopt(data.user);
    if (a.status !== "启用") return gateErr("账号状态：" + a.status + "，等待队务干事审核");
    ME = a;
    localStorage.setItem(AUSER_KEY, a.user_id);
    if (!canEnterAdminAny()) { ME = null; localStorage.removeItem(AUSER_KEY); return gateErr("该账号没有后台管理权限，请联系超级管理员"); }
    trace("后台登录", a.name + "（" + (a.phone || "云端账号") + "）", "角色 " + roleOf(a).name);
    saveS();
    startApp();
    toast("欢迎，" + ME.name + " · " + myRole().name);
  } catch (e) {
    gateErr("加载云端数据失败：" + cloudMsg(e));
  }
}
function gateQuick(acc) {
  const a = (S.accounts || []).find(x => x.account === acc);
  if (!a) return gateErr("演示账号不存在");
  if (a.status !== "启用") return gateErr("该账号当前状态为「" + a.status + "」");
  const err = adminLogin(a.account, a.pwd);
  if (err) return gateErr(err);
  startApp();
  toast("欢迎，" + ME.name + " · " + myRole().name);
}
