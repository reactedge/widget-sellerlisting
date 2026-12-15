import {useEffect, useState} from "react";
import {resultsSchema, type Seller} from "../domain/results.ts";

/** Groups sellers by primary category and lists each distinct subcategory as descriptive text under its filter. */
function filterChoices(sellers: Seller[]) {
    const categories = new Map<string, Set<string>>();
    for (const {category, specialities} of sellers) {
        const details = categories.get(category) ?? new Set<string>();
        for (const name of specialities) {
            if (name !== category) details.add(name);
        }
        categories.set(category, details);
    }
    return [...categories].sort(([a], [b]) => a.localeCompare(b)).map(([name, details]) => ({
        name,
        description: [...details].sort((a, b) => a.localeCompare(b)).join(" · "),
    }));
}

export function useSellerResults() {
    const [results, setResults] = useState<Seller[] | null>(null);
    const [selected, select] = useState("");

    useEffect(() => {
        function receive(event: Event) {
            if (!(event instanceof CustomEvent)) return;
            const parsed = resultsSchema.safeParse(event.detail);
            if (!parsed.success) return;

            setResults(parsed.data.sellers);
            select("");
        }

        window.addEventListener("reactedge:seller-results", receive);
        window.dispatchEvent(new CustomEvent("reactedge:request-seller-results"));
        return () => window.removeEventListener("reactedge:seller-results", receive);
    }, []);

    const sellers = results ?? [];
    const choices = filterChoices(sellers);
    const visible = selected ? sellers.filter(row => row.category === selected) : sellers;
    return {waiting: results === null, visible, choices, selected, select};
}
