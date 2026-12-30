import type EmbeddedPostgres from 'embedded-postgres'

export function stopPg(pg: EmbeddedPostgres, dir: string): Promise<void>
