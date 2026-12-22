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
const hibo = await server.ssrLoadModule("/src/entries/hibo.ts");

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
        processDisplay: "verbose",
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
  assert.match(text, /deep thought/);
  assert.match(text, /CUSTOM:custom_tool/);
  assert.match(text, /Run command/);
  assert.match(text, /echo hi/);
  assert.match(text, /TEXT:final answer/);
  assert.match(text, /CUSTOM_BLOCK/);
  assert.match(text, /report\.md/);
  assert.match(text, /System note/);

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

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

test("deliverable cards open the browser viewer and support tabs", async () => {
  const view = mount(null);
  const model = sdk.createTimelineModel([
    {
      kind: "assistant",
      id: "a-browser",
      status: "completed",
      blocks: [
        {
          kind: "deliverables",
          id: "d-browser",
          items: [
            {
              id: "f1",
              name: "report.html",
              path: "reports/report.html",
              change: "created",
              previewUrl: "/preview/report.html",
            },
            {
              id: "f2",
              name: "chart.svg",
              path: "reports/chart.svg",
              change: "modified",
              previewUrl: "/preview/chart.svg",
            },
          ],
        },
      ],
    },
  ]);
  await view.render(
    React.createElement(
      sdk.TimelineProvider,
      { locale: "en", fileBrowser: { enabled: true } },
      React.createElement(sdk.Timeline, { model }),
    ),
  );
  assert.equal(view.container.querySelector('[data-timeline-browser="true"]'), null);

  await click(view.container.querySelector('button[aria-label="Open deliverable: report.html"]'));
  await settle();
  const browser = view.container.querySelector('[data-timeline-browser="true"]');
  assert.ok(browser, "browser viewer should open");
  let iframe = browser.querySelector("iframe");
  assert.ok(iframe);
  assert.equal(iframe.getAttribute("src"), "/preview/report.html");
  assert.equal(iframe.getAttribute("sandbox")?.includes("allow-same-origin"), false);
  assert.equal(browser.querySelectorAll('[role="tab"]').length, 1);

  await click(view.container.querySelector('button[aria-label="Open deliverable: chart.svg"]'));
  await settle();
  iframe = view.container.querySelector('[data-timeline-browser="true"] iframe');
  assert.equal(iframe.getAttribute("src"), "/preview/chart.svg");
  assert.equal(view.container.querySelectorAll('[role="tab"]').length, 2);

  const firstTab = Array.from(view.container.querySelectorAll('[role="tab"]')).find(
    (tab) => tab.textContent?.includes("report.html"),
  );
  await click(firstTab);
  iframe = view.container.querySelector('[data-timeline-browser="true"] iframe');
  assert.equal(iframe.getAttribute("src"), "/preview/report.html");

  await act(async () => {
    window.dispatchEvent(
      new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
  });
  assert.equal(view.container.querySelector('[data-timeline-browser="true"]'), null);
  await view.unmount();
});

test("deliverables appear only after the assistant turn has finished", async () => {
  const store = sdk.createTimelineStore(
    [
      {
        kind: "assistant",
        id: "a-pending-files",
        status: "running",
        blocks: [
          {
            kind: "deliverables",
            id: "d-pending",
            items: [
              {
                id: "f-pending",
                name: "report.html",
                path: "reports/report.html",
                change: "created",
              },
            ],
          },
          { kind: "text", id: "t-pending", text: "正在生成报告" },
        ],
      },
    ],
    { batching: false },
  );
  const view = mount(null);
  await view.render(
    React.createElement(
      sdk.TimelineProvider,
      {
        locale: "en",
        fileBrowser: {
          enabled: true,
          resolveUrl: (item) => `/preview/${item.name}`,
        },
      },
      React.createElement(sdk.TimelineChat, { store, title: "Chat" }),
    ),
  );
  assert.doesNotMatch(view.container.textContent ?? "", /report\.html/);
  assert.equal(
    view.container.querySelector('button[aria-label="View details"]'),
    null,
  );

  await act(async () => {
    store.updateEntry("a-pending-files", (entry) => ({
      ...entry,
      status: "completed",
    }));
  });
  assert.match(view.container.textContent ?? "", /report\.html/);
  assert.ok(
    view.container.querySelector('button[aria-label="View details"]'),
  );
  await view.unmount();
  store.dispose();
});

test("TimelineChat header button opens and closes the side detail viewer", async () => {
  const view = mount(null);
  const model = sdk.createTimelineModel([
    {
      kind: "assistant",
      id: "a-detail",
      status: "completed",
      blocks: [
        {
          kind: "deliverables",
          id: "d-detail",
          items: [
            {
              id: "f-detail",
              name: "report.html",
              path: "reports/report.html",
              change: "created",
            },
          ],
        },
        { kind: "text", id: "t-detail", text: "最终回答" },
      ],
    },
  ]);
  await view.render(
    React.createElement(
      sdk.TimelineProvider,
      {
        locale: "en",
        fileBrowser: {
          enabled: true,
          resolveUrl: (item) => `/preview/${item.name}`,
        },
      },
      React.createElement(sdk.TimelineChat, { model, title: "Chat" }),
    ),
  );
  let button = view.container.querySelector('button[aria-label="View details"]');
  assert.ok(button);
  await click(button);
  await settle();
  const browser = view.container.querySelector('[data-timeline-browser="true"]');
  assert.ok(browser, "detail viewer should open");
  assert.equal(
    browser.querySelector("iframe")?.getAttribute("src"),
    "/preview/report.html",
  );
  button = view.container.querySelector('button[aria-label="Hide details"]');
  assert.ok(button);
  await click(button);
  await settle();
  assert.equal(view.container.querySelector('[data-timeline-browser="true"]'), null);
  await view.unmount();
});

test("deliverable cards render two per row with default open and dropdown actions", async () => {
  const openedExternal = [];
  const downloaded = [];
  const alternate = [];
  const view = mount(null);
  const model = sdk.createTimelineModel([
    {
      kind: "assistant",
      id: "a-actions",
      status: "completed",
      blocks: [
        {
          kind: "deliverables",
          id: "d-actions",
          items: [
            { id: "a1", name: "report.html", path: "reports/report.html" },
            { id: "a2", name: "chart.svg", path: "reports/chart.svg" },
          ],
        },
      ],
    },
  ]);
  await view.render(
    React.createElement(
      sdk.TimelineProvider,
      {
        locale: "en",
        fileBrowser: { enabled: true },
        onOpenDeliverableExternal: (item) => openedExternal.push(item.id),
        onDownloadDeliverable: (item) => downloaded.push(item.id),
        resolveDeliverableAppIcon: (item) =>
          item.name.endsWith(".html") ? "data:image/png;base64,AAA" : null,
        deliverableActions: [
          {
            id: "browser",
            label: "Open in browser",
            onSelect: (item) => alternate.push(item.id),
          },
        ],
      },
      React.createElement(sdk.Timeline, { model }),
    ),
  );
  await act(async () => {
    await Promise.resolve();
  });
  const group = view.container.querySelector('[role="group"]');
  assert.ok(group?.className.includes("grid-cols-2"));
  assert.equal(group.querySelectorAll("button").length, 6);
  const htmlOpenButton = view.container.querySelector(
    'button[aria-label="Open report.html with default app"]',
  );
  assert.equal(
    htmlOpenButton?.querySelector("img")?.getAttribute("src"),
    "data:image/png;base64,AAA",
  );
  const svgOpenButton = view.container.querySelector(
    'button[aria-label="Open chart.svg with default app"]',
  );
  assert.equal(svgOpenButton?.querySelector("img"), null);

  await click(
    view.container.querySelector('button[aria-label="Open report.html with default app"]'),
  );
  assert.deepEqual(openedExternal, ["a1"]);

  await click(view.container.querySelector('button[aria-label="More actions: report.html"]'));
  const menu = view.container.querySelector('[role="menu"]');
  assert.ok(menu);
  const action = Array.from(menu.querySelectorAll('[role="menuitem"]')).find((button) =>
    button.textContent?.includes("Open in browser"),
  );
  await click(action);
  assert.deepEqual(alternate, ["a1"]);
  assert.equal(view.container.querySelector('[role="menu"]'), null);

  await click(view.container.querySelector('button[aria-label="More actions: report.html"]'));
  const download = Array.from(
    view.container.querySelectorAll('[role="menu"] [role="menuitem"]'),
  ).find((button) => button.textContent?.includes("Download"));
  await click(download);
  assert.deepEqual(downloaded, ["a1"]);
  await view.unmount();
});

test("Markdown deliverable links open the browser viewer; external links are left alone", async () => {
  const unresolved = [];
  const view = mount(null);
  await view.render(
    React.createElement(
      sdk.TimelineProvider,
      {
        locale: "en",
        fileBrowser: {
          enabled: true,
          resolveLink: (href) => {
            if (href.includes("chart")) {
              return {
                url: "/preview/chart.svg",
                title: "chart.svg",
                path: "reports/chart.svg",
              };
            }
            if (href.includes("report")) {
              return {
                url: "/preview/report.html",
                title: "report.html",
                path: "reports/report.html",
              };
            }
            return null;
          },
          onUnresolvedLink: (href) => unresolved.push(href),
        },
      },
      React.createElement(sdk.Markdown, {
        text: "[查看报告](preview://reports/report.html) [图表](reports/chart.svg) [外部链接](https://example.com)",
      }),
    ),
  );
  await settle();
  const anchors = Array.from(view.container.querySelectorAll("a[href]"));
  assert.equal(anchors.length, 3);
  const internal = anchors.find((anchor) => anchor.textContent?.includes("查看报告"));
  assert.ok(internal, "markdown should render internal link");
  await click(internal);
  await settle();
  const browser = view.container.querySelector('[data-timeline-browser="true"]');
  assert.ok(browser, "internal deliverable link should open viewer");
  assert.equal(browser.querySelector("iframe")?.getAttribute("src"), "/preview/report.html");
  assert.equal(unresolved.length, 0);

  const relative = anchors.find((anchor) => anchor.textContent?.includes("图表"));
  assert.ok(relative, "markdown should render relative deliverable link");
  await click(relative);
  await settle();
  assert.equal(
    view.container.querySelector('[data-timeline-browser="true"] iframe')?.getAttribute("src"),
    "/preview/chart.svg",
  );
  assert.equal(view.container.querySelectorAll('[role="tab"]').length, 2);

  // External links must not be intercepted by the deliverable browser.
  const external = anchors.find((anchor) => anchor.textContent?.includes("外部链接"));
  const event = new dom.window.MouseEvent("click", { bubbles: true, cancelable: true });
  external.dispatchEvent(event);
  assert.equal(event.defaultPrevented, false);
  await view.unmount();
});

test("custom link schemes and custom preview renderer are supported", async () => {
  const view = mount(null);
  const model = sdk.createTimelineModel([
    {
      kind: "assistant",
      id: "a-custom",
      status: "completed",
      blocks: [
        {
          kind: "text",
          id: "t-custom",
          text: "[产物](artifact://out/app.html)",
        },
        {
          kind: "deliverables",
          id: "d-custom",
          items: [
            {
              id: "f-custom",
              name: "app.html",
              path: "out/app.html",
              previewUrl: "/preview/app.html",
            },
          ],
        },
      ],
    },
  ]);
  await view.render(
    React.createElement(
      sdk.TimelineProvider,
      {
        locale: "en",
        fileBrowser: {
          enabled: true,
          linkSchemes: ["artifact"],
          resolveLink: () => ({
            url: "/preview/app.html",
            title: "app.html",
            path: "out/app.html",
          }),
          renderPreview: ({ tab }) =>
            React.createElement(
              "div",
              { "data-custom-preview": "true" },
              `CUSTOM:${tab.title}`,
            ),
        },
      },
      React.createElement(sdk.Timeline, { model }),
    ),
  );
  await settle();
  const link = Array.from(view.container.querySelectorAll("a[href]")).find(
    (anchor) => anchor.textContent?.includes("产物"),
  );
  await click(link);
  await settle();
  const browser = view.container.querySelector('[data-timeline-browser="true"]');
  assert.ok(browser);
  assert.ok(view.container.querySelector('[data-custom-preview="true"]'));
  assert.equal(browser.querySelector("iframe"), null);
  await view.unmount();
});

test("completed turns fold behind a turn summary and live rows stay inline", async () => {
  const store = sdk.createTimelineStore(
    [
      {
        kind: "assistant",
        id: "a-activity",
        status: "running",
        blocks: [
          { kind: "thinking", id: "th-1", text: "先扫描 tests\n读取配置" },
          {
            kind: "tools",
            id: "tools-1",
            tools: [
              {
                id: "t-1",
                name: "shell",
                status: "ok",
                args: { command: "npm test -- --coverage" },
              },
            ],
          },
          { kind: "text", id: "text-final", text: "最终回答" },
        ],
      },
    ],
    { batching: false },
  );
  const view = mount(null);
  await view.render(
    React.createElement(
      sdk.TimelineProvider,
      { locale: "en" },
      React.createElement(sdk.TimelineChat, { store }),
    ),
  );
  let text = view.container.textContent ?? "";
  assert.match(text, /Think/);
  assert.match(text, /先扫描 tests/);
  assert.match(text, /Run command/);
  assert.match(text, /npm test -- --coverage/);
  assert.match(text, /最终回答/);
  const liveHeaderWrap = view.container.querySelector(
    "[data-step-process] > div:first-child",
  );
  assert.ok(liveHeaderWrap?.hasAttribute("hidden"));

  await act(async () => {
    store.updateEntry("a-activity", (entry) => ({
      ...entry,
      blocks: [
        ...entry.blocks.slice(0, 2),
        {
          kind: "thinking",
          id: "th-2",
          text: "第一行旧内容\n\n正在分析覆盖率",
          streaming: true,
        },
        ...entry.blocks.slice(2),
      ],
    }));
  });
  assert.match(view.container.textContent ?? "", /正在分析覆盖率/);

  await act(async () => {
    store.updateEntry("a-activity", (entry) => ({
      ...entry,
      status: "completed",
      endedAt: entry.createdAt,
    }));
  });
  text = view.container.textContent ?? "";
  assert.match(text, /Completed/);
  assert.doesNotMatch(text, /Run command/);
  const turnButton = Array.from(view.container.querySelectorAll("button")).find(
    (button) => button.textContent?.includes("Completed"),
  );
  assert.ok(turnButton);
  await click(turnButton);
  const groupHeader = view.container.querySelector(
    '[data-step-process] > div:first-child [data-disclosure-row]',
  );
  assert.ok(groupHeader);
  assert.match(groupHeader.textContent ?? "", /Ran commands/);
  assert.equal(view.container.querySelector("[data-step-process-body]"), null);
  await click(groupHeader);
  const groupBody = view.container.querySelector("[data-step-process-body]");
  assert.ok(groupBody);
  text = view.container.textContent ?? "";
  assert.match(text, /Run command/);
  assert.match(text, /Think/);
  await view.unmount();
  store.dispose();
});

test("process group headers use live activity and composed done titles", async () => {
  const view = mount(null);
  const renderWithBlocks = (blocks, entryStatus = "completed") =>
    view.render(
      React.createElement(
        sdk.TimelineProvider,
        { locale: "en", processDisplay: "standard" },
        React.createElement(sdk.Timeline, {
          model: sdk.createTimelineModel([
            { kind: "assistant", id: "a-status", status: entryStatus, blocks },
          ]),
        }),
      ),
    );
  const groupHeader = () => {
    const header = view.container.querySelector(
      '[data-step-process] > div:first-child [data-disclosure-row]',
    );
    assert.ok(header);
    return header.textContent ?? "";
  };

  await renderWithBlocks(
    [
      {
        kind: "thinking",
        id: "th-stream",
        text: "正在分析最新内容",
        streaming: true,
      },
    ],
    "running",
  );
  assert.match(groupHeader(), /Analyzing request/);
  assert.match(groupHeader(), /正在分析最新内容/);

  await renderWithBlocks(
    [
      {
        kind: "tools",
        id: "read-running",
        tools: [
          {
            id: "r1",
            name: "read_file",
            status: "running",
            args: { path: "src/App.tsx" },
          },
        ],
      },
    ],
    "running",
  );
  assert.match(groupHeader(), /Reading files/);
  assert.match(groupHeader(), /src\/App\.tsx/);

  await renderWithBlocks(
    [
      {
        kind: "tools",
        id: "skill-running",
        tools: [
          {
            id: "s1",
            name: "load_skill",
            status: "running",
            args: { name: "hips-workspace-tools" },
          },
        ],
      },
    ],
    "running",
  );
  assert.match(groupHeader(), /Loading skill/);
  assert.match(groupHeader(), /hips-workspace-tools/);

  await renderWithBlocks([
    {
      kind: "tools",
      id: "read-done",
      tools: [
        {
          id: "r2",
          name: "read_file",
          status: "ok",
          args: { path: "src/App.tsx" },
        },
      ],
    },
  ]);
  const turnButton = Array.from(view.container.querySelectorAll("button")).find(
    (button) => button.textContent?.includes("Completed"),
  );
  assert.ok(turnButton);
  await click(turnButton);
  assert.match(groupHeader(), /Read files/);
  await view.unmount();
});

test("reasoning lives in the process area while replies stay normal content", async () => {
  const view = mount(null);
  const model = sdk.createTimelineModel([
    {
      kind: "assistant",
      id: "a-history",
      status: "completed",
      blocks: [
        { kind: "thinking", id: "th", text: "思考正文" },
        { kind: "text", id: "mid", text: "中间模型输出" },
        {
          kind: "tools",
          id: "tools",
          tools: [
            {
              id: "t1",
              name: "read_file",
              status: "ok",
              args: { path: "src/App.tsx" },
              output: "read output",
            },
          ],
        },
        { kind: "text", id: "final", text: "最终回答" },
      ],
    },
  ]);
  await view.render(
    React.createElement(
      sdk.TimelineProvider,
      { locale: "en" },
      React.createElement(sdk.Timeline, { model }),
    ),
  );
  let text = view.container.textContent ?? "";
  assert.match(text, /最终回答/);
  assert.doesNotMatch(text, /中间模型输出/);
  const turnButton = Array.from(view.container.querySelectorAll("button")).find(
    (button) => button.textContent?.includes("Completed"),
  );
  assert.ok(turnButton);
  await click(turnButton);
  text = view.container.textContent ?? "";
  assert.match(text, /中间模型输出/);
  const groupHeaders = view.container.querySelectorAll(
    '[data-step-process] > div:first-child [data-disclosure-row]',
  );
  assert.equal(groupHeaders.length, 2);
  assert.match(groupHeaders[0].textContent ?? "", /Analysis completed/);
  assert.match(groupHeaders[1].textContent ?? "", /Read files/);

  await click(groupHeaders[0]);
  text = view.container.textContent ?? "";
  assert.match(text, /Think/);
  assert.match(text, /思考正文/);

  await click(groupHeaders[1]);
  text = view.container.textContent ?? "";
  assert.match(text, /Read file/);
  assert.match(text, /src\/App\.tsx/);
  const toolRow = Array.from(
    view.container.querySelectorAll(
      "[data-step-process-body] [data-disclosure-row]",
    ),
  ).find(
    (row) =>
      row.textContent?.includes("src/App.tsx") &&
      row.textContent.includes("Read file"),
  );
  assert.ok(toolRow);
  await click(toolRow);
  assert.match(view.container.textContent ?? "", /read output/);
  await view.unmount();
});

test("tool components render structured previews instead of raw envelopes", async () => {
  const view = mount(null);
  const model = sdk.createTimelineModel([
    {
      kind: "assistant",
      id: "a-preview",
      status: "completed",
      blocks: [
        {
          kind: "tools",
          id: "tools-preview",
          tools: [
            {
              id: "t-shell",
              name: "shell",
              status: "ok",
              args: { command: "ls -la" },
              preview: JSON.stringify({
                duration_ms: 19,
                exit_code: 1,
                output: {
                  bytes: 61,
                  path: "C:\\Users\\bjgr\\.hips\\data\\artifacts\\run.log",
                  preview: "命令未找到\r\n",
                  truncated: false,
                },
                status: "exited",
              }),
            },
            {
              id: "t-write",
              name: "write_file",
              status: "ok",
              args: { path: "reports/report.md" },
              preview: JSON.stringify({
                bytes: 7130,
                path: "reports/report.md",
              }),
            },
          ],
        },
        { kind: "text", id: "text-final", text: "最终回答" },
      ],
    },
  ]);
  await view.render(
    React.createElement(
      sdk.TimelineProvider,
      null,
      React.createElement(sdk.Timeline, { model }),
    ),
  );
  const turnButton = Array.from(view.container.querySelectorAll("button")).find(
    (button) => button.textContent?.includes("已完成"),
  );
  assert.ok(turnButton);
  await click(turnButton);
  const groupHeader = view.container.querySelector(
    '[data-step-process] > div:first-child [data-disclosure-row]',
  );
  assert.ok(groupHeader);
  await click(groupHeader);
  const shellRow = Array.from(
    view.container.querySelectorAll(
      "[data-step-process-body] [data-disclosure-row]",
    ),
  ).find((row) => row.textContent?.includes("ls -la"));
  assert.ok(shellRow);
  await click(shellRow);
  const text = view.container.textContent ?? "";
  assert.match(text, /命令未找到/);
  assert.match(text, /退出码 1/);
  assert.match(text, /19 ms/);
  assert.doesNotMatch(text, /\\"duration_ms\\"|"exit_code"/);
  const writeRow = Array.from(
    view.container.querySelectorAll(
      "[data-step-process-body] [data-disclosure-row]",
    ),
  ).find(
    (row) =>
      row.textContent?.includes("reports/report.md") &&
      row.textContent.includes("写入文件"),
  );
  assert.ok(writeRow);
  await click(writeRow);
  assert.match(view.container.textContent ?? "", /7\.0 KB/);
  await view.unmount();
});

test("truncated tool result envelopes still render as readable terminal output", async () => {
  const view = mount(null);
  const truncatedPreview =
    '{"duration_ms":27,"exit_code":0,"output":{"bytes":565,"path":"C:\\\\Users\\\\bjgr\\\\.hips\\\\data\\\\artifacts\\\\run.log","preview":"驱动器 C 中的卷是 Windows\\r\\n卷的序列号是 8272-CCB7\\r\\n","trunc';
  const model = sdk.createTimelineModel([
    {
      kind: "assistant",
      id: "a-truncated",
      status: "completed",
      blocks: [
        {
          kind: "tools",
          id: "tools-truncated",
          tools: [
            {
              id: "t-dir",
              name: "shell",
              status: "ok",
              args: { command: "dir /a" },
              preview: truncatedPreview,
            },
          ],
        },
        { kind: "text", id: "text-final", text: "最终回答" },
      ],
    },
  ]);
  await view.render(
    React.createElement(
      sdk.TimelineProvider,
      null,
      React.createElement(sdk.Timeline, { model }),
    ),
  );
  const turnButton = Array.from(view.container.querySelectorAll("button")).find(
    (button) => button.textContent?.includes("已完成"),
  );
  assert.ok(turnButton);
  await click(turnButton);
  const groupHeader = view.container.querySelector(
    '[data-step-process] > div:first-child [data-disclosure-row]',
  );
  assert.ok(groupHeader);
  await click(groupHeader);
  const shellRow = Array.from(
    view.container.querySelectorAll(
      "[data-step-process-body] [data-disclosure-row]",
    ),
  ).find((row) => row.textContent?.includes("dir /a"));
  assert.ok(shellRow);
  await click(shellRow);
  const text = view.container.textContent ?? "";
  assert.match(text, /驱动器 C 中的卷是 Windows/);
  assert.match(text, /卷的序列号是 8272-CCB7/);
  assert.match(text, /27 ms/);
  assert.doesNotMatch(text, /"duration_ms"|"exit_code"/);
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
        React.createElement(hibo.ThinkingBlock, {
          text: "thinking text",
          streaming: false,
        }),
        React.createElement(sdk.EmptyState),
        React.createElement(hibo.ToolStatus, { state: "running" }),
      ),
    ),
  );
  const text = view.container.textContent ?? "";
  assert.match(text, /Thinking process/);
  assert.match(text, /Start a conversation/);
  assert.match(text, /Running/);
  await view.unmount();
});
