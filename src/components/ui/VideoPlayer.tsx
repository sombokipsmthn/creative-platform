import type { FC } from 'react';

interface VideoPlayerProps {
  src: string;
  poster?: string;
  className?: string;
}

const VideoPlayer: FC<VideoPlayerProps> = ({ src, poster, className }) => {
  return (
    <div className={className}>
      <video
        src={src}
        poster={poster}
        controls
        playsInline
        preload="none"
        className="w-full h-auto rounded-lg shadow-lg cursor-pointer"
      >
        Your browser does not support the video tag.
      </video>
    </div>
  );
};

export default VideoPlayer;
