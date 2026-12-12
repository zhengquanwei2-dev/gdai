// Managed releases remain readable after relinquishing execution ownership.
export let runtimeDetached = false;
export function setRuntimeDetached(value) { runtimeDetached = Boolean(value); }
