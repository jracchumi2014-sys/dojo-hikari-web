import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.ts";

const { Pool } = pg;

// Helper to clean environment variables from quotes
const cleanEnvVar = (val: string | undefined): string => {
  if (!val) return "";
  let s = val.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  return s;
};

// Intelligent helper to determine if we should use SSL for a given database host or URL
const shouldUseSSL = (hostOrUrl: string): boolean => {
  if (!hostOrUrl) return false;
  
  const target = hostOrUrl.trim().toLowerCase();
  
  // If explicitly disabled
  if (target.includes("sslmode=disable") || target.includes("ssl=false")) {
    return false;
  }

  // Unix domain socket paths (starts with /) should never use SSL
  if (target.startsWith("/")) {
    return false;
  }
  
  // Extract hostname
  let host = target;
  if (target.includes("://")) {
    try {
      const url = new URL(target);
      host = url.hostname;
    } catch (e) {
      const match = target.match(/@([^:/?:#]+)/);
      if (match) {
        host = match[1];
      }
    }
  }
  
  // Local hostnames (should NEVER use SSL)
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "postgres-db" ||
    host === "postgres" ||
    host === "db" ||
    host === "database" ||
    host === "pg-db" ||
    host.endsWith(".local")
  ) {
    return false;
  }
  
  // Check private IPs (always false for SSL unless explicitly requested)
  const ipParts = host.split(".");
  if (ipParts.length === 4) {
    const p1 = parseInt(ipParts[0], 10);
    const p2 = parseInt(ipParts[1], 10);
    if (!isNaN(p1) && !isNaN(p2)) {
      if (p1 === 10) return false;
      if (p1 === 172 && p2 >= 16 && p2 <= 31) return false;
      if (p1 === 192 && p2 === 168) return false;
    }
  }
  
  return true;
};

// Function to create a new connection pool using the provided Object Method configuration
export const createPool = () => {
  let databaseUrl = cleanEnvVar(process.env.DATABASE_URL);
  if (databaseUrl && databaseUrl !== "") {
    const useSSL = shouldUseSSL(databaseUrl);
    
    if (useSSL) {
      if (!databaseUrl.includes("sslmode=")) {
        const separator = databaseUrl.includes("?") ? "&" : "?";
        databaseUrl = `${databaseUrl}${separator}sslmode=require`;
      } else {
        databaseUrl = databaseUrl.replace(/sslmode=[a-zA-Z0-9_-]+/g, "sslmode=require");
      }
    } else {
      // Stripping dynamic ssl queries to prevent pg-connection-string from requiring ssl
      databaseUrl = databaseUrl.replace(/sslmode=[a-zA-Z0-9_-]+/g, "sslmode=disable");
    }

    return new Pool({
      connectionString: databaseUrl,
      connectionTimeoutMillis: 15000,
      ssl: useSSL ? { rejectUnauthorized: false } : undefined,
    });
  }

  const host = cleanEnvVar(process.env.SQL_HOST);
  const user = cleanEnvVar(process.env.SQL_USER || process.env.SQL_ADMIN_USER);
  const password = cleanEnvVar(process.env.SQL_PASSWORD || process.env.SQL_ADMIN_PASSWORD);
  const database = cleanEnvVar(process.env.SQL_DB_NAME);

  const useSSL = shouldUseSSL(host);

  return new Pool({
    host: host,
    user: user,
    password: password,
    database: database,
    connectionTimeoutMillis: 15000,
    ssl: useSSL ? { rejectUnauthorized: false } : undefined,
  });
};

// Create a pool instance.
const pool = createPool();

// Prevent unhandled pool-level errors from crashing the application
pool.on("error", (err) => {
  console.error("Unexpected error on idle SQL pool client:", err);
});

// Initialize Drizzle with the pool and schema.
export const db = drizzle(pool, { schema });
export type DatabaseSchema = typeof schema;
export { schema };
