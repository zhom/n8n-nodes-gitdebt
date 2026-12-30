import assert from 'node:assert/strict';
import { test } from 'node:test';
import { milestoneAt, milestones, strongDays } from '../nodes/GitdebtTrigger/events.ts';

test('each milestone between two looks counts once', () => {
	assert.deepEqual(milestones(1_250, 100, 1_000), [1_100, 1_200]);
	assert.deepEqual(milestones(1_250, 100, 1_200), []);
	assert.deepEqual(milestones(1_190, 100, 1_200), []);
	assert.equal(milestoneAt(1_250, 100), 1_200);
	assert.equal(milestoneAt(99, 100), 0);
});

test('a strong day is a complete day after the last look', () => {
	const series = [
		{ date: '2026-12-27', total: 60, delta: 60 },
		{ date: '2026-12-28', total: 130, delta: 70 },
		{ date: '2026-12-29', total: 140, delta: 10 },
		{ date: '2026-12-30', total: 240, delta: 100 },
	];
	assert.deepEqual(
		strongDays(series, 50, '2026-12-27', '2026-12-29').map((day) => day.date),
		['2026-12-28'],
	);
});
