import sql from "mssql";

let poolPromise;

export function getSqlPool() {
  if (!poolPromise) {
    const serverRaw = process.env.MSSQL_SERVER;
    const database = process.env.MSSQL_DATABASE;

    if (!serverRaw) throw new Error("MSSQL_SERVER is required");
    if (!database) throw new Error("MSSQL_DATABASE is required");

    // Support both:
    // - MSSQL_SERVER=host\\INSTANCE
    // - MSSQL_SERVER=host,1433  (common in other clients)
    // For tedious/mssql, port must be provided separately.
    let server = serverRaw;
    let port = process.env.MSSQL_PORT ? Number(process.env.MSSQL_PORT) : undefined;
    if (!port && serverRaw.includes(",")) {
      const [host, portStr] = serverRaw.split(",");
      server = host;
      const parsedPort = Number(portStr);
      if (Number.isFinite(parsedPort)) port = parsedPort;
    }

    const encrypt = (process.env.MSSQL_ENCRYPT || "false") === "true";
    const trustServerCertificate =
      (process.env.MSSQL_TRUST_SERVER_CERTIFICATE || "true") === "true";

    const config = {
      server,
      database,
      ...(port ? { port } : {}),
      options: {
        encrypt,
        trustServerCertificate,
      },
    };

    if (process.env.MSSQL_USER) {
      config.user = process.env.MSSQL_USER;
      config.password = process.env.MSSQL_PASSWORD || "";
    }

    poolPromise = sql.connect(config);
  }

  return poolPromise;
}

export { sql };
