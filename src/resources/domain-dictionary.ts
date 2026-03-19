/**
 * MCP Resource: domain_dictionary
 */

export function getDomainDictionary(): string {
  return `# ZwickRoell Materials Testing — Domain Dictionary

## Core Concepts

### Material
The substance being tested. Identified by name or grade (e.g., S355, PA66-GF30, Al 6061).
Materials can be metals, polymers, composites, or other engineered substances.

### Specimen / Test Piece
A prepared sample of material used for a single test. Each test typically uses one specimen.
Identified by a specimen ID or number within a test series.

### Test / Measurement
A single execution of a testing method on a specimen. Produces one or more measurement values.
Each test records metadata (material, machine, date, tester, method) and results.

### Testing Machine
The physical equipment used to perform a test. Identified by a machine ID (e.g., Z005, Z020).
Different machines may have different load capacities, precision, or calibration states.

### Testing Method
The procedure followed to perform the test (e.g., tensile test, compression test, hardness test).
Methods are defined by standards.

### Testing Standard
The normative document defining how a test must be performed (e.g., ISO 6892-1, ASTM E8).
Standards specify specimen geometry, test speed, evaluation criteria, and reporting requirements.

### Site / Plant / Lab
The physical location where tests are performed. Used for cross-site comparisons.

## Common Measured Properties

| Property | Typical Unit | Description |
|---|---|---|
| Tensile Strength (Rm) | MPa | Maximum stress a material can withstand under tension |
| Yield Strength (Rp0.2) | MPa | Stress at 0.2% plastic deformation |
| Elongation at Break (A) | % | How much the material stretches before breaking |
| Young's Modulus (E) | GPa | Stiffness — resistance to elastic deformation |
| Hardness (HRC, HV) | HRC, HV | Resistance to indentation |
| Compression Strength | MPa | Maximum stress under compression |
| Flexural Strength | MPa | Maximum stress under bending |

## Key Analysis Concepts

### Cross-Machine Comparison
Comparing results from different machines to check consistency. Important for calibration and quality assurance.

### Trend / Drift Analysis
Tracking a measured property over time to detect gradual changes. A drift may indicate machine wear, material batch changes, or process issues.

### Plausibility Check / Compliance
Verifying that measured values fall within expected limits or specification ranges.
Out-of-spec results may indicate material defects, process issues, or measurement errors.

### Outlier
A measurement that deviates significantly from the rest. Can be detected statistically (e.g., IQR method) or by comparison to specification limits.

### Tolerance / Specification Limit
Upper and lower bounds defining acceptable values for a property. Defined by customer specs, standards, or internal quality requirements.
`;
}
