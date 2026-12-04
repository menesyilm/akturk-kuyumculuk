'use client';

import { useState } from 'react';
import Image, { type ImageProps } from 'next/image';
import cloudinaryImageLoader from '@/lib/cloudinaryImageLoader';

interface ImageWithLoaderProps extends ImageProps {
  showPlaceholder?: boolean;
}

export default function ImageWithLoader(props: ImageWithLoaderProps) {
  const imageKey = typeof props.src === 'string' ? props.src : JSON.stringify(props.src);
  return <ImageWithLoaderContent key={imageKey} {...props} />;
}

function ImageWithLoaderContent({
  alt,
  className = '',
  showPlaceholder = true,
  onError,
  onLoad,
  loader,
  src,
  style,
  ...props
}: ImageWithLoaderProps) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'failed'>('loading');

  if (!src || status === 'failed') {
    return showPlaceholder ? (
      <p className="absolute inset-0 grid place-items-center bg-[#ded5c8] px-4 text-center text-sm text-[#10211e]" role="status">
        Görsel yüklenemedi.
      </p>
    ) : null;
  }

  const useCloudinary = typeof src === 'string'
    && src.startsWith('https://res.cloudinary.com/dyhd8ltve/image/upload/');
  return (
    <>
      {showPlaceholder && status === 'loading' && (
        <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center bg-brand-black">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-brand-gold/30 border-t-brand-gold" />
        </div>
      )}
      <Image
        {...props}
        alt={alt}
        loader={loader ?? (useCloudinary ? cloudinaryImageLoader : undefined)}
        src={src}
        className={className}
        style={{ ...style, opacity: status === 'loaded' ? style?.opacity : 0 }}
        onLoad={(event) => {
          setStatus('loaded');
          onLoad?.(event);
        }}
        onError={(event) => {
          setStatus('failed');
          onError?.(event);
        }}
      />
    </>
  );
}
