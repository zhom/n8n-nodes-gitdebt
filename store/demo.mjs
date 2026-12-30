/**
 * Plays the demo of both nodes for the n8n review in a real n8n, slowly enough to record the screen.
 * `node store/demo.mjs http://127.0.0.1:5700 SCREENSHOT_FOLDER`. Needs `playwright` and Chrome on the machine.
 */
import { chromium } from 'playwright';

const [url, out] = process.argv.slice(2);
const PACKAGE = 'n8n-nodes-gitdebt';
const TYPE = `${PACKAGE}.gitdebt`;

const browser = await chromium.launch({
	headless: false,
	executablePath: '/usr/bin/google-chrome',
	args: ['--window-size=1440,1000', '--window-position=0,0', '--kiosk', '--disable-infobars', '--no-first-run'],
	ignoreDefaultArgs: ['--enable-automation'],
});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
// n8n ties a session to the browser that signed in.
const browserId = () => (context.pages()[0] ? context.pages()[0].evaluate(() => localStorage.getItem('n8n-browserId') ?? 'demo') : 'demo');
const api = async (method, path, data) => {
	const answer = await context.request.fetch(`${url}/rest${path}`, { method, data, headers: { 'browser-id': await browserId() } });
	if (!answer.ok()) throw new Error(`${method} ${path}: ${answer.status()} ${(await answer.text()).slice(0, 300)}`);
	return (await answer.json()).data;
};
const person = { email: 'demo@example.com', password: 'Password1234', firstName: 'Demo', lastName: 'User' };
await api('POST', '/owner/setup', person);

// A recording does not show the pointer of a script, so the page draws one.
await context.addInitScript(() => {
	addEventListener('DOMContentLoaded', () => {
		const dot = document.createElement('div');
		dot.style.cssText =
			'position:fixed;z-index:2147483647;width:22px;height:22px;margin:-11px;border-radius:50%;background:#cc291fa0;border:2px solid #fff;pointer-events:none;left:-50px;top:-50px;transition:left .12s,top .12s';
		document.body.append(dot);
		addEventListener('mousemove', (event) => {
			dot.style.left = `${event.clientX}px`;
			dot.style.top = `${event.clientY}px`;
		}, true);
	});
});

const page = await context.newPage();
page.setDefaultTimeout(30_000);
const pause = (seconds) => page.waitForTimeout(seconds * 1_000);
const shot = (name) => page.screenshot({ path: `${out}/${name}.png` });
const fail = async (error) => {
	await shot('error');
	throw error;
};
const click = async (locator) => {
	const box = await locator.first().boundingBox();
	if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
	await pause(0.4);
	await locator.first().click();
};
const node = (name) => page.locator(`[data-test-id="canvas-node"][data-node-name="${name}"]`);

async function install() {
	await page.goto(`${url}/signin`);
	await page.locator('input[type="email"], input[name="emailOrLdapLoginId"]').first().fill(person.email);
	await page.locator('input[type="password"]').fill(person.password);
	await click(page.getByRole('button', { name: 'Sign in' }));
	await pause(4);
	await page.goto(`${url}/settings/community-nodes`);
	await pause(3);
	await click(page.getByRole('button', { name: /install/i }));
	await pause(1);
	await page.getByPlaceholder(/n8n-nodes/i).first().pressSequentially(PACKAGE, { delay: 60 });
	await click(page.locator('[role="dialog"] .el-checkbox, [role="dialog"] [role="checkbox"], [role="dialog"] label').filter({ hasText: /understand|risk/i }));
	await click(page.locator('[role="dialog"]').getByRole('button', { name: /^install/i }));
	await page.getByText(PACKAGE).last().waitFor({ timeout: 120_000 });
	await pause(8);
	await shot('1-installed');
}

async function firstNode() {
	await page.goto(`${url}/workflow/new`);
	await pause(4);
	await click(page.locator('[data-test-id="canvas-add-button"], [data-test-id="canvas-plus-button"]'));
	await pause(1);
	await page.locator('[data-test-id="node-creator-search-bar"], [data-test-id="node-creator"] input').first().pressSequentially('gitdebt', { delay: 90 });
	await pause(2);
	await shot('2-node-creator');
	await click(page.locator('[data-test-id="node-creator-item-name"], [data-test-id="item-iterator-item"]').filter({ hasText: /^\s*gitdebt/i }));
	await pause(2);
	await shot('3-actions');
	await click(page.getByText(/^Actions \(\d\)/));
	await pause(1.5);
	await shot('3-actions-open');
	await click(page.getByText('Get the health of a repository'));
	await pause(2);
	await page.locator('[data-test-id="parameter-input-repository"] input, [data-test-id="parameter-input-repository"] textarea').first().pressSequentially('n8n-io/n8n', { delay: 80 });
	await pause(1);
	await click(page.locator('[data-test-id="node-execute-button"]'));
	await pause(8);
	await shot('4-health');
	await click(page.getByText('JSON', { exact: true }).last());
	await pause(4);
	await shot('4-health-json');
	await page.keyboard.press('Escape');
	await pause(1.5);
}

async function run(name, seconds = 6) {
	await node(name).dblclick();
	await pause(2);
	await click(page.locator('[data-test-id="node-execute-button"]'));
	await page.getByText('Node executed successfully').last().waitFor({ timeout: 60_000 }).catch(() => {});
	await pause(seconds);
	await shot(name.toLowerCase().replaceAll(' ', '-'));
	await page.keyboard.press('Escape');
	await pause(1.2);
}

const make = (name, type, position, parameters) => ({ id: name, name, type, typeVersion: 1, position, parameters });

/** A workflow with every operation, the trigger, and an AI agent that has the node as a tool. */
async function prepare() {
	const { id } = await api('POST', '/workflows', {
		name: 'gitdebt: every operation',
		nodes: [
			make('Start', 'n8n-nodes-base.manualTrigger', [0, 0], {}),
			make('Find by Package', TYPE, [220, 0], { operation: 'getByPackage', system: 'npm', packageName: 'n8n-workflow' }),
			make('Star History', TYPE, [440, 0], { operation: 'getStars', repository: 'n8n-io/n8n', range: { from: '2026-12-01T00:00:00.000Z' } }),
			{ ...make('Report', TYPE, [660, 0], { operation: 'getReport', repository: 'n8n-io/n8n' }), executeOnce: true },
			{ ...make('Leaderboard', TYPE, [880, 0], { resource: 'leaderboard', operation: 'getAll', metric: 'velocity', window: 7, limit: 10, filters: { language: 'TypeScript' } }), executeOnce: true },
			make('gitdebt Trigger', `${TYPE}Trigger`, [0, 240], { repository: 'n8n-io/n8n', event: 'milestone', every: 1000, pollTimes: { item: [{ mode: 'everyHour' }] } }),
			make('Chat', '@n8n/n8n-nodes-langchain.chatTrigger', [300, 240], { options: {} }),
			{ ...make('AI Agent', '@n8n/n8n-nodes-langchain.agent', [520, 240], { options: {} }), typeVersion: 2 },
			make('gitdebt tool', `${TYPE}Tool`, [660, 460], {
				operation: 'getHealth',
				repository: "={{ $fromAI('Repository', 'The GitHub repository as owner/name', 'string') }}",
			}),
		],
		connections: {
			Start: { main: [[{ node: 'Find by Package', type: 'main', index: 0 }]] },
			'Find by Package': { main: [[{ node: 'Star History', type: 'main', index: 0 }]] },
			'Star History': { main: [[{ node: 'Report', type: 'main', index: 0 }]] },
			Report: { main: [[{ node: 'Leaderboard', type: 'main', index: 0 }]] },
			Chat: { main: [[{ node: 'AI Agent', type: 'main', index: 0 }]] },
			'gitdebt tool': { ai_tool: [[{ node: 'AI Agent', type: 'ai_tool', index: 0 }]] },
		},
		settings: { executionOrder: 'v1' },
		active: false,
	});
	return id;
}

try {
	await install();
	await firstNode();
	await page.goto(`${url}/workflow/${await prepare()}`);
	await node('Find by Package').waitFor();
	await pause(3);
	await shot('5-workflow');
	await run('Find by Package');
	await run('Star History');
	await run('Report');
	await run('Leaderboard');
	await run('gitdebt Trigger', 7);

	await node('gitdebt tool').dblclick();
	await pause(3);
	await shot('9-tool');
	await click(page.locator('[data-test-id="node-execute-button"]'));
	await pause(2);
	const field = page.locator('[role="dialog"] input').last();
	if (await field.isVisible().catch(() => false)) {
		await field.fill('facebook/react');
		await shot('10-tool-input');
		await click(page.locator('[role="dialog"]').getByRole('button', { name: /execute|test/i }).last());
	}
	await pause(8);
	await shot('11-tool-result');
	await page.keyboard.press('Escape');
	await pause(3);
} catch (error) {
	await fail(error);
} finally {
	await browser.close();
}
