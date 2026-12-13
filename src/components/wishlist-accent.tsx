import { accentValue } from "@/lib/accent";

/**
 * Publishes the current wishlist accent to the document root so the brand mark
 * in the site header can pick it up. Everything inside the page already gets the
 * scoped --accent/--accent-ink variables; the header sits outside that wrapper.
 */
export function WishlistAccent({ color }: { color: string | null | undefined }) {
  const value = accentValue(color);
  if (!value) return null;

  return (
    <style
      dangerouslySetInnerHTML={{
        __html: `:root{--wishlist-accent:${value.accent};--wishlist-accent-ink:${value.ink}}`,
      }}
    />
  );
}
