import { getMeasurements } from './src/tools/get-measurements.js';
getMeasurements({ propertyName: 'max_force', limit: 2 })
  .then(res => console.log('max_force test success:', res.values.length > 0, res.values))
  .catch(console.error);
