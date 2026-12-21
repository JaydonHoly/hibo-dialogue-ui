import assert from "node:assert/strict";
import test, { after } from "node:test";
import { JSDOM } from "jsdom";
import { createServer } from "vite";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost/",
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, "navigator", {
  value: dom.window.navigator,
  configurable: true,
});
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Element = dom.window.Element;
globalThis.Node = dom.window.Node;
globalThis.MutationObserver = dom.window.MutationObserver;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.requestAnimationFrame = (callback) => setTimeout(callback, 0);
globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
dom.window.HTMLElement.prototype.scrollIntoView = () => {};

// Import React only after the DOM globals exist so its event system detects a browser.
const ReactModule = await import("react");
const React = ReactModule.default;
const act = ReactModule.act;
const { createRoot } = await import("react-dom/client");

const server = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "silent",
});
const sdk = await server.ssrLoadModule("/src/index.ts");

after(async () => {
  await server.close();
  dom.window.close();
});

function mount(element) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  return {
    container,
    async render(next = element) {
      await act(async () => {
        root.render(next);
      });
      return container;
    },
    async rerender(next) {
      await act(async () => {
        root.render(next);
      });
    },
    async unmount() {
      await act(async () => {
        root.unmount();
      });
      container.remove();
    },
  };
}

async function click(element) {
  assert.ok(element, "expected clickable element");
  await act(async () => {
    element.dispatchEvent(
      new dom.window.MouseEvent("click", { bubbles: true, cancelable: true }),
    );
  });
}

async function setTextareaValue(textarea, value) {
  const setter = Object.getOwnPropertyDescriptor(
    dom.window.HTMLTextAreaElement.prototype,
    "value",
  ).set;
  await act(async () => {
    setter.call(textarea, value);
    textarea.setSelectionRange(value.length, value.length);
    textarea.dispatchEvent(
      new dom.window.Event("input", { bubbles: true, cancelable: true }),
    );
  });
}

test("Timeline renders neutral model with custom renderers, labels and blocks", async () => {
  const view = mount(null);
  const model = sdk.createTimelineModel([
    { kind: "user", id: "u1", text: "Hello timeline" },
    {
      kind: "assistant",
      id: "a1",
      status: "completed",
      blocks: [
        { kind: "thinking", id: "th", text: "deep thought" },
        {
          kind: "tools",
          id: "tools",
          tools: [
            { id: "t1", name: "custom_tool", status: "ok" },
            { id: "t2", name: "shell", status: "ok", args: { command: "echo hi" } },
          ],
        },
        { kind: "text", id: "txt", text: "final answer" },
        { kind: "custom", id: "c1", type: "metric", data: { label: "Coverage" } },
        {
          kind: "deliverables",
          id: "d1",
          items: [
            {
              id: "f1",
              name: "report.md",
              path: "reports/report.md",
              change: "created",
            },
          ],
        },
      ],
    },
    { kind: "system", id: "s1", text: "System note" },
  ]);
  await view.render(
    React.createElement(
      sdk.TimelineProvider,
      {
        locale: "en",
        labels: { processTitle: "Steps" },
        toolRenderers: {
          custom_tool: (tool) =>
            React.createElement("span", { "data-test": "custom-tool" }, `CUSTOM:${tool.name}`),
        },
        renderBlock: (block) => {
          if (block.kind === "custom" && block.type === "metric") {
            return React.createElement("span", { "data-test": "custom-block" }, "CUSTOM_BLOCK");
          }
          return undefined;
        },
        components: {
          Text: ({ block }) =>
            React.createElement("span", { "data-test": "custom-text" }, `TEXT:${block.text}`),
        },
      },
      React.createElement(sdk.Timeline, { model }),
    ),
  );

  const text = view.container.textContent ?? "";
  assert.match(text, /Hello timeline/);
  assert.match(text, /1 thinking · 2 tools/);
  assert.match(text, /TEXT:final answer/);
  assert.match(text, /CUSTOM_BLOCK/);
  assert.match(text, /report\.md/);
  assert.match(text, /System note/);

  // Process content is folded by default; expand it to render custom tool.
  const trigger = view.container.querySelector('button[aria-label="Steps"]');
  await click(trigger);
  assert.match(view.container.textContent ?? "", /CUSTOM:custom_tool/);
  assert.match(view.container.textContent ?? "", /Thinking/);

  await view.unmount();
});

test("TimelineChat subscribes to TimelineStore updates", async () => {
  const store = sdk.createTimelineStore(
    [
      { kind: "user", id: "u1", text: "hello store" },
      { kind: "assistant", id: "a1", status: "running", blocks: [] },
    ],
    { batching: false },
  );
  const view = mount(null);
  await view.render(
    React.createElement(
      sdk.TimelineProvider,
      { locale: "en" },
      React.createElement(sdk.TimelineChat, { store, title: "Store chat" }),
    ),
  );
  assert.match(view.container.textContent ?? "", /hello store/);
  assert.match(view.container.textContent ?? "", /Running/);
  assert.match(view.container.textContent ?? "", /Store chat/);

  await act(async () => {
    store.updateEntry("a1", (entry) => ({
      ...entry,
      status: "completed",
      blocks: [{ kind: "text", id: "t1", text: "assistant done" }],
    }));
  });
  assert.match(view.container.textContent ?? "", /assistant done/);
  assert.doesNotMatch(view.container.textContent ?? "", /Running/);

  await view.unmount();
  store.dispose();
});

function ComposerHarness({ props, onPayload }) {
  const [value, setValue] = React.useState("");
  return React.createElement(
    sdk.TimelineProvider,
    { locale: "en" },
    React.createElement(sdk.Composer, {
      value,
      onChange: setValue,
      onSend: () => {},
      onSendPayload: (payload) => {
        if (onPayload) onPayload(payload);
      },
      ...props,
    }),
  );
}

test("Composer hides model controls when absent and supports static mention selection + send payload", async () => {
  const payloads = [];
  const view = mount(null);
  const mentionGroups = [
    {
      id: "people",
      label: "People",
      items: [{ id: "alice", label: "Alice", description: "Engineer" }],
    },
  ];
  await view.render(
    React.createElement(ComposerHarness, {
      props: { mentionGroups },
      onPayload: (payload) => payloads.push(payload),
    }),
  );

  assert.equal(view.container.querySelector('[aria-haspopup="menu"]'), null);
  const textarea = view.container.querySelector("textarea");
  assert.ok(textarea);
  assert.equal(
    textarea.getAttribute("placeholder"),
    "Send a message, or describe a task…",
  );

  await setTextareaValue(textarea, "@");
  const listbox = view.container.querySelector('[role="listbox"]');
  assert.ok(listbox, "mention menu should open");
  assert.match(listbox.textContent ?? "", /People/);
  assert.match(listbox.textContent ?? "", /Alice/);
  const option = Array.from(
    view.container.querySelectorAll('[role="option"]'),
  ).find((item) => item.textContent?.includes("Alice"));
  await click(option);
  assert.equal(textarea.value, "@Alice ");

  await setTextareaValue(textarea, "@Alice hello");
  const sendButton = view.container.querySelector('button[aria-label="Send"]');
  await click(sendButton);
  assert.equal(payloads.length, 1);
  assert.equal(payloads[0].text, "@Alice hello");
  assert.equal(payloads[0].mentions.length, 1);
  assert.equal(payloads[0].mentions[0].item.id, "alice");
  assert.equal(payloads[0].mentions[0].text, "@Alice");

  await view.unmount();
});

test("Composer async menu source shows loading then results", async () => {
  const view = mount(null);
  await view.render(
    React.createElement(ComposerHarness, {
      props: {
        commandSource: async (query) => [
          {
            id: "skills",
            label: "Skills",
            items: [{ id: "report", label: `report-${query}` }],
          },
        ],
      },
    }),
  );
  const textarea = view.container.querySelector("textarea");
  await setTextareaValue(textarea, "/rep");
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 220));
  });
  const listbox = view.container.querySelector('[role="listbox"]');
  assert.ok(listbox);
  assert.match(listbox.textContent ?? "", /report-rep/);
  await view.unmount();
});

test("legacy components use localized labels", async () => {
  const view = mount(null);
  await view.render(
    React.createElement(
      sdk.TimelineProvider,
      { locale: "en" },
      React.createElement(
        "div",
        null,
        React.createElement(sdk.ThinkingBlock, {
          text: "thinking text",
          streaming: false,
        }),
        React.createElement(sdk.EmptyState),
        React.createElement(sdk.ToolStatus, { state: "running" }),
      ),
    ),
  );
  const text = view.container.textContent ?? "";
  assert.match(text, /Thinking process/);
  assert.match(text, /Start a conversation/);
  assert.match(text, /Running/);
  await view.unmount();
});
