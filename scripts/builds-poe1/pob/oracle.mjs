/**
 * A warm PoB oracle process.
 *
 * `runOracle` used to spawn LuaJIT per measurement: ~1.9 s per call of which
 * ~1.6 s is HeadlessWrapper booting. This keeps one process alive per Node
 * process and sends it one request line per measurement, so a seed pays the
 * boot once instead of once per checkpoint.
 *
 * Requests are serialised here, not batched: a caller that wants two answers
 * gets them in the order it asked, which is what keeps a seed's evaluation
 * order - and therefore its report - identical to a cold run.
 *
 * PoB resets the build per request but its resident memory creeps up (~10 MB a
 * request before it plateaus), so the process is recycled after every
 * `maxRequests` (default 25) measurements. Recycling cannot change a result: a
 * fresh process is the strongest possible reset.
 */
import { spawn } from 'node:child_process';

export function startOracle({
  command,
  args,
  cwd,
  env,
  label = 'oracle',
  maxRequests = Number(process.env.ORACLE_REQUESTS ?? 25),
}) {
  let child;
  let stdoutBuffer = '';
  let stderrTail = '';
  let pending;
  let chain = Promise.resolve();
  let served = 0;
  let closed = false;

  const setRef = (on) => {
    for (const handle of [child, child?.stdin, child?.stdout, child?.stderr]) {
      if (!handle) continue;
      try {
        if (on) handle.ref();
        else handle.unref();
      } catch {
        // Already closed: nothing to hold open.
      }
    }
  };

  const settle = (error, value) => {
    const waiter = pending;
    pending = undefined;
    // Idle again: let the process exit instead of being held open by the warm
    // child. The next request refs the handles again before it awaits.
    setRef(false);
    if (!waiter) return;
    if (error) waiter.reject(error);
    else waiter.resolve(value);
  };

  const boot = () => {
    stdoutBuffer = '';
    stderrTail = '';
    const proc = spawn(command, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] });
    child = proc;
    proc.stdout.setEncoding('utf8');
    proc.stderr.setEncoding('utf8');
    proc.stdout.on('data', (chunk) => {
      stdoutBuffer += chunk;
      let index;
      while ((index = stdoutBuffer.indexOf('\n')) >= 0) {
        const line = stdoutBuffer.slice(0, index);
        stdoutBuffer = stdoutBuffer.slice(index + 1);
        if (!pending) continue;
        if (line.startsWith('RESULT ')) {
          let value;
          try {
            value = JSON.parse(line.slice('RESULT '.length));
          } catch (error) {
            settle(new Error(`${label}: unreadable RESULT line: ${error.message}`));
            continue;
          }
          settle(null, value);
        } else if (line.startsWith('ERROR ')) {
          settle(new Error(`${label}: ${line.slice('ERROR '.length)}`));
        }
        // Anything else is a WARN or DEBUG line from the oracle; the caller
        // reads the numbers, not the narration.
      }
    });
    proc.stderr.on('data', (chunk) => {
      stderrTail = (stderrTail + chunk).slice(-4000);
    });
    proc.on('error', (error) => {
      if (child !== proc) return;
      child = undefined;
      settle(error);
    });
    proc.on('exit', (code, signal) => {
      if (child !== proc) return;
      child = undefined;
      if (closed) return;
      settle(
        new Error(
          `${label} exited (${signal ?? `code ${code}`})` +
            (stderrTail ? `\n${stderrTail.trimEnd()}` : ''),
        ),
      );
    });
    setRef(false);
  };

  const retire = () => {
    const proc = child;
    // Detach first: the old process's exit handler must not touch the new one.
    child = undefined;
    if (!proc) return;
    proc.stdin.end();
    proc.kill();
  };

  const once = (request) =>
    new Promise((resolve, reject) => {
      if (!child) boot();
      pending = { resolve, reject };
      setRef(true);
      child.stdin.write(`${request}\n`, (error) => {
        if (error) settle(error);
      });
    });

  return {
    /** Resolves with the oracle's parsed RESULT for one request line. */
    run(request) {
      const result = chain.then(() => {
        if (served >= maxRequests) {
          retire();
          served = 0;
        }
        served += 1;
        return once(request);
      });
      // A failed request must not stall the queue: the next caller retries on a
      // fresh process if the old one is gone.
      chain = result.then(
        () => undefined,
        () => undefined,
      );
      return result;
    },
    close() {
      closed = true;
      retire();
    },
  };
}
