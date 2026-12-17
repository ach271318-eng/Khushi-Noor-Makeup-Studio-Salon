import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { PageMeta } from '../components/PageMeta';
import { SafeImage } from '../components/SafeImage';
import type { GalleryCategory, GalleryItem } from '../types/studio';

export function GalleryPage() {
  const { gallery, t } = useStudio();
  const [filter, setFilter] = useState<'all' | GalleryCategory>('all');
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxItem(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const filterTabs: { id: 'all' | GalleryCategory; label: string }[] = [
    { id: 'all', label: t('filterAll') },
    { id: 'bridal', label: t('filterBridal') },
    { id: 'party', label: t('filterParty') },
    { id: 'hair', label: t('filterHair') },
    { id: 'spa', label: t('filterSpa') },
    { id: 'manicure', label: t('filterManicure') },
    { id: 'studio', label: t('filterStudio') },
  ];

  const filteredItems =
    filter === 'all' ? gallery : gallery.filter((item) => item.category === filter);

  return (
    <>
      <PageMeta
        title="Gallery"
        description="Lookbook and studio photography from Khushi Noor Makeup Studio & Salon in Multan."
      />

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs text-[#A8854E] font-semibold tracking-wide mb-2">
              Lookbook
            </p>
            <h1 className="font-display text-3xl sm:text-5xl text-[#4A1F33]">
              {t('galleryHeading')}
            </h1>
          </div>

          <div
            role="tablist"
            aria-label="Gallery category filter"
            className="flex flex-wrap gap-1.5 bg-[#F3E7E1] p-1.5 rounded-lg"
          >
            {filterTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap btn-press ${
                  filter === tab.id
                    ? 'bg-[#4A1F33] text-[#FBF4F1]'
                    : 'text-[#22181C]/80 hover:text-[#4A1F33]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="py-16 text-center border border-[#4A1F33]/12 rounded-lg text-sm text-[#5B4A51]">
            No gallery items are listed under this category yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLightboxItem(item)}
                className="text-start group focus:outline-none"
              >
                <div className="aspect-[4/3] overflow-hidden rounded-lg bg-[#F3E7E1]">
                  {item.mediaType === 'video' ? (
                    <video
                      src={item.mediaUrl}
                      muted
                      loop
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <SafeImage
                      src={item.mediaUrl}
                      alt={item.altText}
                      fallbackTitle={item.title}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  )}
                </div>
                <div className="mt-3 flex items-baseline justify-between gap-4">
                  <h2 className="font-display text-lg text-[#22181C] group-hover:text-[#4A1F33]">
                    {item.title}
                  </h2>
                  <span className="text-xs text-[#A8854E] shrink-0">
                    {item.category}
                  </span>
                </div>
                {item.caption && (
                  <p className="text-xs text-[#5B4A51] mt-1 leading-relaxed">
                    {item.caption}
                  </p>
                )}
              </button>
            ))}
          </div>
        )}
      </section>

      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.title}
          className="fixed inset-0 z-50 bg-[#22181C]/92 flex items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-[#FBF4F1] rounded-lg overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxItem(null)}
              aria-label="Close lightbox"
              className="absolute top-3 end-3 z-10 p-2 rounded-full bg-[#22181C]/80 text-[#FBF4F1] hover:bg-[#4A1F33] btn-press"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="bg-[#22181C] max-h-[70vh] flex items-center justify-center overflow-hidden">
              {lightboxItem.mediaType === 'video' ? (
                <video
                  src={lightboxItem.mediaUrl}
                  controls
                  autoPlay
                  className="max-h-[70vh] w-full object-contain"
                />
              ) : (
                <SafeImage
                  src={lightboxItem.mediaUrl}
                  alt={lightboxItem.altText}
                  fallbackTitle={lightboxItem.title}
                  className="max-h-[70vh] w-full object-contain"
                />
              )}
            </div>
            <div className="p-5 sm:p-6">
              <p className="text-xs text-[#A8854E] font-semibold">
                {lightboxItem.category}
              </p>
              <h3 className="font-display text-xl text-[#4A1F33] mt-1">
                {lightboxItem.title}
              </h3>
              {lightboxItem.caption && (
                <p className="text-sm text-[#5B4A51] mt-1">
                  {lightboxItem.caption}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
