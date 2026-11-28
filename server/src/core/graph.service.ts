import { Injectable, OnModuleInit, OnApplicationShutdown, Logger } from '@nestjs/common';
import { FalkorDB, Graph } from 'falkordb';
import { environment } from '../common/environment';

export type GraphQueryParams = Record<string, any>;

@Injectable()
export class GraphService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(GraphService.name);
  private client: FalkorDB;
  private defaultGraph: Graph;

  // Default graph name if none is specified per query
  private readonly DEFAULT_GRAPH = 'app_graph';

  async onModuleInit() {
    try {
      this.client = await FalkorDB.connect({
        url: environment.GRAPH_URL,
      });

      // Initialize default graph handle
      this.defaultGraph = this.client.selectGraph(this.DEFAULT_GRAPH);

      this.logger.log('Successfully connected to FalkorDB.');

      // Programmatically assert baseline indexes on startup
      await this.assertIndexes();
    } catch (error) {
      this.logger.error('Failed to initialize FalkorDB connection', error.stack);
      throw error;
    }
  }

  // Declares idempotent indexes so frequent node lookups remain fast
  private async assertIndexes() {
    const indexes = [
      'CREATE INDEX FOR (u:User) ON (u.id)',
    ];

    for (const cypher of indexes) {
      try {
        await this.defaultGraph.query(cypher);
      } catch (err) {
        // FalkorDB throws if the index already exists; safely ignore that case
        if (!err.message?.includes('already indexed')) {
          this.logger.error(`Failed to assert index "${cypher}":`, err.message);
        }
      }
    }
    this.logger.log(`Graph "${this.DEFAULT_GRAPH}" indexes verified.`);
  }

  // Expose the raw FalkorDB client for administrative operations (e.g., list(), info())
  getClient(): FalkorDB {
    if (!this.client) throw new Error('FalkorDB client not initialized.');
    return this.client;
  }

  // Select a specific domain-isolated graph (e.g., 'social', 'finance', 'commerce')
  getGraph(graphName: string = this.DEFAULT_GRAPH): Graph {
    const client = this.getClient();
    return client.selectGraph(graphName);
  }

  // Generic read/write Cypher query helper enforcing parameterized inputs
  async query<T = Record<string, any>>(
    cypher: string,
    params?: GraphQueryParams,
    graphName: string = this.DEFAULT_GRAPH,
  ): Promise<T[]> {
    const graph = this.getGraph(graphName);
    const result = await graph.query<T>(cypher, params ? { params } : undefined);
    return result.data ?? [];
  }

  // Read-only Cypher query helper (uses GRAPH.RO_QUERY for safe, non-mutating reads)
  async readQuery<T = Record<string, any>>(
    cypher: string,
    params?: GraphQueryParams,
    graphName: string = this.DEFAULT_GRAPH,
  ): Promise<T[]> {
    const graph = this.getGraph(graphName);
    const result = await graph.roQuery<T>(cypher, params ? { params } : undefined);
    return result.data ?? [];
  }

  async onApplicationShutdown() {
    if (this.client) {
      this.logger.log('Closing FalkorDB connection...');
      await this.client.close();
    }
  }
}
