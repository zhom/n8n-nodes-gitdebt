import {
	NodeConnectionTypes,
	type IDataObject,
	type INodeExecutionData,
	type INodeType,
	type INodeTypeDescription,
	type IPollFunctions,
} from 'n8n-workflow';

import { get, report, repository } from '../Gitdebt/api';
import { milestoneAt, milestones, strongDays, type Day, type Memory } from './events';

const DAY_MS = 86_400_000;
const dayAt = (time: number) => new Date(time).toISOString().slice(0, 10);

export class GitdebtTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'gitdebt Trigger',
		name: 'gitdebtTrigger',
		icon: { light: 'file:../../icons/gitdebt.svg', dark: 'file:../../icons/gitdebt.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{ $parameter["repository"] }}',
		description: 'Starts a workflow when a public GitHub repository reaches a star milestone or has a strong day',
		defaults: { name: 'gitdebt Trigger' },
		polling: true,
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		properties: [
			{
				displayName: 'Repository',
				name: 'repository',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'e.g. n8n-io/n8n',
				description: 'The owner and the name, or the GitHub address. The repository must be public.',
			},
			{
				displayName: 'Event',
				name: 'event',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Star Milestone',
						value: 'milestone',
						description: 'The stars pass the next step, for example 1,100 for a step of 100',
					},
					{
						name: 'Strong Day',
						value: 'day',
						description: 'The repository gained at least this number of stars on one day',
					},
				],
				default: 'milestone',
			},
			{
				displayName: 'Every',
				name: 'every',
				type: 'number',
				required: true,
				typeOptions: { minValue: 1 },
				default: 100,
				description: 'The number of stars between two milestones',
				displayOptions: { show: { event: ['milestone'] } },
			},
			{
				displayName: 'At Least',
				name: 'atLeast',
				type: 'number',
				required: true,
				typeOptions: { minValue: 1 },
				default: 50,
				description: 'The number of stars that makes a day strong. A day is checked one day after its end, when its count is complete.',
				displayOptions: { show: { event: ['day'] } },
			},
		],
	};

	async poll(this: IPollFunctions): Promise<INodeExecutionData[][] | null> {
		const slug = repository.call(this, this.getNodeParameter('repository') as string);
		const event = this.getNodeParameter('event') as string;
		const step = this.getNodeParameter(event === 'milestone' ? 'every' : 'atLeast') as number;
		const memory = this.getWorkflowStaticData('node') as Memory;
		const key = `${slug.toLowerCase()} ${event} ${step}`;
		const known = memory.key === key;
		const manual = this.getMode() === 'manual';

		// The report makes gitdebt read a repository again when its stars are old.
		await report.call(this, slug);
		const now = Date.now();
		const history = await get.call(this, `/api/repos/${slug}/stars.json`, { from: dayAt(now - 14 * DAY_MS) });
		const stars = history.total_stars as number;
		const series = history.series as unknown as Day[];
		const base = { repo: slug, url: `https://gitdebt.com/${slug}?ref=n8n` };

		let found: IDataObject[];
		if (event === 'milestone') {
			const last = known ? (memory.milestone ?? 0) : milestoneAt(stars, step);
			found = milestones(stars, step, last).map((milestone) => ({ ...base, event, milestone, stars }));
			if (manual && found.length === 0) {
				found = [{ ...base, event, milestone: milestoneAt(stars, step), stars }];
			}
			// A repository can lose stars. The same milestone starts the workflow once.
			if (!manual) memory.milestone = Math.max(last, milestoneAt(stars, step));
		} else {
			// Stars of yesterday can still arrive, so a day counts one day after its end.
			const complete = dayAt(now - 2 * DAY_MS);
			const last = known ? (memory.day ?? complete) : complete;
			const days = manual ? series.slice(-1) : strongDays(series, step, last, complete);
			found = days.map(({ date, total, delta }) => ({ ...base, event, date, gained: delta, stars: total }));
			if (!manual) memory.day = complete;
		}
		if (!manual) memory.key = key;
		return found.length > 0 ? [this.helpers.returnJsonArray(found)] : null;
	}
}
