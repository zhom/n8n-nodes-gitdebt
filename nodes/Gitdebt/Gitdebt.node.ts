import {
	NodeConnectionTypes,
	NodeOperationError,
	type IDataObject,
	type IExecuteFunctions,
	type INodeExecutionData,
	type INodeType,
	type INodeTypeDescription,
} from 'n8n-workflow';

import { get, report, repository } from './api';

type Operation = (this: IExecuteFunctions, index: number) => Promise<IDataObject | IDataObject[]>;

const day = (value: string) => (value ? value.slice(0, 10) : undefined);

const OPERATIONS: Record<string, Record<string, Operation>> = {
	repository: {
		async getHealth(index) {
			const slug = repository.call(this, this.getNodeParameter('repository', index) as string, index);
			await report.call(this, slug, index);
			return await get.call(this, `/api/repos/${slug}/health.json`, {}, index);
		},
		async getStars(index) {
			const slug = repository.call(this, this.getNodeParameter('repository', index) as string, index);
			await report.call(this, slug, index);
			const range = this.getNodeParameter('range', index) as { from?: string; to?: string };
			const history = await get.call(
				this,
				`/api/repos/${slug}/stars.json`,
				{ from: day(range.from ?? ''), to: day(range.to ?? '') },
				index,
			);
			return (history.series as IDataObject[]).map(({ date, total, delta }) => ({
				repo: slug,
				date,
				stars: total,
				gained: delta,
			}));
		},
		async getReport(index) {
			const slug = repository.call(this, this.getNodeParameter('repository', index) as string, index);
			return { repo: slug, markdown: await report.call(this, slug, index) };
		},
		async getByPackage(index) {
			const system = this.getNodeParameter('system', index) as string;
			const name = (this.getNodeParameter('packageName', index) as string).trim();
			const path = name.split('/').map(encodeURIComponent).join('/');
			return await get.call(this, `/api/packages/${system}/${path}`, {}, index);
		},
	},
	leaderboard: {
		async getAll(index) {
			const metric = this.getNodeParameter('metric', index) as string;
			const { language } = this.getNodeParameter('filters', index) as { language?: string };
			const board = await get.call(
				this,
				'/api/leaderboard.json',
				{
					metric,
					window: metric === 'velocity' ? (this.getNodeParameter('window', index) as number) : undefined,
					language: language || undefined,
					per: this.getNodeParameter('limit', index) as number,
				},
				index,
			);
			return board.repos as IDataObject[];
		},
	},
};

export class Gitdebt implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'gitdebt',
		name: 'gitdebt',
		icon: { light: 'file:../../icons/gitdebt.svg', dark: 'file:../../icons/gitdebt.dark.svg' },
		group: ['input'],
		version: 1,
		subtitle: '={{ $parameter["operation"] + ": " + $parameter["resource"] }}',
		description: 'Read the star history and health of public GitHub repositories',
		defaults: { name: 'gitdebt' },
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		usableAsTool: true,
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Leaderboard', value: 'leaderboard', description: 'The GitHub repositories with the most or fastest stars' },
					{ name: 'Repository', value: 'repository' },
				],
				default: 'repository',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['repository'] } },
				options: [
					{
						name: 'Find by Package',
						value: 'getByPackage',
						action: 'Find the repository of a package',
						description: 'Get the GitHub repository of an npm, PyPI, Cargo, Go, Maven, NuGet or RubyGems package',
					},
					{
						name: 'Get Health',
						value: 'getHealth',
						action: 'Get the health of a repository',
						description: 'Get the stars, recent commits, contributors and last commit day',
					},
					{
						name: 'Get Report',
						value: 'getReport',
						action: 'Get the report of a repository',
						description: 'Get the whole report as Markdown, for an AI model or a message',
					},
					{
						name: 'Get Star History',
						value: 'getStars',
						action: 'Get the star history of a repository',
						description: 'Get the stars for each day, one item for each day',
					},
				],
				default: 'getHealth',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['leaderboard'] } },
				options: [
					{
						name: 'Get Many',
						value: 'getAll',
						action: 'Get many leaderboard repositories',
						description: 'Get the first repositories of a leaderboard',
					},
				],
				default: 'getAll',
			},
			{
				displayName: 'Repository',
				name: 'repository',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'e.g. n8n-io/n8n',
				description: 'The owner and the name, or the GitHub address. The repository must be public.',
				displayOptions: {
					show: { resource: ['repository'], operation: ['getHealth', 'getReport', 'getStars'] },
				},
			},
			{
				displayName: 'Dates',
				name: 'range',
				type: 'collection',
				placeholder: 'Add date',
				default: {},
				displayOptions: { show: { resource: ['repository'], operation: ['getStars'] } },
				options: [
					{
						displayName: 'From',
						name: 'from',
						type: 'dateTime',
						default: '',
						description: 'The first day. Without it, the history starts at the first star.',
					},
					{
						displayName: 'To',
						name: 'to',
						type: 'dateTime',
						default: '',
						description: 'The last day. Without it, the history ends today.',
					},
				],
			},
			{
				displayName: 'Registry',
				name: 'system',
				type: 'options',
				required: true,
				options: [
					{ name: 'Cargo', value: 'cargo' },
					{ name: 'Go', value: 'go' },
					{ name: 'Maven', value: 'maven' },
					{ name: 'Npm', value: 'npm' },
					{ name: 'NuGet', value: 'nuget' },
					{ name: 'PyPI', value: 'pypi' },
					{ name: 'RubyGems', value: 'rubygems' },
				],
				default: 'npm',
				displayOptions: { show: { resource: ['repository'], operation: ['getByPackage'] } },
			},
			{
				displayName: 'Package Name',
				name: 'packageName',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'e.g. n8n-workflow',
				description: 'The name in the registry. For Maven, write group:artifact.',
				displayOptions: { show: { resource: ['repository'], operation: ['getByPackage'] } },
			},
			{
				displayName: 'Order By',
				name: 'metric',
				type: 'options',
				required: true,
				options: [
					{ name: 'Stars Gained', value: 'velocity' },
					{ name: 'Total Stars', value: 'stars' },
				],
				default: 'velocity',
				displayOptions: { show: { resource: ['leaderboard'], operation: ['getAll'] } },
			},
			{
				displayName: 'Gained In',
				name: 'window',
				type: 'options',
				required: true,
				options: [
					{ name: '1 Day', value: 1 },
					{ name: '30 Days', value: 30 },
					{ name: '365 Days', value: 365 },
					{ name: '7 Days', value: 7 },
				],
				default: 7,
				displayOptions: { show: { resource: ['leaderboard'], operation: ['getAll'], metric: ['velocity'] } },
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 100 },
				default: 50,
				description: 'Max number of results to return',
				displayOptions: { show: { resource: ['leaderboard'], operation: ['getAll'] } },
			},
			{
				displayName: 'Filters',
				name: 'filters',
				type: 'collection',
				placeholder: 'Add filter',
				default: {},
				displayOptions: { show: { resource: ['leaderboard'], operation: ['getAll'] } },
				options: [
					{
						displayName: 'Language',
						name: 'language',
						type: 'string',
						default: '',
						placeholder: 'e.g. TypeScript',
						description: 'Only repositories with this main language',
					},
				],
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items: INodeExecutionData[] = [];
		for (let index = 0; index < this.getInputData().length; index++) {
			try {
				const resource = this.getNodeParameter('resource', index) as string;
				const operation = this.getNodeParameter('operation', index) as string;
				const result = await OPERATIONS[resource][operation].call(this, index);
				for (const json of Array.isArray(result) ? result : [result]) {
					items.push({ json, pairedItem: { item: index } });
				}
			} catch (error) {
				if (!this.continueOnFail()) {
					// `api.ts` throws node errors already. n8n keeps the first one when it wraps it again.
					throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: index });
				}
				items.push({ json: { error: (error as Error).message }, pairedItem: { item: index } });
			}
		}
		return [items];
	}
}
