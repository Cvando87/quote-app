export function isProjectId(id: string): boolean {
  return /^[a-zA-Z0-9-]{1,80}$/.test(id);
}
