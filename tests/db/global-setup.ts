import type { TestProject } from "vitest/node";
import { startTestDatabase, TEST_DB_URL } from "./embedded-db";

declare module "vitest" {
  export interface ProvidedContext {
    dbUrl: string;
  }
}

export default async function setup(project: TestProject) {
  const db = await startTestDatabase();
  project.provide("dbUrl", TEST_DB_URL);
  return async () => {
    await db.stop();
  };
}
