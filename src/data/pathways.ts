/** Ways AI takes over work in each sector, each tied to an occupation with published exposure data. */
import type { SectorId } from '../types/govAnalytics.ts';

export interface Pathway {
  title: string;
  description: string;
  /** SOC 2018 code in sources.json `occupations`. */
  occupation: string;
}

export const PATHWAYS: Record<SectorId, Pathway[]> = {
  technology: [
    { title: 'Autonomous software agents', description: 'Agents write and change routine code.', occupation: '15-1251' },
    { title: 'Automated testing and review', description: 'Models find, reproduce and fix defects.', occupation: '15-1253' },
    { title: 'Self-managing infrastructure', description: 'Systems diagnose and repair their own incidents.', occupation: '15-1244' },
  ],
  finance: [
    { title: 'AI financial advice', description: 'Assistants plan and rebalance client portfolios.', occupation: '13-2052' },
    { title: 'Automated lending', description: 'Models screen, price and approve loans.', occupation: '13-2072' },
    { title: 'Credit risk scoring', description: 'Models read accounts and rate borrowers.', occupation: '13-2041' },
  ],
  manufacturing: [
    { title: 'Robotic packaging and filling', description: 'Robots run end-of-line work without operators.', occupation: '51-9111' },
    { title: 'Automated machining', description: 'Cells load, cut and inspect parts on their own.', occupation: '51-4041' },
    { title: 'AI production planning', description: 'Models set volumes, stock and schedules.', occupation: '43-5061' },
  ],
  healthcare: [
    { title: 'Automated medical records', description: 'Models code, file and check patient records.', occupation: '29-2072' },
    { title: 'AI-first imaging', description: 'Models read scans before the radiologist does.', occupation: '29-1224' },
    { title: 'Assisted nursing', description: 'AI handles notes, monitoring and triage support.', occupation: '29-1141' },
  ],
  agriculture: [
    { title: 'Autonomous farm machinery', description: 'Tractors and harvesters drive themselves.', occupation: '45-2091' },
    { title: 'Driverless freight', description: 'Trucks run long-haul routes without drivers.', occupation: '53-3032' },
    { title: 'AI dispatching', description: 'Models plan routes, loads and crews.', occupation: '43-5032' },
  ],
};
