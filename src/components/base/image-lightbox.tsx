"use client";

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { XIcon } from "lucide-react";

export function ImageLightbox({
  src,
  name,
  onClose,
  actions,
}: {
  src: string;
  name: string;
  onClose: () => void;
  actions?: ReactNode;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex cursor-zoom-out items-center justify-center bg-black/75 p-8"
      role="dialog"
      aria-modal="true"
      aria-label={name}
      onClick={onClose}
    >
      <div
        className="absolute top-4 right-4 flex items-center gap-2"
        onClick={(event) => event.stopPropagation()}
      >
        {actions}
        <button
          className="grid size-8 place-items-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
          type="button"
          aria-label="关闭图片预览"
          onClick={onClose}
        >
          <XIcon className="size-4" />
        </button>
      </div>
      <img
        className="max-h-[86vh] max-w-[92vw] cursor-default rounded-lg object-contain shadow-2xl"
        src={src}
        alt={name}
        onClick={(event) => event.stopPropagation()}
      />
    </div>,
    document.body,
  );
}
