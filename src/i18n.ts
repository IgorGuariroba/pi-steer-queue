import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/** Languages the queue hints are translated into. */
export type Language = "en" | "zh-CN";

/** Configurable language setting: a concrete language or "auto" (follow the system locale). */
export type LanguageSetting = Language | "auto";

/** Status-line strings shown inside the queue box, one per queue state. */
export interface HintTable {
	/** Shown while an instruction is selected for editing. */
	editing: string;
	/** Shown after an interrupt was requested but the run has not settled yet. */
	interrupting: string;
	/** Shown when the queue is paused after a user abort. */
	paused: string;
	/** Shown while the head instruction is queued and a run is active. */
	steer: string;
	/** Shown while the head instruction is marked steering and a run is active. */
	interrupt: string;
}

export const HINTS: Record<Language, HintTable> = {
	en: {
		editing: "editing · enter done · ↑↓ switch · esc cancel edit",
		interrupting: "command stopping · esc cancel send (command keeps stopping)",
		paused: "enter send now · ↑ select/edit · esc cancel message",
		steer: "enter steer · ↑ edit · esc cancel message",
		interrupt: "enter interrupt and send · ↑ edit · esc cancel message",
	},
	"zh-CN": {
		editing: "编辑中 · Enter 保存 · ↑↓ 切换 · Esc 取消编辑",
		interrupting: "命令正在停止 · Esc 撤回待发指令 (命令仍会停止)",
		paused: "Enter 立即发送 · ↑ 选择/编辑 · Esc 取消首条",
		steer: "Enter 标记为 steer · ↑ 编辑 · Esc 取消首条",
		interrupt: "Enter 中断并发送 · ↑ 编辑 · Esc 取消首条",
	},
};

/** Default config file location: `~/.pi/agent/extensions/steer-queue/config.json`. */
export function defaultConfigPath(): string {
	return path.join(os.homedir(), ".pi", "agent", "extensions", "steer-queue", "config.json");
}

/** Best-effort system locale detection; anything non-Chinese resolves to English. */
export function detectLocaleLanguage(): Language {
	const candidates = [
		process.env.LC_ALL,
		process.env.LC_MESSAGES,
		process.env.LANG,
		Intl.DateTimeFormat().resolvedOptions().locale,
	];
	for (const candidate of candidates) {
		if (candidate?.toLowerCase().startsWith("zh")) return "zh-CN";
	}
	return "en";
}

/** Normalizes a configured value; returns undefined for unknown settings. */
export function normalizeLanguageSetting(value: unknown): LanguageSetting | undefined {
	if (value === "auto" || value === "en" || value === "zh-CN") return value;
	if (typeof value === "string") {
		const lowered = value.trim().toLowerCase();
		if (lowered === "zh" || lowered === "zh-cn" || lowered === "zh-hans") return "zh-CN";
		if (lowered === "en" || lowered === "en-us") return "en";
	}
	return undefined;
}

/** Resolves "auto" against the detected locale; concrete settings pass through. */
export function resolveLanguage(setting: LanguageSetting): Language {
	return setting === "auto" ? detectLocaleLanguage() : setting;
}

/**
 * Reads the `language` field from the config file.
 *
 * @returns The normalized setting, or undefined when the file is missing, unreadable, or invalid.
 */
export function loadLanguageSetting(configPath: string = defaultConfigPath()): LanguageSetting | undefined {
	try {
		const raw = JSON.parse(fs.readFileSync(configPath, "utf8")) as { language?: unknown };
		return normalizeLanguageSetting(raw.language);
	} catch {
		return undefined;
	}
}

/**
 * Resolves the active language: config file first, then `PI_STEER_QUEUE_LANG`, then English.
 *
 * @param env Environment variables; defaults to `process.env`.
 * @param configPath Config file location; defaults to `defaultConfigPath()`.
 */
export function resolveActiveLanguage(
	env: NodeJS.ProcessEnv = process.env,
	configPath: string = defaultConfigPath(),
): Language {
	const setting = loadLanguageSetting(configPath) ?? normalizeLanguageSetting(env.PI_STEER_QUEUE_LANG);
	return resolveLanguage(setting ?? "en");
}
