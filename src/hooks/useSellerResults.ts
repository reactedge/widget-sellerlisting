import {useEffect, useState} from "react";
import {resultsSchema, type Seller} from "../domain/results.ts";

function filterChoices(sellers: Seller[], primaryOnly: boolean) {
    if (!primaryOnly) {
        const labels = new Set(sellers.flatMap(row => row.specialities));
        return [...labels].sort((a, b) => a.localeCompare(b)).map(name => ({name, description: ""}));
    }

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

export function useSellerResults(primaryOnly: boolean) {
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
    const choices = filterChoices(sellers, primaryOnly);
    const visible = selected ? sellers.filter(row =>
        primaryOnly ? row.category === selected : row.specialities.includes(selected)
    ) : sellers;
    return {waiting: results === null, visible, choices, selected, select};
}
