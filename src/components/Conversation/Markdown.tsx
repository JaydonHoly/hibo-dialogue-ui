import { memo, useEffect, useRef, useState } from "react";
import { MessageResponse } from "@/components/base/message";

const STREAM_RENDER_INTERVAL = 50;

function MarkdownView({ text, streaming = false }: { text: string; streaming?: boolean }) {
  const [displayText, setDisplayText] = useState(text);
  const lastRenderRef = useRef(0);

  useEffect(() => {
    if (displayText === text) return;
    if (!streaming) {
      setDisplayText(text);
      return;
    }
    const elapsed = performance.now() - lastRenderRef.current;
    const delay = Math.max(0, STREAM_RENDER_INTERVAL - elapsed);
    const timer = window.setTimeout(() => {
      lastRenderRef.current = performance.now();
      setDisplayText(text);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [displayText, streaming, text]);

  if (!displayText) return null;
  return <MessageResponse isAnimating={streaming}>{displayText}</MessageResponse>;
}

export const Markdown = memo(MarkdownView);
