import {
  generateFiles,
  names,
  Tree,
} from '@nx/devkit';
import * as path from 'path';
import { SubgraphGeneratorSchema } from './schema';

function readText(tree: Tree, filePath: string): string {
  const buf = tree.read(filePath);
  if (!buf) throw new Error(`File not found: ${filePath}`);
  return buf.toString('utf-8');
}

function detectNextPortFromRoverYaml(roverYaml: string, fallback = 4010): number {
  const ports: number[] = [];
  for (const match of roverYaml.matchAll(/subgraph_url:\s*http:\/\/localhost:(\d+)\//g)) {
    const n = Number(match[1]);
    if (Number.isFinite(n)) ports.push(n);
  }
  if (ports.length === 0) return fallback;
  return Math.max(...ports) + 1;
}

function ensureRoverHasSubgraph(roverYaml: string, subgraphName: string, port: number): string {
  const key = `  ${subgraphName}:`;
  if (roverYaml.includes(`\n${key}\n`) || roverYaml.startsWith(`${key}\n`)) {
    return roverYaml;
  }

  const block =
    `\n` +
    `  ${subgraphName}:\n` +
    `    routing_url: http://${subgraphName}:${port}/graphql\n` +
    `    schema:\n` +
    `      subgraph_url: http://localhost:${port}/graphql\n`;

  return roverYaml.endsWith('\n') ? roverYaml + block.slice(1) : roverYaml + block;
}

export async function subgraphGenerator(tree: Tree, options: SubgraphGeneratorSchema) {
  const n = names(options.name);
  const subgraphName = n.fileName;
  const projectRoot = `apps/subgraphs/${subgraphName}`;

  if (tree.exists(projectRoot)) {
    throw new Error(`Subgraph already exists: ${projectRoot}`);
  }

  const roverPath = 'supergraph/rover.yaml';
  const roverYaml = tree.exists(roverPath) ? readText(tree, roverPath) : '';
  const port = options.port ?? detectNextPortFromRoverYaml(roverYaml);

  generateFiles(tree, path.join(__dirname, 'files'), projectRoot, {
    ...options,
    ...n,
    subgraphName,
    port,
    packageName: `@federation/${subgraphName}`,
    resolverClassName: `${n.className}Resolver`,
    typeName: n.className,
  });

  // package.json (Nx inferred targets from scripts)
  tree.write(
    `${projectRoot}/package.json`,
    JSON.stringify(
      {
        name: `@federation/${subgraphName}`,
        version: '0.0.1',
        scripts: {
          start: 'ts-node src/main.ts',
          dev: 'ts-node-dev src/main.ts',
          build: 'tsc',
          ...(options.withDb ? { migrate: 'ts-node src/scripts/migrate.ts' } : {}),
        },
        dependencies: {
          'reflect-metadata': '^0.2.2',
          rxjs: '^7.8.2',
        },
      },
      null,
      2
    ) + '\n'
  );

  // tsconfig.json (keep consistent with existing subgraphs)
  tree.write(
    `${projectRoot}/tsconfig.json`,
    JSON.stringify(
      {
        extends: '../../../tsconfig.base.json',
        compilerOptions: {
          outDir: './dist',
          types: ['node'],
        },
        include: ['src/**/*'],
      },
      null,
      2
    ) + '\n'
  );

  // Optional DB migration skeleton
  if (options.withDb) {
    tree.write(
      `${projectRoot}/src/scripts/migrate.ts`,
      `import { createDb, migrateToLatest } from '@federation/db';\n` +
        `import * as path from 'path';\n` +
        `\n` +
        `async function main() {\n` +
        `  const db = createDb();\n` +
        `  const migrationsDir = path.join(__dirname, '../../migrations');\n` +
        `\n` +
        `  console.log('Running migrations from:', migrationsDir);\n` +
        `  await migrateToLatest(db, migrationsDir);\n` +
        `\n` +
        `  await db.destroy();\n` +
        `}\n` +
        `\n` +
        `main().catch((err) => {\n` +
        `  console.error(err);\n` +
        `  process.exit(1);\n` +
        `});\n`
    );

    // Placeholder migration file (timestamped naming is recommended, but keep deterministic here)
    tree.write(
      `${projectRoot}/migrations/0001_init.ts`,
      `import { Kysely } from 'kysely';\n` +
        `\n` +
        `export async function up(_db: Kysely<any>): Promise<void> {\n` +
        `  // TODO: create tables & seed data\n` +
        `}\n` +
        `\n` +
        `export async function down(_db: Kysely<any>): Promise<void> {\n` +
        `  // TODO: rollback\n` +
        `}\n`
    );
  }

  if (tree.exists(roverPath)) {
    const updated = ensureRoverHasSubgraph(readText(tree, roverPath), subgraphName, port);
    tree.write(roverPath, updated);
  }
}

export default subgraphGenerator;
