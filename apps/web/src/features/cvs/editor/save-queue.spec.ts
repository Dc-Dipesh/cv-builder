import { type CvData, emptyCvData, type UpdateCvInput } from '@europass/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { SaveQueue } from './save-queue';

const named = (firstName: string): CvData => {
  const data = emptyCvData();
  data.personal.firstName = firstName;
  return data;
};
const offline = () => new ApiError('Offline', null, 'NETWORK');
const conflict = () => new ApiError('Conflict', 409, 'CV_REVISION_CONFLICT');

/** A server that only accepts the current revision, like the real one. */
function setup() {
  const server = { revision: 1, running: 0, maxRunning: 0 };
  const save = vi.fn(async (input: UpdateCvInput) => {
    server.running += 1;
    server.maxRunning = Math.max(server.maxRunning, server.running);
    await new Promise((resolve) => setTimeout(resolve, 100));
    server.running -= 1;
    if (input.revision !== server.revision) throw conflict();
    server.revision += 1;
    return { revision: server.revision };
  });
  const queue = new SaveQueue({ revision: 1, save, delay: 1000, retryDelays: [2000, 5000] });
  return { queue, save, server };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('SaveQueue', () => {
  it('waits for a pause and sends the latest value once', async () => {
    const { queue, save } = setup();
    for (const name of ['A', 'As', 'Ash', 'Asha']) {
      queue.push({ data: named(name) });
      await vi.advanceTimersByTimeAsync(300);
    }
    expect(save).not.toHaveBeenCalled();
    expect(queue.getState().status).toBe('pending');
    await vi.advanceTimersByTimeAsync(1200);
    expect(save).toHaveBeenCalledOnce();
    expect(save.mock.calls[0]?.[0].data?.personal.firstName).toBe('Asha');
    expect(queue.getState().status).toBe('saved');
  });

  it('never has two saves under way, and combines what changes meanwhile', async () => {
    const { queue, save, server } = setup();
    queue.push({ title: 'One' });
    const first = queue.flush();
    await vi.advanceTimersByTimeAsync(50);
    queue.push({ title: 'Two' });
    queue.push({ data: named('Asha') });
    const second = queue.flush();
    await vi.advanceTimersByTimeAsync(500);
    await Promise.all([first, second]);
    expect(server.maxRunning).toBe(1);
    expect(save).toHaveBeenCalledTimes(2);
    expect(save.mock.calls[1]?.[0]).toEqual({ title: 'Two', data: named('Asha'), revision: 2 });
    expect(queue.hasUnsavedChanges).toBe(false);
  });

  it('keeps changes after a failure and tries again by itself', async () => {
    const { queue, save } = setup();
    save.mockRejectedValueOnce(offline());
    queue.push({ title: 'Kept', data: named('Old') });
    await vi.advanceTimersByTimeAsync(1001);
    expect(queue.getState()).toEqual({ status: 'error', message: 'Offline', willRetry: true });
    expect(queue.hasUnsavedChanges).toBe(true);
    queue.push({ data: named('New') });
    await vi.advanceTimersByTimeAsync(2200);
    expect(save).toHaveBeenLastCalledWith({ title: 'Kept', data: named('New'), revision: 1 });
    expect(queue.getState().status).toBe('saved');
  });

  it('does not repeat a request the server will never accept', async () => {
    const { queue, save } = setup();
    save.mockRejectedValueOnce(new ApiError('Too long', 400, 'VALIDATION_FAILED'));
    queue.push({ title: 'x' });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(save).toHaveBeenCalledOnce();
    expect(queue.getState()).toMatchObject({ status: 'error', willRetry: false });
  });

  it('stops at a conflict until someone decides', async () => {
    const { queue, save, server } = setup();
    server.revision = 7;
    queue.push({ title: 'Mine' });
    await vi.advanceTimersByTimeAsync(1200);
    expect(queue.getState().status).toBe('conflict');
    queue.push({ title: 'Mine, edited' });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(save).toHaveBeenCalledOnce();
    await expect(queue.flush()).rejects.toMatchObject({ code: 'CV_REVISION_CONFLICT' });

    const settled = queue.overwrite(7);
    await vi.advanceTimersByTimeAsync(200);
    await settled;
    expect(save).toHaveBeenLastCalledWith({ title: 'Mine, edited', revision: 7 });
    expect(queue.getState().status).toBe('saved');
  });

  it('saves before an exclusive task and holds later changes back until it is done', async () => {
    const { queue, save } = setup();
    queue.push({ title: 'Before' });
    const seen: number[] = [];
    const task = queue.exclusive(async (revision) => {
      seen.push(revision);
      queue.push({ title: 'During' });
      await new Promise((resolve) => setTimeout(resolve, 5000));
      expect(save).toHaveBeenCalledOnce();
      return 'done';
    });
    await vi.advanceTimersByTimeAsync(5100);
    await expect(task).resolves.toBe('done');
    expect(seen).toEqual([2]);
    await vi.advanceTimersByTimeAsync(200);
    expect(save).toHaveBeenLastCalledWith({ title: 'During', revision: 2 });
  });

  it('does not run an exclusive task on top of changes it could not save', async () => {
    const { queue, save } = setup();
    save.mockRejectedValueOnce(offline());
    queue.push({ title: 'x' });
    const task = vi.fn();
    await expect(queue.exclusive(task)).rejects.toThrow('Offline');
    expect(task).not.toHaveBeenCalled();
  });
});
