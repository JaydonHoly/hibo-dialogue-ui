"use client";

import { useState, type ComponentProps, type MouseEvent } from "react";
import { cn } from "@/lib/utils";
import { ImageLightbox } from "./image-lightbox.tsx";

type MarkdownImageProps = ComponentProps<"img"> & { node?: unknown };

export function MarkdownImage({
  node,
  className,
  src,
  alt,
  onClick,
  onError,
  ...props
}: MarkdownImageProps) {
  void node;
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!src) return null;
  if (failed) {
    return (
      <span className="text-xs italic text-muted-foreground">{alt || "图片不可用"}</span>
    );
  }

  const name = alt || "图片";

  return (
    <>
      <img
        {...props}
        src={src}
        alt={alt}
        loading="lazy"
        className={cn(
          "my-2 max-w-full cursor-zoom-in rounded-lg transition-shadow duration-150 hover:shadow-md",
          className,
        )}
        onClick={(event: MouseEvent<HTMLImageElement>) => {
          onClick?.(event);
          setOpen(true);
        }}
        onError={(event) => {
          onError?.(event);
          setFailed(true);
        }}
      />
      {open ? (
        <ImageLightbox
          src={src}
          name={name}
          onClose={() => setOpen(false)}
          actions={
            <a
              className="grid h-8 place-items-center rounded-full bg-white/15 px-3 text-xs text-white transition-colors hover:bg-white/25"
              href={src}
              target="_blank"
              rel="noreferrer"
              onClick={(event) => event.stopPropagation()}
            >
              查看原图
            </a>
          }
        />
      ) : null}
    </>
  );
}
