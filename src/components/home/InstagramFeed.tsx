import Image from "next/image";

const POSTS = [
  {
    id: "1",
    img: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=400&h=400&fit=crop&auto=format&q=75",
    alt: "Fashion outfit 1",
  },
  {
    id: "2",
    img: "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=400&h=400&fit=crop&auto=format&q=75",
    alt: "Fashion outfit 2",
  },
  {
    id: "3",
    img: "https://images.unsplash.com/photo-1509631179647-0177331693ae?w=400&h=400&fit=crop&auto=format&q=75",
    alt: "Fashion outfit 3",
  },
  {
    id: "4",
    img: "https://images.unsplash.com/photo-1469334031218-e382a71b716b?w=400&h=400&fit=crop&auto=format&q=75",
    alt: "Fashion outfit 4",
  },
  {
    id: "5",
    img: "https://images.unsplash.com/photo-1551803091-e20673f15770?w=400&h=400&fit=crop&auto=format&q=75",
    alt: "Fashion outfit 5",
  },
  {
    id: "6",
    img: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=400&h=400&fit=crop&auto=format&q=75",
    alt: "Fashion outfit 6",
  },
];

const IG_HANDLE = process.env.NEXT_PUBLIC_INSTAGRAM_HANDLE || "@lampsi.gh";
const IG_URL = `https://instagram.com/${IG_HANDLE.replace("@", "")}`;

export default function InstagramFeed() {
  return (
    <section className="py-12 border-t border-gray-100">
      <div className="container-store">
        <div className="text-center mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-gray-400 mb-1">Follow Us</p>
          <h2 className="text-2xl font-black">
            <a
              href={IG_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-brand-pink transition-colors"
            >
              {IG_HANDLE}
            </a>
          </h2>
          <p className="text-sm text-gray-500 mt-1">Tag us to be featured</p>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1">
          {POSTS.map((post) => (
            <a
              key={post.id}
              href={IG_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="block relative aspect-square overflow-hidden group bg-gray-100"
            >
              <Image
                src={post.img}
                alt={post.alt}
                fill
                className="object-cover transition-transform duration-500 group-hover:scale-110"
                sizes="(max-width: 640px) 33vw, 16vw"
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                <svg
                  viewBox="0 0 24 24"
                  className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                  fill="currentColor"
                >
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                </svg>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
