const $ = id => document.getElementById(id);
const node = (tag, text, className = "") => {
  const item = document.createElement(tag);
  item.textContent = text;
  item.className = className;
  return item;
};
const roles = {
  creator: "مالک گروه", administrator: "مدیر", member: "عضو عادی", restricted: "عضو محدودشده",
  left: "خارج شد", kicked: "حذف شد", unknown: "در انتظار شناسایی", unavailable: "دسترسی ممکن نیست",
};
const actions = { delete:"حذف پیام فعلی", mute:"بی‌صداکردن به مدت ۱ ساعت", ban:"مسدودکردن فرستنده" };
export const groupName = g => g.title || "گروه " + g.chat_id;

export function choice(value, name, checked, detail) {
  const label = node("label", "", "choice");
  const input = node("input", "");
  input.type = "checkbox";
  input.value = value;
  input.checked = Boolean(checked);
  const title = node("span", name);
  title.append(node("small", detail));
  label.append(input, title);
  return label;
}

export function groupPanel({ api, action, notice, canLeave, show, markDirty, access, revealSelection }) {
  let state, group, mode, scanning = false;
  const selected = () => Array.from($("speakers").querySelectorAll("input:checked"), el => el.value);
  const membership = bot => state.memberships.find(b => b.chat_id === group.chat_id && b.bot_id === bot);
  const participates = (m, g) => m.shared_groups.includes(String(g.chat_id));
  const currentMode = g => g.turns ? "auto" : state.muses.some(m => participates(m, g)) ? "context" : "solo";
  const checkedActions = () => Array.from($("guardActions").querySelectorAll("input:checked"), el => el.value);

  function view(name) {
    for (const tab of $("groupTabs").children) tab.setAttribute("aria-pressed", String(tab.dataset.view === name));
    for (const section of document.querySelectorAll("[data-group]")) section.hidden = section.dataset.group !== name;
    if (name === "guard") loadLog();
  }
  for (const tab of $("groupTabs").children) tab.onclick = () => view(tab.dataset.view);
  $("editRules").onclick = () => { view("rules"); $("groupRules").focus(); };
  $("groupPrompt").oninput = $("groupRules").oninput = markDirty;
  $("ruleTemplate").onclick = () => {
    if ($("groupRules").value && !confirm("قوانین فعلی گروه جایگزین شوند؟")) return;
    $("groupRules").value = "بحث عادی و اشتراک‌گذاری پیوندهای مرتبط مجاز است. تبلیغات آشکار سفارش‌سازی جعلی و قمار را می‌توان حذف کرد. کسی را فقط به دلیل داشتن پیوند در پیام، نقل تبلیغ یا گزارش دیگران مجازات نکنید. در موارد نامطمئن، تصمیم را به انسان بسپارید.";
    markDirty();
  };

  async function loadLog() {
    const log = $("modLog");
    const loading = node("p", "در حال خواندن عملیات اخیر…");
    log.replaceChildren(loading);
    $("loadLog").disabled = true;
    let entries;
    try {
      const result = await api("moderation-log", { chat_id: group.chat_id });
      entries = result.entries;
    } catch (error) {
      loading.className = "error";
      loading.textContent = "بارگذاری سوابق ناموفق بود؛ لطفاً تازه‌سازی کنید و دوباره تلاش کنید." + error.message;
      return;
    } finally {
      if (loading.isConnected) $("loadLog").disabled = false;
    }
    if (!loading.isConnected) return;
    const statuses = { success:"اجرا شد", failed:"اجرا ناموفق بود", unknown:"نتیجه تأیید نشده است" };
    log.replaceChildren(...entries.map(item => {
      const line = node("article", "");
      line.append(node("b", [item.muse_name, actions[item.action], statuses[item.outcome]].join(" · ")),
        node("small", [new Date(item.created*1000).toLocaleString("zh-CN"), "کاربر هدف " + item.user_id,
          item.actor_id && "دستوردهنده " + item.actor_id, (item.actor_id ? "دستور " : "پیام ") + item.message_id,
          item.target_message_id && "پیام هدف " + item.target_message_id].filter(Boolean).join(" · ")),
        node("p", item.reason));
      return line;
    }));
    if (!entries.length) log.append(node("p", "این گروه هنوز سابقهٔ عملیاتی ندارد."));
  }
  $("loadLog").onclick = loadLog;

  function renderActions(active) {
    const muse = state.muses.find(m => m.id === $("moderator").value);
    $("guardOptions").hidden = !muse;
    $("guardActions").replaceChildren();
    if (!muse) { $("banWarning").hidden = true; return; }
    const rights = membership(muse.bot_id);
    for (const [key, name] of Object.entries(actions)) {
      const missing = key === "delete" ? !rights?.can_delete && "دسترسی حذف پیام لازم است" :
        key === "mute" && group.chat_type !== "supergroup" ? "فقط در سوپرگروه پشتیبانی می‌شود" :
        !rights?.can_restrict && "دسترسی محدودکردن اعضا لازم است";
      const label = choice(key, name, !missing && active.includes(key), missing || "دسترسی Telegram دریافت شد");
      label.querySelector("input").disabled = Boolean(missing);
      $("guardActions").append(label);
    }
    $("banWarning").hidden = !checkedActions().includes("ban");
  }
  function renderGuard(id, active) {
    const full = mode !== "solo" && $("reading").value === "all";
    const select = $("moderator");
    select.replaceChildren(new Option("خاموش‌کردن مدیریت هوشمند گروه", ""));
    const ids = selected();
    for (const m of state.muses) {
      const info = membership(m.bot_id);
      const reason = !full ? "همهٔ پیام‌های گروه فعال نشده است" : !ids.includes(m.id) ? "در این گروه شرکت نکرده است" :
        !info?.can_send || !info.read_all || !(info.can_delete || info.can_restrict) ? "دسترسی مدیریت وجود ندارد" : "";
      const bot = state.channels.find(c => c.id === m.bot_id);
      const option = new Option(m.name + " · @" + bot.username + (reason ? " · " + reason : ""), m.id);
      option.disabled = Boolean(reason);
      select.add(option);
    }
    select.value = id || "";
    $("guardHint").textContent = !full ? "لطفاً ابتدا در «پاسخ‌گویی و دسترسی‌ها» پاسخ‌گویی آزاد یا بحث خودکار را انتخاب و همهٔ پیام‌های گروه را فعال کنید." :
      "لطفاً مدیری را انتخاب کنید که در این گروه شرکت کرده است. پس از اعطای دسترسی، دسترسی‌ها را تازه کنید و شرایط رسیدگی را در «پرامپت و قوانین گروه» بنویسید.";
    renderActions(active);
  }
  $("moderator").onchange = () => { renderActions([]); markDirty(); };
  $("guardActions").onchange = () => { $("banWarning").hidden = !checkedActions().includes("ban"); markDirty(); };

  function preview() {
    const ids = selected();
    const members = state.muses.filter(m => ids.includes(m.id));
    $("participants").hidden = mode === "solo";
    $("discussion").hidden = mode !== "auto";
    const full = $("reading").value === "all";
    $("readInfo").textContent = full
      ? "دست‌کم یک ربات باید مدیر باشد، یا حالت حریم خصوصی خاموش شده و ربات دوباره وارد گروه شده باشد. ۲۰ پیام اخیر مجاز برای خواندن در همان موضوع به‌عنوان زمینه نگه داشته می‌شود و حداکثر تا ۶ ساعت به عقب نگاه می‌شود. پیام‌های عادی هم دستیار را فعال می‌کنند و او می‌تواند انتخاب کند پیام ندهد. ربات‌های خارج از پل هم به تحویل پیامشان توسط Telegram نیاز دارند."
      : "فقط وقتی ربات نام برده شود یا به آن پاسخ داده شود فعال می‌شود. گفت‌وگوی روزمرهٔ دیگر اعضا به زمینه افزوده نمی‌شود.";
    for (const button of $("modes").children) button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
    $("sequence").replaceChildren();
    if (mode === "auto" && members.length >= 2) {
      for (let i = 0; i < Number($("turns").value); i++) {
        if (i) $("sequence").append(node("span", "→"));
        $("sequence").append(node("b", members[i % members.length].name));
      }
    }
    let hint = "در گروه همچنان لازم است کاربر @ کند یا به ربات پاسخ دهد.";
    if (mode !== "solo" && members.length < (mode === "auto" ? 2 : 1)) hint = mode === "auto" ? "لطفاً دست‌کم دو دستیار انتخاب کنید." : "لطفاً دستیارهای شرکت‌کننده را انتخاب کنید.";
    else if (mode !== "solo" && full && !members.some(m => membership(m.bot_id)?.read_all && membership(m.bot_id)?.can_send)) hint = "هنوز هیچ شرکت‌کننده‌ای نمی‌تواند پیام‌های عادی گروه را بخواند و پیام بدهد؛ لطفاً پس از اعطای دسترسی، دسترسی‌ها را تازه کنید.";
    else if (mode === "auto" && members.some(m => !membership(m.bot_id)?.can_send)) hint = "ابتدا دسترسی‌ها را تازه کنید و مطمئن شوید همهٔ شرکت‌کنندگان می‌توانند پیام بدهند.";
    else if (mode !== "solo" && full) hint = "نیازی به @ نیست؛ پیام‌های عادی هم سهمیهٔ Muse مصرف می‌کنند.";
    if (group.turns || group.full_chat) hint += " با ذخیره، وظایف پاسخ‌گوییِ ارسال‌نشده لغو می‌شوند.";
    $("groupHint").textContent = hint;
    renderGuard($("moderator").value, checkedActions());
  }

  function renderRights() {
    $("botRights").replaceChildren();
    for (const bot of state.channels) {
      const info = membership(bot.id);
      const row = node("div", "", "rightRow");
      const title = node("b", "@" + bot.username);
      title.append(node("small", roles[info?.status] || "عضویت در گروه تأیید نشده است"));
      const tags = node("div", "", "tags");
      if (info?.can_send != null && !["left", "kicked"].includes(info.status)) {
        for (const [key, yes, no] of [["can_send","می‌تواند پیام بدهد","بی‌صداکردن"],["can_photo","تصویر","ممنوعیت تصویر"],
          ["can_document","سند","ممنوعیت سند"],["read_all","می‌تواند پیام‌های عادی گروه را بخواند","حالت حریم خصوصی"]]) {
          tags.append(node("span", info[key] ? yes : no, info[key] ? "allowed" : ""));
        }
        if (info.can_delete) tags.append(node("span", "می‌تواند پیام حذف کند", "allowed"));
        if (info.can_restrict) tags.append(node("span", "می‌تواند اعضا را محدود کند", "allowed"));
      } else tags.append(node("small", info?.status === "unavailable" ? "لطفاً هویت عضو را بررسی کنید" : "هنوز داده‌ای دربارهٔ دسترسی‌ها وجود ندارد"));
      row.append(title, tags, node("small", info?.checked ? new Date(info.checked * 1000).toLocaleString("zh-CN",
        { month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit" }) : "در انتظار تازه‌سازی"));
      $("botRights").append(row);
    }
    if (!state.channels.length) $("botRights").textContent = "لطفاً ابتدا ربات Telegram را متصل کنید.";
  }

  function renderMembers() {
    $("speakers").replaceChildren();
    for (const m of state.muses) {
      const bot = state.channels.find(c => c.id === m.bot_id);
      const unavailable = !m.enabled ? "متوقف شده است" : m.groups_mode === "off" ? "گروه خاموش است" :
        m.groups.length && !m.groups.includes(String(group.chat_id)) ? "این گروه باز نشده است" : "";
      const label = choice(m.id, m.name, !unavailable && participates(m, group),
        "@" + bot.username + " · " + (unavailable || (m.groups_mode === "list" ? "فقط فهرست مجاز" : "در همهٔ گروه‌ها قابل استفاده است")));
      label.querySelector("input").disabled = Boolean(unavailable);
      const row = node("div", "", "member");
      row.append(label);
      if (unavailable) {
        const link = node("button", "تنظیم دسترسی", "link");
        link.onclick = () => access(m);
        row.append(link);
      }
      $("speakers").append(row);
    }
    if (!state.muses.length) $("speakers").textContent = "لطفاً ابتدا Muse بسازید.";
  }

  function open(g) {
    const hadFocus = $("chatList").contains(document.activeElement);
    group = g;
    show(state);
    $("chatCount").textContent = state.groups.length;
    $("chatList").replaceChildren(...state.groups.map(item => {
      const button = node("button", "");
      const title = node("span", groupName(item));
      const summary = { solo:"پاسخ مستقل", context:item.full_chat ? "پاسخ‌گویی آزاد" : "مشاهدهٔ پاسخ‌های یکدیگر", auto:"بحث خودکار" }[currentMode(item)];
      title.append(node("small", summary + (item.moderator_id ? " · مدیر گروه تعیین شده" : "")));
      button.append(title);
      button.setAttribute("aria-current", String(item === g));
      button.onclick = () => { if (!scanning && item !== group && canLeave()) open(item); };
      return button;
    }));
    revealSelection($("chatList"), hadFocus);
    $("emptyGroups").hidden = Boolean(g);
    $("groupDetail").hidden = $("saveGroup").hidden = !g;
    $("findHelp").open = !g;
    $("scanCommands").replaceChildren(...state.channels.filter(c => c.connected).map(c => {
      const command = "/muse_scan@" + c.username;
      const button = node("button", command);
      button.onclick = async () => {
        try { await navigator.clipboard.writeText(command); notice("دستور کپی شد"); }
        catch { notice("لطفاً دستور را دستی کپی کنید"); }
      };
      return button;
    }));
    if (!g) return;
    $("chatTitle").textContent = groupName(g);
    $("chatId").textContent = (g.chat_type === "supergroup" ? "سوپرگروه" : "گروه") + " · ID " + g.chat_id;
    $("groupPrompt").value = g.prompt || "";
    $("groupRules").value = g.rules || "";
    $("modLog").replaceChildren();
    $("turns").value = g.turns || 3;
    mode = currentMode(g);
    $("reading").value = g.full_chat || mode === "solo" ? "all" : "direct";
    renderRights();
    renderMembers();
    preview();
    renderGuard(g.moderator_id, g.actions || []);
    if (!$("guard").hidden) loadLog();
  }

  async function reload(id) {
    state = await api("state");
    open(state.groups.find(g => g.chat_id === id) || state.groups[0]);
  }
  action("myGroups", async () => {
    if (!$("groupPage").hidden || !canLeave()) return;
    await reload(group?.chat_id);
  });
  for (const button of $("modes").children) button.onclick = () => {
    if (mode === button.dataset.mode) return;
    mode = button.dataset.mode;
    markDirty();
    preview();
  };
  $("speakers").onchange = $("turns").onchange = $("reading").onchange = () => { markDirty(); preview(); };

  async function scan(id) {
    if (scanning || !canLeave()) return;
    scanning = true;
    const status = $("scanStatus");
    status.hidden = false;
    status.textContent = "در حال بررسی ربات‌های متصل…";
    const locked = ["groupDetail","manualGroup","myMuses","bots","scan","startScan"];
    for (const key of locked) $(key).inert = true;
    try {
      const latest = await api("state");
      const bots = latest.channels.filter(c => c.connected);
      if (!bots.length) { status.textContent = "لطفاً ابتدا ربات Telegram را متصل کنید."; return; }
      const ids = id ? [id] : latest.groups.map(g => g.chat_id);
      let done = 0, failures = 0;
      const found = new Set();
      await Promise.all(bots.map(async bot => {
        if (!id) {
          try { await api("scan", { bot_id: bot.id }); }
          catch { failures++; }
        }
        for (const chat_id of ids) {
          try {
            const result = await api("probe", { chat_id, bot_id: bot.id });
            if (result.found) found.add(chat_id);
          } catch { failures++; }
          status.textContent = "در حال بررسی دسترسی‌های ربات · " + (++done) + " / " + (bots.length * ids.length);
        }
      }));
      await reload(id ?? group?.chat_id);
      status.textContent = (ids.length ? "عضویت تأیید شد در " + found.size + " گروه." : "هنوز سابقه‌ای از گروه وجود ندارد؛ لطفاً دستور شناسایی زیر را در گروه ارسال کنید.") +
        (failures ? "دارای " + failures + " بررسی ناموفق بود؛ اتصال ربات را بررسی کنید و دوباره تلاش کنید." : "");
    } catch (error) {
      status.textContent = "شناسایی گروه کامل نشد؛ لطفاً دوباره شناسایی کنید.";
      throw error;
    } finally {
      for (const key of locked) $(key).inert = false;
      scanning = false;
    }
  }
  action("scan", () => scan());
  action("startScan", () => scan());
  action("refreshGroup", () => scan(group.chat_id));
  action("manualGroup", () => scan(Number($("manualId").value)), "submit");

  action("saveGroup", async () => {
    const participants = mode === "solo" ? [] : selected();
    if (mode !== "solo" && participants.length < (mode === "auto" ? 2 : 1)) {
      view("chat");
      const next = $("speakers").querySelector("input:enabled:not(:checked),button");
      (next || $("reading")).focus();
      throw new Error(participants.length ? "بحث به دست‌کم دو دستیار نیاز دارد" : "لطفاً دستیارهای شرکت‌کننده را انتخاب کنید");
    }
    const turns = mode === "auto" ? Number($("turns").value) : 0;
    const full_chat = mode !== "solo" && $("reading").value === "all";
    const prompt = $("groupPrompt").value, rules = $("groupRules").value;
    const moderator_id = $("moderator").value || null;
    const actions = checkedActions();
    if (moderator_id && (!full_chat || !participants.includes(moderator_id))) {
      view("guard");
      $("moderator").focus();
      throw new Error("دستیار کشیک باید در همهٔ پیام‌های گروه شرکت کند؛ شرکت‌کنندگان را تنظیم کنید یا مدیریت هوشمند گروه را خاموش کنید");
    }
    if (moderator_id && !rules.trim()) {
      $("editRules").click();
      throw new Error("لطفاً ابتدا قوانین گروه و شیوهٔ رسیدگی را روشن بنویسید");
    }
    if (moderator_id && !actions.length) {
      view("guard");
      ($("guardActions").querySelector("input:enabled") || $("moderator")).focus();
      throw new Error("لطفاً اقدام مدیر گروه را انتخاب کنید یا مدیریت هوشمند گروه را خاموش کنید");
    }
    if (actions.includes("ban") && (moderator_id !== group.moderator_id || !group.actions.includes("ban")) &&
        !confirm("به این Muse اجازه می‌دهید فرستنده را به‌طور خودکار مسدود کند؟ در سوپرگروه، پیام‌های قبلی آن عضو هم‌زمان پاک می‌شوند و قابل بازیابی نیستند.")) return;
    await api("group", { chat_id: group.chat_id, turns, participants, full_chat, prompt, rules, moderator_id, actions });
    await reload(group.chat_id);
    notice("تنظیمات گروه ذخیره شد");
  });
  $("applyGroup").onclick = () => $("saveGroup").click();
}
