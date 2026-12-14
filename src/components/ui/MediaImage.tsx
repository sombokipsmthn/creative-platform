import Image from 'next/image';
import { cn } from '@/lib/utils';

interface MediaImageProps {
  src: string;
  alt?: string;
  href?: string;
  className?: string;
  imageClassName?: string;
  sizes?: string;
}

/** Shared image frame used by gallery and portfolio media cards. */
export function MediaImage({
  src,
  alt = '',
  href,
  className,
  imageClassName,
  sizes = '(max-width: 768px) 100vw, 50vw',
}: MediaImageProps) {
  const image = (
    <div className={cn('ui-card-image-cover relative', className)}>
      <Image
        src={src}
        alt={alt}
        fill
        className={cn('object-cover', imageClassName)}
        loading="lazy"
        sizes={sizes}
      />
    </div>
  );

  return href ? <a href={href} className="block">{image}</a> : image;
}
