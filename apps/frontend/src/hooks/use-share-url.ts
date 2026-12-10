'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { useBranding } from '@/hooks/use-branding';
import { useCreateShareLink } from '@/hooks/use-share-links';
import { ApiError } from '@/lib/api/client';
import { getSubdomainUrl } from '@/lib/root-domain';

export function useShareUrl() {
  const t = useTranslations('customers.detail');
  const { data: branding } = useBranding();
  const createShareLink = useCreateShareLink();
  const [shareUrl, setShareUrl] = useState<string | null>(null);

  async function resolveShareUrl(publicPath: string): Promise<string | null> {
    if (shareUrl) {
      return shareUrl;
    }
    if (!branding) {
      return `${window.location.origin}${publicPath}`;
    }
    try {
      const { code } = await createShareLink.mutateAsync(publicPath);
      const url = getSubdomainUrl(branding.slug, `/p/${code}`);
      setShareUrl(url);
      return url;
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : t('shareLinkFailed'));
      return null;
    }
  }

  return { shareUrl, resolveShareUrl };
}
