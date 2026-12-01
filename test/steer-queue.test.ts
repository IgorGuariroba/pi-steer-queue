import { describe, expect, it } from "vitest";
import { SteerQueue } from "../src/steer-queue.ts";

describe("steer queue", () => {
	it("a message submitted during a run becomes a queued pending instruction", () => {
		const q = new SteerQueue();
		q.submit({ text: "meu mr está aprovado?" });

		expect(q.view()).toEqual({
			items: [{ text: "meu mr está aprovado?", state: "queued", selected: false }],
			hint: "enter steer · ↑ edit · esc cancel message",
		});
	});

	it("an empty Enter during a run promotes the first instruction to steering without sending yet", () => {
		const q = new SteerQueue();
		q.submit({ text: "faz X, não Y" });
		q.submit({ text: "depois roda os testes" });

		expect(q.emptyEnter({ running: true })).toEqual([]);
		expect(q.view()).toEqual({
			items: [
				{ text: "faz X, não Y", state: "steering", selected: false },
				{ text: "depois roda os testes", state: "queued", selected: false },
			],
			hint: "enter interrupt and send · ↑ edit · esc cancel message",
		});
	});

	it("a steering instruction is handed to pi at the end of a normal turn and leaves the queue", () => {
		const q = new SteerQueue();
		q.submit({ text: "faz X, não Y" });
		q.submit({ text: "depois roda os testes" });
		q.emptyEnter({ running: true });

		expect(q.turnEnd({ aborted: false })).toEqual([{ type: "handOffSteer", message: { text: "faz X, não Y" } }]);
		expect(q.view()?.items).toEqual([{ text: "depois roda os testes", state: "queued", selected: false }]);
	});

	it("a queued (not steering) instruction is not handed over at turn end", () => {
		const q = new SteerQueue();
		q.submit({ text: "depois roda os testes" });

		expect(q.turnEnd({ aborted: false })).toEqual([]);
		expect(q.view()?.items).toHaveLength(1);
	});

	it("an aborted turn does not hand the steering instruction over", () => {
		const q = new SteerQueue();
		q.submit({ text: "faz X" });
		q.emptyEnter({ running: true });

		expect(q.turnEnd({ aborted: true })).toEqual([]);
		expect(q.view()?.items[0]?.state).toBe("steering");
	});

	it("an empty Enter on a steering instruction interrupts the run and sends it once the run settles", () => {
		const q = new SteerQueue();
		q.submit({ text: "para, muda pra Z" });
		q.submit({ text: "depois roda os testes" });
		q.emptyEnter({ running: true });

		expect(q.emptyEnter({ running: true })).toEqual([{ type: "abort" }]);
		expect(q.turnEnd({ aborted: true })).toEqual([]);
		expect(q.settled({ aborted: true })).toEqual([{ type: "send", message: { text: "para, muda pra Z" } }]);
		expect(q.view()?.items).toEqual([{ text: "depois roda os testes", state: "queued", selected: false }]);
	});

	it("when a run ends normally the first queued instruction is auto-consumed, one per run", () => {
		const q = new SteerQueue();
		q.submit({ text: "primeiro" });
		q.submit({ text: "segundo" });

		expect(q.settled({ aborted: false })).toEqual([{ type: "send", message: { text: "primeiro" } }]);
		expect(q.settled({ aborted: false })).toEqual([{ type: "send", message: { text: "segundo" } }]);
		expect(q.settled({ aborted: false })).toEqual([]);
		expect(q.view()).toBeUndefined();
	});

	it("a user abort pauses the queue: nothing is auto-consumed and Enter on an empty editor sends now", () => {
		const q = new SteerQueue();
		q.submit({ text: "primeiro" });
		q.submit({ text: "segundo" });

		expect(q.settled({ aborted: true })).toEqual([]);
		expect(q.view()?.hint).toBe("enter send now · ↑ select/edit · esc cancel message");
		expect(q.emptyEnter({ running: false })).toEqual([{ type: "send", message: { text: "primeiro" } }]);
		expect(q.view()?.items.map((i) => i.text)).toEqual(["segundo"]);
	});

	it("while a new run is active, a paused queue offers steer again", () => {
		const q = new SteerQueue();
		q.submit({ text: "pendente" });
		q.settled({ aborted: true });
		q.runStarted();

		expect(q.view()?.hint).toBe("enter steer · ↑ edit · esc cancel message");
		expect(q.emptyEnter({ running: true })).toEqual([]);
		expect(q.view()?.items[0]?.state).toBe("steering");
	});

	describe("editing", () => {
		it("edits queued instructions", () => {
			const q = new SteerQueue();
			q.submit({ text: "original" });
			expect(q.selectPrevious()).toBe("original");
			q.saveEdit("updated");
			expect(q.view()?.items).toEqual([{ text: "updated", state: "queued", selected: false }]);
		});

		it("removes an instruction when its edited text is empty", () => {
			const q = new SteerQueue();
			q.submit({ text: "original" });
			q.selectPrevious();
			q.saveEdit("   ");
			expect(q.view()).toBeUndefined();
		});

		it("Esc cancels editing and preserves the original queued instruction", () => {
			const q = new SteerQueue();
			q.submit({ text: "original" });
			q.selectPrevious();
			q.cancelEdit();
			expect(q.view()?.items).toEqual([{ text: "original", state: "queued", selected: false }]);
		});

		it("selects queued and steering instructions for editing", () => {
			const q = new SteerQueue();
			q.submit({ text: "steering" });
			q.submit({ text: "queued" });
			q.emptyEnter({ running: true });
			expect(q.selectPrevious()).toBe("queued");
			expect(q.selectPrevious()).toBe("steering");
			expect(q.view()?.items[0]).toEqual({ text: "steering", state: "steering", selected: true });
		});

		it("saves an edited steering instruction without changing its state", () => {
			const q = new SteerQueue();
			q.submit({ text: "original" });
			q.emptyEnter({ running: true });
			q.selectPrevious();
			expect(q.turnEnd({ aborted: false })).toEqual([]);
			q.saveEdit("updated");
			expect(q.view()?.items).toEqual([{ text: "updated", state: "steering", selected: false }]);
			expect(q.turnEnd({ aborted: false })).toEqual([
				{ type: "handOffSteer", message: { text: "updated" } },
			]);
		});

		it("Esc cancels the edit without removing a steering instruction", () => {
			const q = new SteerQueue();
			q.submit({ text: "original" });
			q.emptyEnter({ running: true });
			q.selectPrevious();
			q.cancelEdit();
			expect(q.view()?.items).toEqual([{ text: "original", state: "steering", selected: false }]);
		});

		it("cancels the first queued or steering instruction without aborting the run", () => {
			for (const steering of [false, true]) {
				const q = new SteerQueue();
				q.submit({ text: "cancel me" });
				if (steering) q.emptyEnter({ running: true });
				expect(q.cancelHead()).toBe(true);
				expect(q.cancelHead()).toBe(false);
				expect(q.view()).toBeUndefined();
			}
		});

		it("cancelling an interrupting instruction does not undo the requested abort", () => {
			const q = new SteerQueue();
			q.submit({ text: "cancel after abort" });
			q.emptyEnter({ running: true });
			q.emptyEnter({ running: true });
			expect(q.cancelHead()).toBe(true);
			expect(q.settled({ aborted: true })).toEqual([]);
			expect(q.view()).toBeUndefined();
		});

		it("switches between queued and steering instructions", () => {
			const q = new SteerQueue();
			q.submit({ text: "steering" });
			q.submit({ text: "second" });
			q.submit({ text: "third" });
			q.emptyEnter({ running: true });
			expect(q.selectPrevious()).toBe("third");
			expect(q.selectPrevious()).toBe("second");
			expect(q.selectPrevious()).toBe("steering");
			expect(q.selectNext()).toBe("second");
			expect(q.selectNext()).toBe("third");
		});

		it("does not allow editing after an interrupt has been requested", () => {
			const q = new SteerQueue();
			q.submit({ text: "steering" });
			q.emptyEnter({ running: true });
			q.emptyEnter({ running: true });
			expect(q.selectPrevious()).toBeUndefined();
			expect(q.isEditing()).toBe(false);
		});

		it("does not auto-consume an instruction while it is being edited", () => {
			const q = new SteerQueue();
			q.submit({ text: "draft" });
			q.selectPrevious();
			expect(q.settled({ aborted: false })).toEqual([]);
			expect(q.saveEdit("final")).toEqual([{ type: "send", message: { text: "final" } }]);
		});
	});

	it("Alt+↑ returns every queued instruction to the editor and keeps the steering one", () => {
		const q = new SteerQueue();
		q.submit({ text: "steer me" });
		q.submit({ text: "dois" });
		q.submit({ text: "três" });
		q.emptyEnter({ running: true });

		expect(q.dequeueAll()).toBe("dois\n\ntrês");
		expect(q.view()?.items.map((i) => i.text)).toEqual(["steer me"]);
	});

	it("attached images travel with the instruction until it is delivered", () => {
		const q = new SteerQueue();
		const image = { type: "image" as const, data: "aGk=", mimeType: "image/png" };
		q.submit({ text: "olha isso", images: [image] });
		q.emptyEnter({ running: true });

		expect(q.turnEnd({ aborted: false })).toEqual([
			{ type: "handOffSteer", message: { text: "olha isso", images: [image] } },
		]);
	});

	it("a paused queue resumes auto-consuming after a run that ends normally", () => {
		const q = new SteerQueue();
		q.submit({ text: "pendente" });
		q.settled({ aborted: true });

		expect(q.settled({ aborted: false })).toEqual([{ type: "send", message: { text: "pendente" } }]);
	});

	it("a steering instruction left by a user abort is sent by Enter on an empty editor", () => {
		const q = new SteerQueue();
		q.submit({ text: "faz X" });
		q.emptyEnter({ running: true });
		q.turnEnd({ aborted: true });
		q.settled({ aborted: true });

		expect(q.emptyEnter({ running: false })).toEqual([{ type: "send", message: { text: "faz X" } }]);
	});
});
