import type { DiagramPlugin, MermaidConfig } from "@streamdown/mermaid";

const FONT_FAMILY =
  '"HarmonyOS Sans SC", "Noto Sans SC", "Microsoft YaHei UI", "PingFang SC", sans-serif';

const BASE_CONFIG: MermaidConfig = {
  theme: "base",
  fontFamily: FONT_FAMILY,
  fontSize: 13,
  themeVariables: {
    background: "transparent",
    mainBkg: "#e8f1ff",
    primaryColor: "#e8f1ff",
    primaryBorderColor: "#6d9cff",
    primaryTextColor: "#1d3b7a",
    secondaryColor: "#e6fbf1",
    secondaryTextColor: "#145c3a",
    secondaryBorderColor: "#4cc38a",
    tertiaryColor: "#fff4e0",
    tertiaryTextColor: "#8a4b0f",
    tertiaryBorderColor: "#f5b041",
    nodeBorder: "#6d9cff",
    lineColor: "#7c99ec",
    textColor: "#1d3b7a",
    actorBkg: "#e8f1ff",
    actorBorder: "#6d9cff",
    actorTextColor: "#1d3b7a",
    actorLineColor: "#7c99ec",
    signalColor: "#6f8ff0",
    signalTextColor: "#1d3b7a",
    labelBoxBkgColor: "#ffffff",
    labelBoxBorderColor: "#cfe0ff",
    labelTextColor: "#1d3b7a",
    loopTextColor: "#1d3b7a",
    noteBkgColor: "#fff8e1",
    noteBorderColor: "#f5c26b",
    noteTextColor: "#7c4a03",
    clusterBkg: "#f6f9ff",
    clusterBorder: "#cfe0ff",
    edgeLabelBackground: "#ffffff",
    arrowheadColor: "#6f8ff0",
  },
  flowchart: {
    curve: "basis",
    padding: 14,
    nodeSpacing: 45,
    rankSpacing: 55,
    htmlLabels: true,
  },
  sequence: {
    actorMargin: 40,
    messageMargin: 30,
    boxMargin: 10,
  },
  themeCSS: `
    .node rect, .node circle, .node ellipse, .node polygon {
      rx: 12px;
      ry: 12px;
      stroke-width: 1.5px;
      filter: drop-shadow(0 3px 8px rgba(65, 118, 230, 0.12));
    }
    g.nodes > .node:nth-child(4n + 1) rect,
    g.nodes > .node:nth-child(4n + 1) circle,
    g.nodes > .node:nth-child(4n + 1) ellipse,
    g.nodes > .node:nth-child(4n + 1) polygon {
      fill: #e8f1ff !important;
      stroke: #6d9cff !important;
    }
    g.nodes > .node:nth-child(4n + 2) rect,
    g.nodes > .node:nth-child(4n + 2) circle,
    g.nodes > .node:nth-child(4n + 2) ellipse,
    g.nodes > .node:nth-child(4n + 2) polygon {
      fill: #e6fbf1 !important;
      stroke: #4cc38a !important;
    }
    g.nodes > .node:nth-child(4n + 3) rect,
    g.nodes > .node:nth-child(4n + 3) circle,
    g.nodes > .node:nth-child(4n + 3) ellipse,
    g.nodes > .node:nth-child(4n + 3) polygon {
      fill: #fff4e0 !important;
      stroke: #f5b041 !important;
    }
    g.nodes > .node:nth-child(4n + 4) rect,
    g.nodes > .node:nth-child(4n + 4) circle,
    g.nodes > .node:nth-child(4n + 4) ellipse,
    g.nodes > .node:nth-child(4n + 4) polygon {
      fill: #f2edff !important;
      stroke: #a78bfa !important;
    }
    .node .label, .nodeLabel, .edgeLabel {
      font-weight: 600;
    }
    .edgePath path, .flowchart-link {
      stroke: #6f8ff0 !important;
      stroke-width: 1.75px !important;
    }
  `,
};

type MermaidApi = typeof import("mermaid").default;

let mermaidLoader: Promise<MermaidApi> | null = null;
let renderChain: Promise<unknown> = Promise.resolve();

function loadMermaid(): Promise<MermaidApi> {
  mermaidLoader ??= import("mermaid").then((module) => module.default);
  return mermaidLoader;
}

export const streamdownMermaid: DiagramPlugin = {
  name: "mermaid",
  type: "diagram",
  language: "mermaid",
  getMermaid(config?: Partial<MermaidConfig>) {
    let resolved: MermaidConfig = { ...BASE_CONFIG, ...config };
    return {
      initialize(next: MermaidConfig) {
        resolved = { ...BASE_CONFIG, ...next };
      },
      render(id: string, source: string) {
        const run = renderChain.then(async () => {
          const mermaid = await loadMermaid();
          mermaid.initialize(resolved);
          return mermaid.render(id, source);
        });
        renderChain = run.then(
          () => undefined,
          () => undefined,
        );
        return run;
      },
    };
  },
};
