import { MediaImage } from './MediaImage';

interface ImageCardProps {
  src: string;
  alt?: string;
  caption?: string;
  href?: string;
  className?: string;
}

/**
 * ImageCard component - a variant of the ui-card for displaying images.
 * Uses the ui-card-image-cover and ui-card-image-content classes from globals.css.
 */
export default function ImageCard({
  src,
  alt = '',
  caption,
  href,
  className = '',
}: ImageCardProps) {
  return (
    <div className={`ui-card ui-card-image ${className}`}>
      <MediaImage src={src} alt={alt} href={href} />
      <div className="ui-card-image-content">
        {caption && <p className="ui-meta">{caption}</p>}
      </div>
    </div>
  );
}
