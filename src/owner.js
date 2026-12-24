import { telegram } from "./telegram.js";
import { checkTarget, executeAction } from "./moderation.js";

export function ownerRevision(m, bot) {
  if (!bot.owner_id || m.from?.id !== bot.owner_id || m.from.is_bot || m.sender_chat ||
      m.forward_origin || m.via_bot || m.sender_business_bot || m.is_automatic_forward) return null;
  return bot.revision;
}

// Match the entire command. Never infer a target from names, quotes or chat history.
function parseCommand(text) {
  const slash = text.match(/^\/(ban|mute|delete)(?:@(\w+))?(?:\s+([1-9]\d{0,15}))?$/i);
  if (slash) return { action: slash[1].toLowerCase(), bot: slash[2], id: Number(slash[3]) || null };
  const persian = text.match(/^(?:@(\w+)[\s،,]+)?(?:لطفاً|لطفا)?\s*(?:این پیام|او|این کاربر)?\s*(مسدود کن|بی‌صدا کن|حذف کن)(?:\s+(این پیام|او|این کاربر))?[.!؟]?$/);
  if (!persian) return null;
  const target = persian[3];
  const action = { "مسدود کن": "ban", "بی‌صدا کن": "mute", "حذف کن": "delete" }[persian[2]];
  if (target && (action === "delete") !== (target === "این پیام")) return null;
  return { action, bot: persian[1] };
}

async function reply(env, m, text) {
  await telegram(env, "sendMessage", {
    chat_id: m.chat.id, message_thread_id: m.is_topic_message ? m.message_thread_id : undefined,
    reply_parameters: { message_id: m.message_id, allow_sending_without_reply: true }, text,
  });
  return true;
}

export async function ownerCommand(env, m, bot, revision) {
  if (!m.text || !m.from || m.from.is_bot || m.sender_chat) return false;
  const text = m.text.trim();
  if (m.chat.type === "private" && text === "/muse_id") {
    return reply(env, m, "شناسه کاربری Telegram تو: " + m.from.id +
      (revision == null ? "، در حال حاضر دسترسی دستور سراسری را ندارد." : "، به‌عنوان حساب با بالاترین سطح دسترسی سراسری متصل شد."));
  }
  if (revision == null || !["group", "supergroup"].includes(m.chat.type)) return false;
  const command = parseCommand(text);
  if (!command) return false;
  if (command.bot && command.bot.toLowerCase() !== bot.username) return true;
  if (m.date < Date.now() / 1000 - 600) return true;

  const { action, id } = command;
  const target = m.reply_to_message;
  const user_id = id ?? target?.from?.id;
  const chat_id = m.chat.id;
  if (id && (target || m.external_reply || action === "delete")) {
    return reply(env, m, "لطفاً فقط یک روش برای مشخص کردن هدف انتخاب کن. برای حذف پیام باید مستقیماً به همان پیام پاسخ بدهی.");
  }
  if (!Number.isSafeInteger(user_id) || user_id <= 0 || user_id === m.from.id ||
      (!id && (!target?.message_id || target.sender_chat || target.from.is_bot ||
        (target.chat && target.chat.id !== chat_id)))) {
    return reply(env, m, "لطفاً مستقیماً به پیام یک عضو عادی این گروه پاسخ بده و سپس /ban، /mute یا /delete را بفرست.");
  }
  if (action === "mute" && m.chat.type !== "supergroup") return reply(env, m, "فقط سوپرگروه‌ها از بی‌صدا کردن پشتیبانی می‌کنند.");
  try {
    await checkTarget(env, { chat_id, bot_id: bot.id, type: m.chat.type }, action, user_id);
  } catch (error) {
    const messages = {
      missing_admin_right: "ربات دسترسی مدیر گروه مربوطه را ندارد.",
      protected_member: "فقط می‌توان با اعضای عادی برخورد کرد؛ نمی‌توان با مالک گروه، مدیران، ربات‌ها یا اعضای محدودشده برخورد کرد.",
    };
    return reply(env, m, messages[error.message] || "امکان تأیید دسترسی‌های گروه یا عضو هدف وجود نداشت؛ اجرا نشد.");
  }

  // One reservation per command across all bots, conditional on the same owner binding.
  const message_id = target?.message_id ?? null;
  const reserved = await env.DB.prepare(`INSERT INTO moderation_log
    (chat_id,message_id,user_id,muse_name,action,reason,actor_id,target_message_id)
    SELECT ?,?,?,?,?, 'دستور مستقیم حساب سراسری',owner_id,? FROM bridge_settings WHERE owner_id=? AND revision=?
    ON CONFLICT(chat_id,message_id) DO NOTHING`)
    .bind(chat_id, m.message_id, user_id, "@" + bot.username, action, message_id, m.from.id, revision).run();
  if (!reserved.meta.changes) return true;
  const result = await executeAction(env, { chat_id, message_id, user_id, action, log_id: m.message_id });
  const success = { delete: "پیام هدف حذف شد.", ban: "عضو هدف مسدود شد.", mute: "عضو هدف به مدت 1 ساعت بی‌صدا شد." };
  return reply(env, m, { success: success[action], failed: "تلگرام عملیات را رد کرد.", unknown: "نتیجه تأیید نشده است؛ لطفاً در گروه بررسی کن." }[result]);
}
