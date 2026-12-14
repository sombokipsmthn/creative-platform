import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { getPublishedPortfolio } from '@/app/p/[handle]/data';
import { getPublicCreatorByHandle } from '@/lib/portfolio/public-content';
import { PortfolioRenderer } from '@/components/portfolio-renderer';

interface PageProps {
  params: Promise<{ handle: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { handle } = await params;
  const creator = await getPublicCreatorByHandle(handle);

  if (!creator) {
    return {
      title: 'Portfolio Not Found',
      description: 'The requested portfolio could not be found.',
    };
  }

  const published = await getPublishedPortfolio(handle);
  if (!published) return { title: 'Portfolio Not Found', description: 'The requested portfolio is not published.' };
  const firstProjectCover = published.projects[0]?.media?.[0]?.displayUrl;

  return {
    title: `${creator.headline || `Portfolio of ${creator.name}`} | ${creator.name}`,
    description:
      creator.headline ||
      creator.bio ||
      `View the public portfolio of ${creator.name}. Photography, video, and creative projects.`,
    openGraph: {
      title: `${creator.headline || `Portfolio of ${creator.name}`} | ${creator.name}`,
      description:
        creator.headline ||
        creator.bio ||
        `View the public portfolio of ${creator.name}. Photography, video, and creative projects.`,
      type: 'website',
      images:
        firstProjectCover
          ? [{ url: firstProjectCover, width: 1200, height: 630, alt: `${creator.name} Portfolio` }]
          : [{ url: '/og-image.svg', width: 1200, height: 630, alt: `${creator.name} Portfolio` }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${creator.headline || `Portfolio of ${creator.name}`} | ${creator.name}`,
      description:
        creator.headline ||
        creator.bio ||
        `View the public portfolio of ${creator.name}. Photography, video, and creative projects.`,
      images: firstProjectCover ? [firstProjectCover] : ['/og-image.svg'],
    },
    alternates: {
      canonical: `/p/${handle}`,
    },
  };
}

export default async function PortfolioPage({ params }: PageProps) {
  const { handle } = await params;
  const published = await getPublishedPortfolio(handle);
  if (!published) notFound();
  permanentRedirect(`/p/${handle}`);
}