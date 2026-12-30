import type { GanttDocument } from './index.js'

export interface InteropImportOptions {
  projectId?: string
  projectName?: string
}

export function exportToCsv(document: GanttDocument): string
export function parseCsvTasks(csv: string, options?: InteropImportOptions): GanttDocument
export function exportToMspXml(document: GanttDocument): string
export function parseMspXml(xml: string, options?: InteropImportOptions): GanttDocument
export function migrateDocument(raw: unknown): GanttDocument
