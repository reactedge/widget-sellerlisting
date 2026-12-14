import type {Seller} from "../../domain/results.ts";
import {toggleBookmark} from "../../hooks/useBookmarks.ts";

export function SellerCard({seller, saved}: {seller: Seller; saved: boolean | undefined}) {
    const [category, ...specialities] = seller.specialities;

    return (
        <li className="sellerCard">
            <header>
                <p className="sellerCategory">{category}</p>
                <h3>{seller.name}</h3>
            </header>
            {specialities.length > 0 && (
                <ul className="specialities" aria-label="Specialities">
                    {specialities.map(name => <li key={name}>{name}</li>)}
                </ul>
            )}
            {seller.description && <p>{seller.description}</p>}
            {seller.distance != null && <span>{seller.distance.toFixed(1)} km away</span>}
            {saved !== undefined && (
                <button
                    className="sellerBookmark"
                    type="button"
                    aria-label={`Save ${seller.name}`}
                    aria-pressed={saved}
                    onClick={() => toggleBookmark(seller.id)}
                >
                    <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">
                        <path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-5z" />
                    </svg>
                    {saved ? "Saved" : "Save"}
                </button>
            )}
            {seller.website && (
                <a href={seller.website} target="_blank" rel="noopener noreferrer">
                    Visit {seller.name}
                </a>
            )}
        </li>
    );
}
