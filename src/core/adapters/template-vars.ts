export function replaceTemplateVars(value: string, variables: Record<string, string>): string {
  return value.replace(/{{\s*([a-zA-Z0-9_]+)\s*}}/g, (_match, key: string) => variables[key] ?? "");
}

export function replaceTemplateVarsInRecord(
  values: Record<string, string>,
  variables: Record<string, string>
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key, replaceTemplateVars(value, variables)])
  );
}
