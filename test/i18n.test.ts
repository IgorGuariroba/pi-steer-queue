import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
	HINTS,
	detectLocaleLanguage,
	loadLanguageSetting,
	normalizeLanguageSetting,
	resolveActiveLanguage,
	resolveLanguage,
} from "../src/i18n.ts";
import { SteerQueue } from "../src/steer-queue.ts";

describe("hint languages", () => {
	it("defaults the queue to English hints", () => {
		const q = new SteerQueue();
		q.submit({ text: "x" });

		expect(q.view()?.hint).toBe(HINTS.en.steer);
	});

	it("renders Chinese hints when configured", () => {
		const q = new SteerQueue(HINTS["zh-CN"]);
		q.submit({ text: "x" });

		expect(q.view()?.hint).toBe("Enter 标记为 steer · ↑ 编辑 · Esc 取消首条");
		q.selectPrevious();
		expect(q.view()?.hint).toBe(HINTS["zh-CN"].editing);
	});

	it("keeps every language table structurally complete", () => {
		const keys = Object.keys(HINTS.en).sort();
		for (const table of Object.values(HINTS)) {
			expect(Object.keys(table).sort()).toEqual(keys);
			for (const value of Object.values(table)) expect(value.length).toBeGreaterThan(0);
		}
	});
});

describe("language resolution", () => {
	it("normalizes configured values", () => {
		expect(normalizeLanguageSetting("en")).toBe("en");
		expect(normalizeLanguageSetting("zh-CN")).toBe("zh-CN");
		expect(normalizeLanguageSetting("ZH")).toBe("zh-CN");
		expect(normalizeLanguageSetting("auto")).toBe("auto");
		expect(normalizeLanguageSetting("fr")).toBeUndefined();
		expect(normalizeLanguageSetting(42)).toBeUndefined();
	});

	it("resolves auto against the detected locale and passes concrete settings through", () => {
		expect(resolveLanguage("auto")).toBe(detectLocaleLanguage());
		expect(resolveLanguage("zh-CN")).toBe("zh-CN");
		expect(resolveLanguage("en")).toBe("en");
	});

	it("reads the language from a config file", () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "steer-queue-lang-"));
		const file = path.join(dir, "config.json");
		fs.writeFileSync(file, JSON.stringify({ language: "zh-CN" }));
		expect(loadLanguageSetting(file)).toBe("zh-CN");

		fs.writeFileSync(file, JSON.stringify({ language: "nope" }));
		expect(loadLanguageSetting(file)).toBeUndefined();
		expect(loadLanguageSetting(path.join(dir, "missing.json"))).toBeUndefined();
	});

	it("prefers the config file, then the environment, then English", () => {
		const missing = path.join(os.tmpdir(), "steer-queue-lang-missing.json");
		expect(resolveActiveLanguage({}, missing)).toBe("en");
		expect(resolveActiveLanguage({ PI_STEER_QUEUE_LANG: "zh-CN" }, missing)).toBe("zh-CN");

		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "steer-queue-lang-"));
		const file = path.join(dir, "config.json");
		fs.writeFileSync(file, JSON.stringify({ language: "auto" }));
		expect(resolveActiveLanguage({ PI_STEER_QUEUE_LANG: "zh-CN" }, file)).toBe(detectLocaleLanguage());
	});
});
