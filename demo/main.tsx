import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import "./demo.css";

const container = document.getElementById("root");
if (!container) throw new Error("页面缺少 root 节点");
createRoot(container).render(<App />);
