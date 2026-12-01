"use client";

import { useState, type CSSProperties } from "react";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface VideoPlayerProps {
  src: string;
  poster?: string;
  label?: string;
  className?: string;
  style?: CSSProperties;
  width?: number;
  height?: number;
  onPlay?: () => void;
}

function focusVideo(video: HTMLVideoElement | null) {
  video?.focus({ preventScroll: true });
}

export default function VideoPlayer({ src, poster, label = "video", className, style, width, height, onPlay }: VideoPlayerProps) {
  const [startedSource, setStartedSource] = useState<string>();
  const started = startedSource === src;

  return (
    <div className={cn("relative isolate overflow-hidden bg-muted", className)} style={style} onClick={(event) => event.stopPropagation()}>
      {started ? (
        <video
          src={src} poster={poster} width={width} height={height} aria-label={label}
          controls autoPlay playsInline onPlay={onPlay}
          className="block max-h-full w-full object-contain" ref={focusVideo}
        />
      ) : (
        <div className="relative grid size-full min-h-20 place-items-center">
          {poster && (
            // The poster may require the visitor's gallery cookies.
            <img src={poster} alt="" loading="lazy" width={width} height={height} className="block max-h-full w-full object-cover" />
          )}
          <Button type="button" variant="secondary" size="icon" className="absolute rounded-full shadow"
            aria-label={`Play ${label}`} onClick={() => setStartedSource(src)}>
            <Play aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
  );
}
