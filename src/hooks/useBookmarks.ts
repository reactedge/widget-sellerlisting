import {useEffect, useState} from "react";
import {z} from "zod";

const bookmarksSchema = z.object({
    sellerIds: z.array(z.string().trim().min(1)),
});

export function useBookmarks() {
    // Hosts opt in by publishing a snapshot, even when no sellers are saved.
    const [bookmarks, setBookmarks] = useState<ReadonlySet<string> | null>(null);

    useEffect(() => {
        function receive(event: Event) {
            if (!(event instanceof CustomEvent)) return;
            const parsed = bookmarksSchema.safeParse(event.detail);
            if (parsed.success) setBookmarks(new Set(parsed.data.sellerIds));
        }

        window.addEventListener("reactedge:bookmarks", receive);
        window.dispatchEvent(new CustomEvent("reactedge:request-bookmarks"));
        return () => window.removeEventListener("reactedge:bookmarks", receive);
    }, []);

    return bookmarks;
}

export function toggleBookmark(sellerId: string) {
    window.dispatchEvent(new CustomEvent("reactedge:bookmark-seller", {
        detail: {sellerId},
    }));
}
