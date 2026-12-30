/** Checks the result of `test/workflow.json`. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const output = readFileSync(process.argv[2], 'utf8');
const { data } = JSON.parse(output.slice(output.indexOf('{')));
const items = (name) => {
	const [run] = data.resultData.runData[name];
	assert.equal(run.error, undefined, `${name}: ${run.error?.message}`);
	return run.data.main[0].map((item) => item.json);
};

const [health] = items('Health');
assert.equal(health.repo, 'n8n-io/n8n');
assert.ok(health.stars > 100_000 && health.commits_window > 0);
const days = items('Stars');
assert.equal(days.length, 7);
assert.deepEqual(Object.keys(days[0]), ['repo', 'date', 'stars', 'gained']);
assert.equal(days[0].date, '2026-12-01');
assert.match(items('Report')[0].markdown, /^# n8n-io\/n8n/);
assert.equal(items('Package')[0].repo, 'n8n-io/n8n');
const board = items('Board');
assert.equal(board.length, 3);
assert.ok(board.every((repo) => repo.language === 'TypeScript'));
assert.match(items('Missing')[0].error, /no public repository zhom\/doesnotexist99/);
console.log(`ok: ${health.stars} stars, first on the board: ${board[0].repo}`);
