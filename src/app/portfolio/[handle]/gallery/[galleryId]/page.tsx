import { notFound } from 'next/navigation'
import { getPublishedPortfolio } from '@/app/p/[handle]/data'
import GalleryDetail from './viewer'

type Props = { params: Promise<{ handle: string; galleryId: string }> }

export default async function PublicPortfolioGalleryPage({ params }: Props) {
  const { handle, galleryId } = await params
  const portfolio = await getPublishedPortfolio(handle)
  const project = portfolio?.projects.find((item) => item.id === `gallery-${galleryId}`)
  if (!project) notFound()

  return <GalleryDetail handle={handle} title={project.name} description={project.description ?? undefined}
    media={project.media.map(({ id, filename, displayUrl, thumbnailUrl, mimeType }) => ({
      id, filename, displayUrl, thumbnailUrl, mimeType,
    }))} />
}
