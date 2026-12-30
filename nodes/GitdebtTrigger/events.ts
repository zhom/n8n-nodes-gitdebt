import type { IDataObject } from 'n8n-workflow';

export interface Day {
	date: string;
	total: number;
	delta: number;
}

export interface Memory extends IDataObject {
	/** The repository and settings that the rest belongs to. */
	key?: string;
	/** The highest milestone that started the workflow, or was reached before the first look. */
	milestone?: number;
	/** The last day that was checked for growth. */
	day?: string;
}

/** The milestones above `last` up to `stars`, for a step of `every` stars. */
export function milestones(stars: number, every: number, last: number): number[] {
	const reached: number[] = [];
	for (let next = last + every; next <= stars; next += every) reached.push(next);
	return reached;
}

/** The highest milestone at or below a star count. */
export const milestoneAt = (stars: number, every: number) => Math.floor(stars / every) * every;

/** The days after `last` up to `end` that gained at least `atLeast` stars. */
export function strongDays(series: Day[], atLeast: number, last: string, end: string): Day[] {
	return series.filter(({ date, delta }) => date > last && date <= end && delta >= atLeast);
}
