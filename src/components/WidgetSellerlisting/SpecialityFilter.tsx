import type {WidgetConfig} from "../../bootstrap/config/Config.ts";
import {specialityIcon} from "./specialityIcon.ts";

interface Props {
    titleId: string;
    filterOrientation: WidgetConfig["data"]["theme"];
    choices: {name: string; description: string}[];
    selected: string;
    select: (value: string) => void;
}

export function SpecialityFilter({titleId, choices, selected, select, filterOrientation}: Props) {
    const vertical = filterOrientation === "vertical";
    const reset = {name: "", description: ""};
    return (
        <section className="specialityFilter" role="group" aria-labelledby={titleId}>
            {[reset, ...choices].map(({name, description}, index) => (
                <button key={name} type="button" aria-pressed={selected === name}
                        aria-label={description ? name : undefined} aria-describedby={description ? `${titleId}-detail-${index}` : undefined}
                        onClick={() => select(name)}>
                    {vertical ? (
                        <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                    ) : (
                        <svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true">
                            <path d={specialityIcon(name)} />
                        </svg>
                    )}
                    <span className="categoryLabel">
                        {name || (vertical ? "All categories" : "All trades")}
                        {description && <small id={`${titleId}-detail-${index}`}>{description}</small>}
                    </span>
                    {vertical && <span aria-hidden="true">↗</span>}
                </button>
            ))}
        </section>
    );
}
