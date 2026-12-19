"use client";

import { useEffect, useState } from "react";

const GIPHY_KEY = process.env.NEXT_PUBLIC_GIPHY_API_KEY;

type GiphyItem = {
  id: string;
  title: string;
  images: {
    fixed_width: { url: string; width: string; height: string };
  };
};

type GifPickerProps = {
  onSelect: (gifUrl: string) => void;
  onClose: () => void;
};

export default function GifPicker({ onSelect, onClose }: GifPickerProps) {
  const [query, setQuery] = useState("");
  const [gifs, setGifs] = useState<GiphyItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!GIPHY_KEY) {
      setError("GIPHY API key set cheyyaledu.");
      return;
    }

    const controller = new AbortController();
    // Input aagaka 400ms wait chesi request pampali
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const q = query.trim();
        const endpoint = q
          ? `https://api.giphy.com/v1/gifs/search?q=${encodeURIComponent(q)}`
          : "https://api.giphy.com/v1/gifs/trending?";

        const res = await fetch(
          `${endpoint}&api_key=${GIPHY_KEY}&limit=20&rating=g`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error("GIPHY request failed");

        const json: { data: GiphyItem[] } = await res.json();
        setGifs(json.data);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setError("GIFs load avvaledu. Malli try cheyyandi.");
        }
      } finally {
        setLoading(false);
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return (
    <div className="fixed inset-0 z-[60] flex flex-col justify-end bg-black/40">
      <button type="button" aria-label="Close GIF picker" onClick={onClose} className="flex-1" />

      <div className="flex max-h-[70vh] flex-col rounded-t-3xl bg-white p-4 pb-[env(safe-area-inset-bottom)]">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search GIPHY"
          className="mb-3 w-full rounded-full bg-neutral-100 px-4 py-2 text-sm outline-none placeholder:text-neutral-400"
        />

        {error && <p className="py-6 text-center text-sm text-red-500">{error}</p>}
        {loading && <p className="py-6 text-center text-sm text-neutral-500">Loading...</p>}

        {!loading && !error && (
          <div className="grid grid-cols-2 gap-2 overflow-y-auto">
            {gifs.map((gif) => (
              <button
                key={gif.id}
                type="button"
                onClick={() => onSelect(gif.images.fixed_width.url)}
                className="overflow-hidden rounded-xl bg-neutral-100"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={gif.images.fixed_width.url}
                  alt={gif.title || "GIF"}
                  loading="lazy"
                  className="h-auto w-full object-cover"
                />
              </button>
            ))}
          </div>
        )}

        <div className="flex justify-end pt-3">
          <span className="rounded-md bg-black px-2 py-1 text-[10px] font-bold text-white">GIPHY</span>
        </div>
      </div>
    </div>
  );
}
