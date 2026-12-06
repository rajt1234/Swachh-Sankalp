const fs = require('fs');
const data = fs.readFileSync('public/india-boundaries.geojson', 'utf8');
const parsed = JSON.parse(data);
const districts = parsed.features.filter(f => f.properties.type === 'district');
const nameMap = new Map();
districts.forEach(d => {
  const name = d.properties.district_name;
  const state = d.properties.state_name;
  const lgd = d.properties.district_lgd;
  if (!nameMap.has(name)) nameMap.set(name, []);
  nameMap.get(name).push({state, lgd: d.properties.district_lgd});
});

console.log('Duplicate district names:');
nameMap.forEach((entries, name) => {
  if (entries.length > 1) {
    console.log('  ', name);
    entries.forEach(e => console.log('   -', e.state, 'lgd:', e.lgd));
  });
}