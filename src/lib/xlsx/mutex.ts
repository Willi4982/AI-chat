let mutex = Promise.resolve();

export async function withXlsxLock<T>(fn: () => Promise<T> | T): Promise<T> {
  let release: () => void = () => undefined;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });

  const prev = mutex;
  mutex = next;

  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}
