export class AITeamError extends Error {
  public readonly code: string;

  public constructor(code: string, message: string) {
    super(message);
    this.name = "AITeamError";
    this.code = code;
  }
}
