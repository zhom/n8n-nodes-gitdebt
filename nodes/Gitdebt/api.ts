import {
	NodeApiError,
	NodeOperationError,
	sleep,
	type IDataObject,
	type IExecuteFunctions,
	type IPollFunctions,
	type JsonObject,
} from 'n8n-workflow';

const BASE_URL = 'https://api.gitdebt.com';
const POLL_MS = 5_000;
const WAIT_MS = 90_000;

type Context = IExecuteFunctions | IPollFunctions;

interface Answer {
	statusCode: number;
	body: IDataObject | string;
}

/** A GET request. The API needs no key, so there is no credential. */
async function read(this: Context, path: string, qs: IDataObject = {}): Promise<Answer> {
	try {
		return (await this.helpers.httpRequest({
			method: 'GET',
			url: `${BASE_URL}${path}`,
			qs,
			json: !path.endsWith('.md'),
			returnFullResponse: true,
			ignoreHttpStatusErrors: true,
		})) as Answer;
	} catch (error) {
		throw new NodeApiError(this.getNode(), error as JsonObject);
	}
}

function refuse(this: Context, answer: Answer, what: string, itemIndex: number): never {
	const reason =
		answer.statusCode === 429
			? 'gitdebt gets too many requests from this address. Try again in a minute.'
			: `gitdebt answered ${answer.statusCode} for ${what}.`;
	const detail = typeof answer.body === 'object' ? (answer.body?.error as string) : undefined;
	throw new NodeOperationError(this.getNode(), reason, { description: detail, itemIndex });
}

export async function get(
	this: Context,
	path: string,
	qs: IDataObject = {},
	itemIndex = 0,
): Promise<IDataObject> {
	const answer = await read.call(this, path, qs);
	if (answer.statusCode !== 200) refuse.call(this, answer, path, itemIndex);
	return answer.body as IDataObject;
}

/** `owner/repo` from a name or a GitHub address. */
export function slugOf(value: string): string | null {
	const match = /^(?:https?:\/\/)?(?:www\.)?(?:github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(
		value.trim(),
	);
	return match ? `${match[1]}/${match[2]}` : null;
}

export function repository(this: Context, value: string, itemIndex = 0): string {
	const slug = slugOf(value);
	if (slug) return slug;
	throw new NodeOperationError(this.getNode(), `"${value}" is not a repository`, {
		description: 'Write the owner and the name, for example n8n-io/n8n',
		itemIndex,
	});
}

/**
 * The Markdown report of a repository. This request also puts a repository
 * that gitdebt does not know in its queue, so it comes before all others.
 */
export async function report(this: Context, slug: string, itemIndex = 0): Promise<string> {
	const path = `/api/repos/${slug}/report.md`;
	let answer = await read.call(this, path);
	for (let waited = 0; answer.statusCode === 202 && waited < WAIT_MS; waited += POLL_MS) {
		await sleep(POLL_MS);
		answer = await read.call(this, path);
	}
	if (answer.statusCode === 200) return answer.body as string;
	if (answer.statusCode === 202) {
		throw new NodeOperationError(this.getNode(), `gitdebt still reads ${slug}`, {
			description: 'gitdebt reads a repository when somebody asks for it the first time. Try again in a minute.',
			itemIndex,
		});
	}
	if (answer.statusCode === 404) {
		throw new NodeOperationError(this.getNode(), `GitHub has no public repository ${slug}`, {
			description: 'Check the owner and the name. gitdebt reads public repositories only.',
			itemIndex,
		});
	}
	return refuse.call(this, answer, slug, itemIndex);
}
