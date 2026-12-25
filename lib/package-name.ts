export function packageBaseName(clientName: string): string {
  const client = (clientName || "Client").replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "") || "Client";
  return `${client}_TSC_Quote_Package`;
}

export function safeFilePart(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^_|_$/g, "") || "file";
}
