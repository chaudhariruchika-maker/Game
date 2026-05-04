/**
 * Hazard metadata for inspection (E key) and scoring.
 */
export const hazardMetadata = [
  {
    id: 'HAZARD_Level1Bedroom_TripWireBundle',
    name: 'Trip wire bundle',
    type: 'Trip hazard',
    riskLevel: 'High',
    expectedAction: 'Secure or remove loose cable from walking path.',
    isCompleted: false,
  },
  {
    id: 'HAZARD_Level1Bedroom_OverloadedPowerStrip',
    name: 'Overloaded power strip',
    type: 'Electrical hazard',
    riskLevel: 'High',
    expectedAction: 'Unplug extra devices and use safe electrical distribution.',
    isCompleted: false,
  },
  {
    id: 'HAZARD_Level1Bedroom_PaintBucket',
    name: 'Open paint bucket',
    type: 'Slip / chemical exposure',
    riskLevel: 'Medium',
    expectedAction: 'Close or remove the container and clean any spill immediately.',
    isCompleted: false,
  },
  {
    id: 'HAZARD_Level1Bedroom_SlipPaintSpill',
    name: 'Paint spill',
    type: 'Slip hazard',
    riskLevel: 'Medium',
    expectedAction: 'Isolate the area and clean the spill immediately.',
    isCompleted: false,
  },
  {
    id: 'HAZARD_Level1Bedroom_CautionTape',
    name: 'Caution tape unsafe area',
    type: 'Unsafe work zone',
    riskLevel: 'Medium',
    expectedAction: 'Maintain barricade and signage; do not enter taped-off zone.',
    isCompleted: false,
  },
  {
    id: 'HAZARD_Level1Bedroom_SafetyBarrel',
    name: 'Safety barrel near opening',
    type: 'Fall risk / unsafe opening',
    riskLevel: 'High',
    expectedAction: 'Install guardrail or proper barricade near opening.',
    isCompleted: false,
  },
  {
    id: 'HAZARD_Level1Bedroom_UnguardedOpeningWarning',
    name: 'Unguarded opening — multi-hazard signage',
    type: 'Fall risk / unsafe opening',
    riskLevel: 'High',
    expectedAction: 'Install guardrail or proper barricade near opening.',
    isCompleted: false,
  },
  {
    id: 'HAZARD_Level1Bedroom_OpenElectricalBox',
    name: 'Open electrical box',
    type: 'Electrical hazard',
    riskLevel: 'High',
    expectedAction: 'Isolate power and install proper electrical cover or repair.',
    isCompleted: false,
  },
  {
    id: 'HAZARD_Level1Bedroom_ProtrudingRebar',
    name: 'Protruding rebar',
    type: 'Impalement hazard',
    riskLevel: 'High',
    expectedAction: 'Cap, cover, or remove exposed rebar.',
    isCompleted: false,
  },
]

export const TOTAL_HAZARD_SCORE = hazardMetadata.length * 10

export function resetHazardProgress() {
  for (const h of hazardMetadata) h.isCompleted = false
}

export function getHazardById(id) {
  return hazardMetadata.find((h) => h.id === id)
}
