
console.log('Starting import test');
try {
  const ip = require('@federation/image-processing');
  console.log('Import success', ip);
} catch (e) {
  console.error('Import failed', e);
}
console.log('Finished');
