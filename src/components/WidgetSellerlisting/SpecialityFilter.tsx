import {specialityIcon} from "./specialityIcon.ts";

interface Props {
    titleId: string;
    vertical: boolean;
    choices: string[];
    selected: string;
    select: (value: string) => void;
}

export function SpecialityFilter({titleId, choices, selected, select, vertical}: Props) {
    return (
        <section className="specialityFilter" role="group" aria-labelledby={titleId}>
            {["", ...choices].map((choice, index) => (
                <button key={choice} type="button" aria-pressed={selected === choice}
                        onClick={() => select(choice)}>
                    {vertical ? (
                        <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                    ) : (
                        <svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true">
                            <path d={specialityIcon(choice)} />
                        </svg>
                    )}
                    {choice || (vertical ? "All specialities" : "All trades")}
                    {vertical && <span aria-hidden="true">↗</span>}
                </button>
            ))}
        </section>
    );
}
