'use client';

import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { uploadProductImage } from '@/lib/productImageUpload';

export default function useProductImageUpload(user: User | null, productId?: string) {
  const request = useRef<AbortController | null>(null);
  const [upload, setUpload] = useState<{ user: User; productId?: string } | null>(null);
  const busy = !!upload && upload.user === user && upload.productId === productId;

  useEffect(() => () => {
    request.current?.abort();
    request.current = null;
  }, [user, productId]);

  async function start(file: File, onSuccess: (url: string) => void, onError: (message: string) => void) {
    if (!user || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setUpload({ user, productId });
    const timeout = window.setTimeout(() => controller.abort(), 65000);
    try {
      const url = await uploadProductImage(file, user, controller.signal);
      if (request.current === controller) onSuccess(url);
    } catch (error) {
      if (request.current === controller) {
        const knownError = error instanceof Error && error.constructor === Error;
        const message = controller.signal.aborted ? 'Fotoğraf yüklemesi zaman aşımına uğradı.' : knownError
          ? error.message : 'Fotoğraf yüklenemedi. Bağlantıyı kontrol edip yeniden deneyin.';
        onError(message);
      }
    } finally {
      window.clearTimeout(timeout);
      if (request.current === controller) {
        request.current = null;
        setUpload(null);
      }
    }
  }

  return { start, busy };
}
