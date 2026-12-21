// MiliFork never registers itself to start with the system.

export async function initAutostart(): Promise<void> {}

export async function autostartOn(): Promise<boolean> {
  return false
}

export async function setAutostart(_on: boolean): Promise<boolean> {
  return false
}
